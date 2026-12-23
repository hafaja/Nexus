-- =====================================================================
-- NX-SQL-001 · Intranet de Nexus Espanya-Àfrica, iniciatives socials
-- Ejecutar UNA vez en el proyecto de Supabase NUEVO de Nexus (no en el de Logos).
-- Antes de ejecutarlo: cambia el correo de la línea marcada con «👉» por el tuyo.
-- Se puede volver a ejecutar sin perder datos.
-- =====================================================================

-- ---------- 1. Equipo y roles ----------
-- admin: todo · coordinacion: todo menos gestionar el equipo · tecnico: personas, actuaciones y proyectos
-- voluntariado: solo las personas que tiene asignadas y los proyectos
create table if not exists public.nx_equipo (
  email text primary key,
  nombre text not null,
  rol text not null default 'tecnico' check (rol in ('admin','coordinacion','tecnico','voluntariado')),
  area text,
  telefono text,
  activo boolean not null default true,
  codigo_alta text,          -- código de un solo uso que da presidencia para activar la cuenta
  uid uuid,                  -- cuenta de acceso vinculada (se rellena al activar con el código)
  creado_en timestamptz not null default now()
);
alter table public.nx_equipo add column if not exists codigo_alta text;
alter table public.nx_equipo add column if not exists uid uuid;

create or replace function public.nx_yo() returns text language sql stable as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''))
$$;
create or replace function public.nx_rol() returns text language sql stable security definer set search_path = public as $$
  select rol from public.nx_equipo where lower(email) = public.nx_yo() and activo and uid = auth.uid()
$$;
create or replace function public.nx_es_equipo() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.nx_equipo where lower(email) = public.nx_yo() and activo and uid = auth.uid())
$$;
-- Estado de mi cuenta (para la pantalla de entrada): existe / activa / ya activada
create or replace function public.nx_mi_estado() returns json language sql stable security definer set search_path = public as $$
  select json_build_object('existe', count(*) > 0, 'activo', coalesce(bool_or(activo), false), 'activada', coalesce(bool_or(uid = auth.uid()), false), 'otra_cuenta', coalesce(bool_or(uid is not null and uid <> auth.uid()), false))
  from public.nx_equipo where lower(email) = public.nx_yo()
$$;
-- Activar la cuenta con el código de alta (un solo uso)
create or replace function public.nx_activar(p_codigo text) returns boolean language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is null then return false; end if;
  update public.nx_equipo set uid = auth.uid(), codigo_alta = null
   where lower(email) = public.nx_yo() and activo and uid is null
     and codigo_alta is not null and upper(trim(codigo_alta)) = upper(trim(p_codigo));
  get diagnostics n = row_count;
  return n > 0;
end $$;
grant execute on function public.nx_mi_estado() to authenticated;
grant execute on function public.nx_activar(text) to authenticated;
create or replace function public.nx_es_gestion() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.nx_rol() in ('admin','coordinacion'), false)
$$;
create or replace function public.nx_es_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.nx_rol() = 'admin', false)
$$;
create or replace function public.nx_puede_editar() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.nx_rol() in ('admin','coordinacion','tecnico'), false)
$$;

-- 👉 CAMBIA ESTE CORREO POR EL TUYO (será el primer administrador). El código de alta sale al final.
insert into public.nx_equipo (email, nombre, rol, codigo_alta) values ('PON-AQUI-TU-CORREO@ejemplo.com', 'Presidencia', 'admin', upper(substr(md5(random()::text), 1, 8)))
on conflict (email) do nothing;

alter table public.nx_equipo enable row level security;
drop policy if exists eq_ver on public.nx_equipo;
create policy eq_ver on public.nx_equipo for select to authenticated using (public.nx_es_equipo());
drop policy if exists eq_admin on public.nx_equipo;
create policy eq_admin on public.nx_equipo for all to authenticated using (public.nx_es_admin()) with check (public.nx_es_admin());

-- ---------- 2. Fichaje ----------
create table if not exists public.nx_fichajes (
  id bigserial primary key,
  email text not null default public.nx_yo(),
  entrada timestamptz not null default now(),
  salida timestamptz,
  modo text not null default 'presencial' check (modo in ('presencial','teletrabajo','actividad')),
  nota text
);
create index if not exists fichajes_email_entrada on public.nx_fichajes (email, entrada desc);
alter table public.nx_fichajes enable row level security;
drop policy if exists fi_ver on public.nx_fichajes;
create policy fi_ver on public.nx_fichajes for select to authenticated using (lower(email) = public.nx_yo() or public.nx_es_gestion());
drop policy if exists fi_poner on public.nx_fichajes;
create policy fi_poner on public.nx_fichajes for insert to authenticated with check (public.nx_es_equipo() and lower(email) = public.nx_yo());
drop policy if exists fi_cerrar on public.nx_fichajes;
create policy fi_cerrar on public.nx_fichajes for update to authenticated using ((lower(email) = public.nx_yo() and public.nx_es_equipo()) or public.nx_es_admin()) with check ((lower(email) = public.nx_yo()) or public.nx_es_admin());

-- ---------- 3. Avisos internos ----------
create table if not exists public.nx_avisos (
  id bigserial primary key,
  titulo text not null,
  texto text,
  creado_por text not null default public.nx_yo(),
  creado_en timestamptz not null default now()
);
alter table public.nx_avisos enable row level security;
drop policy if exists av_ver on public.nx_avisos;
create policy av_ver on public.nx_avisos for select to authenticated using (public.nx_es_equipo());
drop policy if exists av_gestion on public.nx_avisos;
create policy av_gestion on public.nx_avisos for all to authenticated using (public.nx_es_gestion()) with check (public.nx_es_gestion());

-- ---------- 4. Personas atendidas (solo con consentimiento firmado) ----------
create table if not exists public.nx_personas (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  apellidos text,
  dni_nie text,
  fecha_nacimiento date,
  sexo text,
  nacionalidad text,
  telefono text,
  email text,
  municipio text,
  pais text default 'Espanya',
  situacion text,
  notas text,
  consentimiento_fecha date not null,
  consentimiento_tipo text not null check (consentimiento_tipo in ('papel','digital')),
  tecnico_email text default public.nx_yo(),
  activo boolean not null default true,
  creado_por text not null default public.nx_yo(),
  creado_en timestamptz not null default now()
);
alter table public.nx_personas enable row level security;
drop policy if exists pe_ver on public.nx_personas;
create policy pe_ver on public.nx_personas for select to authenticated
  using (public.nx_puede_editar() or (public.nx_rol() = 'voluntariado' and lower(coalesce(tecnico_email,'')) = public.nx_yo()));
drop policy if exists pe_poner on public.nx_personas;
create policy pe_poner on public.nx_personas for insert to authenticated with check (public.nx_puede_editar());
drop policy if exists pe_cambiar on public.nx_personas;
create policy pe_cambiar on public.nx_personas for update to authenticated using (public.nx_puede_editar()) with check (public.nx_puede_editar());
drop policy if exists pe_borrar on public.nx_personas;
create policy pe_borrar on public.nx_personas for delete to authenticated using (public.nx_es_admin());

-- ---------- 5. Proyectos y cooperación ----------
create table if not exists public.nx_proyectos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  descripcion text,
  pais text default 'Espanya',
  lugar text,
  socios text,
  estado text not null default 'activo' check (estado in ('idea','activo','pausado','finalizado')),
  fecha_inicio date,
  fecha_fin date,
  presupuesto numeric,
  financiador text,
  responsable_email text,
  creado_en timestamptz not null default now()
);
create table if not exists public.nx_proyecto_indicadores (
  id bigserial primary key,
  proyecto_id uuid not null references public.nx_proyectos(id) on delete cascade,
  nombre text not null,
  unidad text,
  meta numeric,
  valor numeric not null default 0,
  actualizado_en timestamptz not null default now()
);
create table if not exists public.nx_proyecto_participantes (
  proyecto_id uuid not null references public.nx_proyectos(id) on delete cascade,
  persona_id uuid not null references public.nx_personas(id) on delete cascade,
  desde date default current_date,
  primary key (proyecto_id, persona_id)
);
alter table public.nx_proyectos enable row level security;
alter table public.nx_proyecto_indicadores enable row level security;
alter table public.nx_proyecto_participantes enable row level security;
drop policy if exists pr_ver on public.nx_proyectos;
create policy pr_ver on public.nx_proyectos for select to authenticated using (public.nx_es_equipo());
drop policy if exists pr_gestion on public.nx_proyectos;
create policy pr_gestion on public.nx_proyectos for all to authenticated using (public.nx_es_gestion()) with check (public.nx_es_gestion());
drop policy if exists pi_ver on public.nx_proyecto_indicadores;
create policy pi_ver on public.nx_proyecto_indicadores for select to authenticated using (public.nx_es_equipo());
drop policy if exists pi_editar on public.nx_proyecto_indicadores;
create policy pi_editar on public.nx_proyecto_indicadores for all to authenticated using (public.nx_puede_editar()) with check (public.nx_puede_editar());
drop policy if exists pp_ver on public.nx_proyecto_participantes;
create policy pp_ver on public.nx_proyecto_participantes for select to authenticated using (public.nx_es_equipo());
drop policy if exists pp_editar on public.nx_proyecto_participantes;
create policy pp_editar on public.nx_proyecto_participantes for all to authenticated using (public.nx_puede_editar()) with check (public.nx_puede_editar());

-- ---------- 6. Actuaciones (lo que se hace con cada persona) ----------
create table if not exists public.nx_actuaciones (
  id bigserial primary key,
  persona_id uuid not null references public.nx_personas(id) on delete cascade,
  fecha date not null default current_date,
  tipo text not null default 'atencion',
  descripcion text,
  resultado text,
  proximo_paso text,
  proyecto_id uuid references public.nx_proyectos(id) on delete set null,
  tecnico_email text not null default public.nx_yo(),
  creado_en timestamptz not null default now()
);
alter table public.nx_actuaciones enable row level security;
drop policy if exists ac_ver on public.nx_actuaciones;
create policy ac_ver on public.nx_actuaciones for select to authenticated using (exists (select 1 from public.nx_personas p where p.id = persona_id));
drop policy if exists ac_poner on public.nx_actuaciones;
create policy ac_poner on public.nx_actuaciones for insert to authenticated with check (public.nx_es_equipo() and exists (select 1 from public.nx_personas p where p.id = persona_id));
drop policy if exists ac_cambiar on public.nx_actuaciones;
create policy ac_cambiar on public.nx_actuaciones for update to authenticated using (lower(tecnico_email) = public.nx_yo() or public.nx_es_gestion());
drop policy if exists ac_borrar on public.nx_actuaciones;
create policy ac_borrar on public.nx_actuaciones for delete to authenticated using (lower(tecnico_email) = public.nx_yo() or public.nx_es_admin());

-- ---------- 7. Documentos de las personas (almacenamiento privado) ----------
create table if not exists public.nx_documentos (
  id bigserial primary key,
  persona_id uuid not null references public.nx_personas(id) on delete cascade,
  nombre text not null,
  ruta text not null,
  subido_por text not null default public.nx_yo(),
  creado_en timestamptz not null default now()
);
alter table public.nx_documentos enable row level security;
drop policy if exists do_ver on public.nx_documentos;
create policy do_ver on public.nx_documentos for select to authenticated using (exists (select 1 from public.nx_personas p where p.id = persona_id));
drop policy if exists do_poner on public.nx_documentos;
create policy do_poner on public.nx_documentos for insert to authenticated with check (public.nx_puede_editar());
drop policy if exists do_borrar on public.nx_documentos;
create policy do_borrar on public.nx_documentos for delete to authenticated using (public.nx_es_gestion() or lower(subido_por) = public.nx_yo());

insert into storage.buckets (id, name, public) values ('nx-documentos', 'nx-documentos', false) on conflict (id) do nothing;
drop policy if exists nx_doc_ver on storage.objects;
create policy nx_doc_ver on storage.objects for select to authenticated using (bucket_id = 'nx-documentos' and public.nx_es_equipo());
drop policy if exists nx_doc_subir on storage.objects;
create policy nx_doc_subir on storage.objects for insert to authenticated with check (bucket_id = 'nx-documentos' and public.nx_puede_editar());
drop policy if exists nx_doc_borrar on storage.objects;
create policy nx_doc_borrar on storage.objects for delete to authenticated using (bucket_id = 'nx-documentos' and public.nx_es_gestion());

-- ---------- 8. Subvenciones y donaciones (presidencia y coordinación) ----------
create table if not exists public.nx_subvenciones (
  id uuid primary key default gen_random_uuid(),
  tipo text not null default 'convocatoria' check (tipo in ('convocatoria','donacion')),
  titulo text not null,
  organismo text,
  categoria text,
  entidad text default 'Nexus',
  url text,
  fecha_limite date,
  hora_limite text,
  importe text,
  importe_solicitado numeric,
  importe_concedido numeric,
  estado text not null default 'abierta' check (estado in ('seguimiento','abierta','presentada','concedida','denegada','cerrada')),
  presentada_en date,
  contacto_email text,
  proyecto_id uuid references public.nx_proyectos(id) on delete set null,
  documentos jsonb not null default '[]'::jsonb,
  pasos text,
  notas text,
  creado_por text not null default public.nx_yo(),
  creado_en timestamptz not null default now()
);
alter table public.nx_subvenciones enable row level security;
drop policy if exists su_gestion on public.nx_subvenciones;
create policy su_gestion on public.nx_subvenciones for all to authenticated using (public.nx_es_gestion()) with check (public.nx_es_gestion());

-- ---------- 9. Nadie anónimo ve nada ----------
revoke all on public.nx_equipo, public.nx_fichajes, public.nx_avisos, public.nx_personas, public.nx_proyectos, public.nx_proyecto_indicadores,
  public.nx_proyecto_participantes, public.nx_actuaciones, public.nx_documentos, public.nx_subvenciones from anon;
grant select, insert, update, delete on public.nx_equipo, public.nx_fichajes, public.nx_avisos, public.nx_personas, public.nx_proyectos, public.nx_proyecto_indicadores,
  public.nx_proyecto_participantes, public.nx_actuaciones, public.nx_documentos, public.nx_subvenciones to authenticated;
grant usage, select on all sequences in schema public to authenticated;
-- Los códigos de alta solo los ve la administración (columna oculta + función)
revoke select on public.nx_equipo from authenticated;
grant select (email, nombre, rol, area, telefono, activo, uid, creado_en) on public.nx_equipo to authenticated;
create or replace function public.nx_codigos() returns table(email text, codigo_alta text) language sql stable security definer set search_path = public as $$
  select e.email, e.codigo_alta from public.nx_equipo e where public.nx_es_admin() and e.codigo_alta is not null
$$;
grant execute on function public.nx_codigos() to authenticated;

-- ---------- 10. Convivencia con CuidaTEA (mismo proyecto de Supabase) ----------
-- Las cuentas creadas desde Nexus (app = 'nexus') no generan perfil de CuidaTEA.
do $$ begin
  if exists (select 1 from pg_proc where proname = 'handle_new_user' and pronamespace = 'public'::regnamespace) then
    execute $f$
      create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path to 'public' as $b$
      begin
        if coalesce(new.raw_user_meta_data->>'app', '') = 'nexus' then return new; end if;
        insert into public.profiles(id, full_name)
          values (new.id, left(coalesce(nullif(new.raw_user_meta_data->>'full_name',''), split_part(new.email,'@',1)), 100));
        insert into public.user_roles(user_id, role)
          values (new.id, case when new.raw_user_meta_data->>'role' = 'profesional' then 'profesional'::app_role else 'familia'::app_role end);
        return new;
      end $b$;
    $f$;
  end if;
end $$;

select 'ok' as nx_sql_001, email, codigo_alta as tu_codigo_de_alta from public.nx_equipo where rol = 'admin';
