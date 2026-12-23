// =====================================================================
// Intranet de Nexus Espanya-Àfrica, iniciatives socials · v1
// Equipo y fichaje · Personas atendidas · Proyectos y cooperación · Subvenciones y donaciones
// Datos en el Supabase propio de Nexus (separado de Logos). Permisos por rol en la base de datos (NX-SQL-001).
// =====================================================================
const NX_VERSION = 'v1 · 2026-12-23';
const NX = { sb: null, user: null, yo: null, lang: (() => { try { return localStorage.getItem('nx_lang') || 'ca'; } catch(e){ return 'ca'; } })(), cache: {} };
const T = (es, ca) => NX.lang === 'ca' ? ca : es;
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const hoyISO = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const fFecha = iso => iso ? new Date(String(iso).length <= 10 ? iso + 'T00:00:00' : iso).toLocaleDateString(NX.lang === 'ca' ? 'ca-ES' : 'es-ES') : '—';
const fHora = iso => iso ? new Date(iso).toLocaleTimeString(NX.lang === 'ca' ? 'ca-ES' : 'es-ES', { hour: '2-digit', minute: '2-digit' }) : '—';
const fHoras = ms => { const m = Math.max(0, Math.round(ms / 60000)); return Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') + ' min'; };
const fEur = n => (Number(n) || 0).toLocaleString(NX.lang === 'ca' ? 'ca-ES' : 'es-ES', { maximumFractionDigits: 0 }) + ' €';
const num = t => { const m = String(t || '').replace(/\s/g, '').match(/\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?/); if(!m) return 0; let s = m[0]; if(/\.\d{3}/.test(s)) s = s.replace(/\./g, ''); return parseFloat(s.replace(',', '.')) || 0; };
const ROLES = { admin: ['Administración', 'Administració'], coordinacion: ['Coordinación', 'Coordinació'], tecnico: ['Técnico/a', 'Tècnic/a'], voluntariado: ['Voluntariado', 'Voluntariat'] };
const modoTxt = m => ({ presencial: T('Presencial', 'Presencial'), teletrabajo: T('Teletrabajo', 'Teletreball'), actividad: T('Actividad fuera', 'Activitat fora') })[m] || m || '';
const rolTxt = r => { const x = ROLES[r]; return x ? T(x[0], x[1]) : r; };
const esGestion = () => NX.yo && ['admin', 'coordinacion'].includes(NX.yo.rol);
const esAdmin = () => NX.yo && NX.yo.rol === 'admin';
const puedeEditar = () => NX.yo && ['admin', 'coordinacion', 'tecnico'].includes(NX.yo.rol);
function toast(t){ const e = document.createElement('div'); e.className = 'toast'; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 2600); }
function modal(titulo, html, botones){
  const ov = document.createElement('div'); ov.className = 'ov';
  ov.innerHTML = `<div class="card"><div class="titulo"><h3>${titulo}</h3><button class="link" data-x>✕</button></div><div class="m-cuerpo">${html}</div><div class="fila" style="justify-content:flex-end;margin-top:14px;">${botones || ''}</div></div>`;
  ov.addEventListener('click', e => { if(e.target === ov || e.target.hasAttribute('data-x')) ov.remove(); });
  document.body.appendChild(ov); return ov;
}
function cerrarModal(){ const o = document.querySelector('.ov'); if(o) o.remove(); }
const v = id => { const e = $(id); return e ? String(e.value || '').trim() : ''; };
function errHtml(e){ const m = (e && e.message) || String(e || ''); return `<div class="err">${esc(/row-level|permission|policy/i.test(m) ? T('No tienes permiso para esto.', 'No tens permís per a això.') : m)}</div>`; }
async function q(promesa){ const r = await promesa; if(r.error) throw r.error; return r.data; }
function descargarCSV(nombre, cab, filas){
  const c = x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"';
  const txt = '\ufeff' + [cab].concat(filas).map(f => f.map(c).join(';')).join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' })); a.download = nombre; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

// ---------- Arranque y acceso ----------
async function nxArrancar(){
  const c = window.NX_CONFIG || {};
  if(!c.url || /PON-AQUI/.test(c.url + c.clave)){
    $('app').innerHTML = `<div class="acceso"><div class="card"><img src="../assets/logo/nexus-logo.png" alt="Nexus"><h3>${T('Falta configurar la Intranet', 'Falta configurar la Intranet')}</h3><p class="sub">${T('Abre el archivo <b>intranet/config.js</b> y pon la URL y la clave pública del proyecto de Supabase de Nexus.', 'Obre el fitxer <b>intranet/config.js</b> i posa-hi la URL i la clau pública del projecte de Supabase de Nexus.')}</p></div></div>`;
    return;
  }
  NX.sb = supabase.createClient(c.url, c.clave);
  NX.sb.auth.onAuthStateChange((ev) => { if(ev === 'PASSWORD_RECOVERY') pantallaNuevaClave(); });
  const { data } = await NX.sb.auth.getSession();
  if(/type=recovery/.test(location.hash)) return;   // lo atiende onAuthStateChange
  if(data && data.session){ NX.user = data.session.user; await cargarYo(); } else pantallaAcceso();
}
function pantallaAcceso(msg){
  $('app').innerHTML = `<div class="acceso"><div class="card">
    <img src="../assets/logo/nexus-logo.png" alt="Nexus Espanya-Àfrica, iniciatives socials">
    <h3 style="text-align:center;">Intranet</h3>
    ${msg || ''}
    <label>${T('Correo', 'Correu')}</label><input type="email" id="ac-mail" autocomplete="username">
    <label>${T('Contraseña', 'Contrasenya')}</label><input type="password" id="ac-pass" autocomplete="current-password" onkeydown="if(event.key==='Enter')entrar()">
    <div id="ac-err"></div>
    <button class="btn pri" style="width:100%;justify-content:center;margin-top:14px;" onclick="entrar()">${T('Entrar', 'Entrar')}</button>
    <div class="fila" style="justify-content:space-between;margin-top:12px;font-size:13px;">
      <button class="link" onclick="primeraVez()">${T('Primera vez: crear mi contraseña', 'Primera vegada: crear la meva contrasenya')}</button>
      <button class="link" onclick="olvide()">${T('He olvidado la contraseña', 'He oblidat la contrasenya')}</button></div>
    <p class="sub" style="font-size:12px;margin:12px 0 0;text-align:center;">${T('La primera vez te pedirá el código de alta que te da presidencia.', 'La primera vegada et demanarà el codi d\'alta que et dona presidència.')}</p>
    <div class="fila" style="justify-content:center;margin-top:16px;"><button class="link sub" onclick="cambiarIdioma()">${NX.lang === 'ca' ? 'Castellano' : 'Català'}</button></div>
  </div></div>`;
}
async function entrar(){
  const { data, error } = await NX.sb.auth.signInWithPassword({ email: v('ac-mail'), password: $('ac-pass').value });
  if(error){ $('ac-err').innerHTML = `<div class="err">${T('Correo o contraseña incorrectos.', 'Correu o contrasenya incorrectes.')}</div>`; return; }
  NX.user = data.user; await cargarYo();
}
async function primeraVez(){
  const mail = v('ac-mail'), pass = $('ac-pass').value;
  if(!mail || pass.length < 8){ $('ac-err').innerHTML = `<div class="err">${T('Escribe tu correo y una contraseña de al menos 8 caracteres.', 'Escriu el teu correu i una contrasenya d\'almenys 8 caràcters.')}</div>`; return; }
  const { error } = await NX.sb.auth.signUp({ email: mail, password: pass, options: { emailRedirectTo: location.href.split('#')[0], data: { app: 'nexus' } } });
  if(error){ $('ac-err').innerHTML = /already|registered/i.test(error.message || '') ? `<div class="err">${T('Este correo ya tiene cuenta: pulsa «Entrar» con su contraseña.', 'Aquest correu ja té compte: prem «Entrar» amb la seva contrasenya.')}</div>` : errHtml(error); return; }
  const { data } = await NX.sb.auth.getSession();
  if(data && data.session){ NX.user = data.session.user; await cargarYo(); }
  else $('ac-err').innerHTML = `<div class="okmsg">${T('Cuenta creada. Si te llega un correo de confirmación, ábrelo; después pulsa «Entrar».', 'Compte creat. Si et arriba un correu de confirmació, obre\'l; després prem «Entrar».')}</div>`;
}
async function olvide(){
  const mail = v('ac-mail'); if(!mail){ $('ac-err').innerHTML = `<div class="err">${T('Escribe primero tu correo.', 'Escriu primer el teu correu.')}</div>`; return; }
  const { error } = await NX.sb.auth.resetPasswordForEmail(mail, { redirectTo: location.href.split('#')[0] });
  $('ac-err').innerHTML = error ? errHtml(error) : `<div class="okmsg">${T('Si el correo está registrado, te llegará un enlace para poner una contraseña nueva.', 'Si el correu està registrat, et arribarà un enllaç per posar una contrasenya nova.')}</div>`;
}
function pantallaNuevaClave(){
  $('app').innerHTML = `<div class="acceso"><div class="card"><img src="../assets/logo/nexus-logo.png" alt="Nexus"><h3>${T('Contraseña nueva', 'Contrasenya nova')}</h3>
    <input type="password" id="nc-pass" placeholder="${T('Mínimo 8 caracteres', 'Mínim 8 caràcters')}"><div id="nc-err"></div>
    <button class="btn pri" style="margin-top:12px;" onclick="guardarClave()">${T('Guardar', 'Desar')}</button></div></div>`;
}
async function guardarClave(){
  const p = $('nc-pass').value; if(p.length < 8){ $('nc-err').innerHTML = `<div class="err">${T('Mínimo 8 caracteres.', 'Mínim 8 caràcters.')}</div>`; return; }
  const { data, error } = await NX.sb.auth.updateUser({ password: p });
  if(error){ $('nc-err').innerHTML = errHtml(error); return; }
  history.replaceState(null, '', location.pathname); NX.user = data.user; await cargarYo();
}
async function cargarYo(){
  const mail = String((NX.user && NX.user.email) || '').toLowerCase();
  const est = (await NX.sb.rpc('nx_mi_estado')).data || {};
  if(est.existe && est.activo && !est.activada){
    if(est.otra_cuenta){ await NX.sb.auth.signOut(); pantallaAcceso(`<div class="err">${T('Este correo ya se activó con otra cuenta. Pide a presidencia un código nuevo.', 'Aquest correu ja es va activar amb un altre compte. Demana a presidència un codi nou.')}</div>`); return; }
    pantallaCodigo(); return;
  }
  const { data } = await NX.sb.from('nx_equipo').select('email,nombre,rol,area,telefono,activo,uid,creado_en').ilike('email', mail).maybeSingle();
  if(!data || !data.activo){
    await NX.sb.auth.signOut();
    pantallaAcceso(`<div class="err">${T('Tu correo no está (o ya no está) en el equipo de Nexus. Pide a presidencia que te añada.', 'El teu correu no és (o ja no és) a l\'equip de Nexus. Demana a presidència que t\'hi afegeixi.')}</div>`);
    return;
  }
  NX.yo = data; armarEstructura(); window.addEventListener('hashchange', ruta); ruta();
}
function pantallaCodigo(msg){
  $('app').innerHTML = `<div class="acceso"><div class="card"><img src="../assets/logo/nexus-logo.png" alt="Nexus">
    <h3>🔑 ${T('Código de alta', 'Codi d\'alta')}</h3>
    <p class="sub">${T('La primera vez hay que escribir el código que te ha dado presidencia. Solo se pide una vez.', 'La primera vegada cal escriure el codi que t\'ha donat presidència. Només es demana una vegada.')}</p>
    ${msg || ''}<input id="cod" placeholder="XXXXXXXX" style="text-transform:uppercase;letter-spacing:.15em;font-size:20px;text-align:center;" onkeydown="if(event.key==='Enter')activarCodigo()">
    <button class="btn pri" style="width:100%;justify-content:center;margin-top:12px;" onclick="activarCodigo()">${T('Activar mi cuenta', 'Activar el meu compte')}</button>
    <div class="fila" style="justify-content:center;margin-top:12px;"><button class="link sub" onclick="salir()">${T('Salir', 'Sortir')}</button></div></div></div>`;
}
async function activarCodigo(){
  const { data, error } = await NX.sb.rpc('nx_activar', { p_codigo: v('cod') });
  if(error || !data){ pantallaCodigo(`<div class="err">${T('Código incorrecto o ya usado.', 'Codi incorrecte o ja utilitzat.')}</div>`); return; }
  toast('✅ ' + T('Cuenta activada', 'Compte activat')); await cargarYo();
}
const nuevoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(8))).map(b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');
async function regenerarCodigo(email){
  if(!confirm(T('Se desvinculará la cuenta actual de esta persona y tendrá que activarla otra vez con el código nuevo. ¿Seguir?', 'Es desvincularà el compte actual d\'aquesta persona i l\'haurà d\'activar de nou amb el codi nou. Continuar?'))) return;
  const c = nuevoCodigo();
  const { error } = await NX.sb.from('nx_equipo').update({ codigo_alta: c, uid: null }).eq('email', email);
  if(error){ alert(error.message); return; }
  alert(T('Código nuevo para ', 'Codi nou per a ') + email + ': ' + c); ruta();
}
async function salir(){ await NX.sb.auth.signOut(); location.hash = ''; location.reload(); }
function cambiarIdioma(){ NX.lang = NX.lang === 'ca' ? 'es' : 'ca'; try { localStorage.setItem('nx_lang', NX.lang); } catch(e){} document.documentElement.lang = NX.lang; if(NX.yo){ armarEstructura(); ruta(); } else pantallaAcceso(); }

// ---------- Estructura y rutas ----------
function menu(){
  const m = [['inicio', '🏠', T('Inicio', 'Inici')], ['personas', '👥', T('Personas', 'Persones')], ['proyectos', '🌍', T('Proyectos', 'Projectes')]];
  if(esGestion()) m.push(['subvenciones', '💶', T('Subvenciones', 'Subvencions')]);
  m.push(['equipo', '🧑‍🤝‍🧑', T('Equipo', 'Equip')]);
  return m;
}
function armarEstructura(){
  $('app').innerHTML = `<header class="cab"><div class="cab-in">
      <a href="#inicio"><img src="../assets/logo/nexus-logo-horitzontal.png" alt="Nexus"></a>
      <nav id="nav">${menu().map(([k, ic, t]) => `<a href="#${k}" data-k="${k}">${ic} ${t}</a>`).join('')}</nav>
      <div class="yo"><b>${esc(NX.yo.nombre)}</b><br>${rolTxt(NX.yo.rol)} · <button class="link" onclick="cambiarIdioma()">${NX.lang === 'ca' ? 'ES' : 'CA'}</button> · <button class="link" onclick="salir()">${T('Salir', 'Sortir')}</button></div>
    </div></header><main id="vista"></main>
    <footer class="sub" style="text-align:center;padding:0 0 20px;">Nexus Espanya-Àfrica · Intranet ${NX_VERSION} · <button class="link sub" onclick="salir()">${T('Cerrar sesión', 'Tancar sessió')}</button></footer>`;
}
async function ruta(){
  const [k, id] = (location.hash.replace('#', '') || 'inicio').split('/');
  document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.k === k || (k === 'persona' && a.dataset.k === 'personas') || (k === 'proyecto' && a.dataset.k === 'proyectos')));
  const vista = $('vista'); if(!vista) return;
  vista.innerHTML = `<div class="nx-carga">${T('Cargando…', 'Carregant…')}</div>`;
  clearInterval(NX.reloj);
  try {
    if(k === 'personas') await vPersonas();
    else if(k === 'persona' && id) await vPersona(id);
    else if(k === 'proyectos') await vProyectos();
    else if(k === 'proyecto' && id) await vProyecto(id);
    else if(k === 'subvenciones' && esGestion()) await vSubvenciones();
    else if(k === 'equipo') await vEquipo();
    else await vInicio();
  } catch(e){ console.error(e); vista.innerHTML = errHtml(e); }
  window.scrollTo(0, 0);
}

// ---------- Inicio ----------
async function vInicio(){
  const yo = NX.yo.email.toLowerCase(), ini = hoyISO().slice(0, 8) + '01';
  const [fich, avisos, nPers, nProy, misAct, subv] = await Promise.all([
    q(NX.sb.from('nx_fichajes').select('*').eq('email', yo).gte('entrada', new Date(Date.now() - 8 * 864e5).toISOString()).order('entrada', { ascending: false })),
    q(NX.sb.from('nx_avisos').select('*').order('creado_en', { ascending: false }).limit(6)),
    NX.sb.from('nx_personas').select('id', { count: 'exact', head: true }).eq('activo', true),
    NX.sb.from('nx_proyectos').select('id', { count: 'exact', head: true }).eq('estado', 'activo'),
    NX.sb.from('nx_actuaciones').select('id', { count: 'exact', head: true }).eq('tecnico_email', yo).gte('fecha', ini),
    esGestion() ? q(NX.sb.from('nx_subvenciones').select('id,titulo,fecha_limite,hora_limite,importe,estado').in('estado', ['seguimiento', 'abierta']).not('fecha_limite', 'is', null).gte('fecha_limite', hoyISO()).order('fecha_limite').limit(6)) : Promise.resolve([])
  ]);
  NX.cache.fich = fich;
  const L = T;
  $('vista').innerHTML = `
    <div class="titulo"><h2>${L('Hola', 'Hola')}, ${esc(NX.yo.nombre.split(' ')[0])} 👋</h2><span class="sub">${new Date().toLocaleDateString(NX.lang === 'ca' ? 'ca-ES' : 'es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
    <div class="card fich" id="fich"></div>
    <div class="cifras">
      <div class="cifra"><b>${nPers.count ?? '—'}</b><span>${L('personas atendidas (activas)', 'persones ateses (actives)')}</span></div>
      <div class="cifra"><b>${nProy.count ?? '—'}</b><span>${L('proyectos activos', 'projectes actius')}</span></div>
      <div class="cifra"><b>${misAct.count ?? '—'}</b><span>${L('mis actuaciones este mes', 'les meves actuacions aquest mes')}</span></div>
    </div>
    ${subv.length ? `<div class="card"><h3>⏰ ${L('Próximos plazos de subvenciones', 'Propers terminis de subvencions')}</h3>${subv.map(s => { const d = Math.round((new Date(s.fecha_limite + 'T00:00:00') - new Date(hoyISO() + 'T00:00:00')) / 864e5); return `<div class="fila" style="justify-content:space-between;padding:6px 0;border-bottom:1px dashed var(--line);"><a href="#subvenciones">${esc(s.titulo)}</a><span><span class="chip ${d <= 7 ? 'r' : d <= 30 ? 'o' : 'g'}">${d === 0 ? L('hoy', 'avui') : d + ' ' + L('días', 'dies')}</span> ${fFecha(s.fecha_limite)}</span></div>`; }).join('')}</div>` : ''}
    <div class="card"><div class="titulo"><h3>📣 ${L('Avisos del equipo', 'Avisos de l\'equip')}</h3>${esGestion() ? `<button class="btn peq" onclick="nuevoAviso()">➕ ${L('Aviso', 'Avís')}</button>` : ''}</div>
      ${avisos.length ? avisos.map(a => `<div style="padding:8px 0;border-bottom:1px dashed var(--line);"><b>${esc(a.titulo)}</b> <span class="sub">· ${fFecha(a.creado_en)}</span>${a.texto ? `<div style="white-space:pre-wrap;">${esc(a.texto)}</div>` : ''}${esGestion() ? ` <button class="link sub" onclick="borrarAviso(${a.id})">${L('quitar', 'treure')}</button>` : ''}</div>`).join('') : `<p class="sub">${L('No hay avisos.', 'No hi ha avisos.')}</p>`}</div>`;
  pintarFichaje();
}
function pintarFichaje(){
  const f = NX.cache.fich || [], abierto = f.find(x => !x.salida), hoy = hoyISO();
  const msDe = x => (x.salida ? new Date(x.salida) : new Date()) - new Date(x.entrada);
  const hoyMs = f.filter(x => x.entrada.slice(0, 10) === hoy || (x.entrada && new Date(x.entrada).toDateString() === new Date().toDateString())).reduce((t, x) => t + msDe(x), 0);
  const box = $('fich'); if(!box) return;
  box.classList.toggle('dentro', !!abierto);
  box.innerHTML = abierto
    ? `<div><div class="sub">⏱️ ${T('Has entrado a las', 'Has entrat a les')} ${fHora(abierto.entrada)} · ${modoTxt(abierto.modo).toLowerCase()}</div><div class="reloj" id="reloj">${fHoras(msDe(abierto))}</div><div class="sub">${T('Hoy en total', 'Avui en total')}: ${fHoras(hoyMs)}</div></div>
       <button class="btn pri" onclick="fichar('salida', ${abierto.id})">⏹ ${T('Fichar la salida', 'Fitxar la sortida')}</button>`
    : `<div><div class="sub">${T('No estás fichado/a ahora', 'No estàs fitxat/ada ara')}</div><div class="reloj">${fHoras(hoyMs)}</div><div class="sub">${T('trabajado hoy', 'treballat avui')}</div></div>
       <select id="fich-modo" style="width:auto;"><option value="presencial">${T('Presencial', 'Presencial')}</option><option value="teletrabajo">${T('Teletrabajo', 'Teletreball')}</option><option value="actividad">${T('Actividad fuera', 'Activitat fora')}</option></select>
       <button class="btn ok" onclick="fichar('entrada')">▶ ${T('Fichar la entrada', 'Fitxar l\'entrada')}</button>`;
  clearInterval(NX.reloj);
  if(abierto) NX.reloj = setInterval(() => { const r = $('reloj'); if(r) r.textContent = fHoras(msDe(abierto)); else clearInterval(NX.reloj); }, 30000);
}
async function fichar(que, id){
  try {
    if(que === 'entrada') await q(NX.sb.from('nx_fichajes').insert({ email: NX.yo.email.toLowerCase(), modo: v('fich-modo') || 'presencial' }));
    else await q(NX.sb.from('nx_fichajes').update({ salida: new Date().toISOString() }).eq('id', id));
    toast(que === 'entrada' ? T('✅ Entrada fichada', '✅ Entrada fitxada') : T('✅ Salida fichada', '✅ Sortida fitxada'));
    NX.cache.fich = await q(NX.sb.from('nx_fichajes').select('*').eq('email', NX.yo.email.toLowerCase()).gte('entrada', new Date(Date.now() - 8 * 864e5).toISOString()).order('entrada', { ascending: false }));
    pintarFichaje();
  } catch(e){ alert(e.message); }
}
function nuevoAviso(){
  modal('📣 ' + T('Nuevo aviso para el equipo', 'Nou avís per a l\'equip'), `<label>${T('Título', 'Títol')}</label><input id="av-t"><label>${T('Texto', 'Text')}</label><textarea id="av-x" rows="4"></textarea>`,
    `<button class="btn pri" onclick="guardarAviso()">${T('Publicar', 'Publicar')}</button>`);
}
async function guardarAviso(){ if(!v('av-t')) return; try { await q(NX.sb.from('nx_avisos').insert({ titulo: v('av-t'), texto: v('av-x') || null })); cerrarModal(); ruta(); } catch(e){ alert(e.message); } }
async function borrarAviso(id){ if(!confirm(T('¿Quitar este aviso?', 'Treure aquest avís?'))) return; await NX.sb.from('nx_avisos').delete().eq('id', id); ruta(); }

// ---------- Equipo: fichajes del mes y gestión del equipo ----------
NX.mes = hoyISO().slice(0, 7);
function mesMover(n){ const [y, m] = NX.mes.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); NX.mes = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); ruta(); }
async function vEquipo(){
  const [y, m] = NX.mes.split('-').map(Number);
  const desde = new Date(y, m - 1, 1).toISOString(), hasta = new Date(y, m, 1).toISOString();
  let qf = NX.sb.from('nx_fichajes').select('*').gte('entrada', desde).lt('entrada', hasta).order('entrada', { ascending: false });
  if(!esGestion()) qf = qf.eq('email', NX.yo.email.toLowerCase());
  const [fich, equipo] = await Promise.all([q(qf), q(NX.sb.from('nx_equipo').select('email,nombre,rol,area,telefono,activo,uid,creado_en').order('nombre'))]);
  if(esAdmin()){ const cods = (await NX.sb.rpc('nx_codigos')).data || []; equipo.forEach(x => { const c = cods.find(y => y.email === x.email); if(c) x.codigo_alta = c.codigo_alta; }); }
  NX.cache.fichMes = fich; NX.cache.equipo = equipo;
  const nom = e => (equipo.find(x => x.email.toLowerCase() === String(e).toLowerCase()) || {}).nombre || e;
  const ms = x => x.salida ? new Date(x.salida) - new Date(x.entrada) : 0;
  const porPersona = {}; fich.forEach(x => { const k = x.email.toLowerCase(); const o = porPersona[k] = porPersona[k] || { ms: 0, dias: new Set(), abiertos: 0 }; o.ms += ms(x); o.dias.add(x.entrada.slice(0, 10)); if(!x.salida) o.abiertos++; });
  const nombreMes = new Date(y, m - 1, 1).toLocaleDateString(NX.lang === 'ca' ? 'ca-ES' : 'es-ES', { month: 'long', year: 'numeric' });
  $('vista').innerHTML = `
    <div class="titulo"><h2>🧑‍🤝‍🧑 ${T('Equipo', 'Equip')}</h2>
      <div class="fila"><button class="btn peq" onclick="mesMover(-1)">◀</button><b style="min-width:150px;text-align:center;">${nombreMes}</b><button class="btn peq" onclick="mesMover(1)">▶</button>
      <button class="btn peq" onclick="exportarFichajes()">⬇️ Excel (CSV)</button></div></div>
    ${esGestion() ? `<div class="card"><h3>${T('Horas del equipo este mes', 'Hores de l\'equip aquest mes')}</h3><div class="tw"><table><thead><tr><th>${T('Persona', 'Persona')}</th><th>${T('Días', 'Dies')}</th><th>${T('Horas', 'Hores')}</th><th>${T('Sin salida', 'Sense sortida')}</th></tr></thead>
      <tbody>${Object.entries(porPersona).sort((a, b) => nom(a[0]).localeCompare(nom(b[0]))).map(([e, o]) => `<tr><td>${esc(nom(e))}</td><td>${o.dias.size}</td><td><b>${fHoras(o.ms)}</b></td><td>${o.abiertos ? `<span class="chip o">${o.abiertos}</span>` : '—'}</td></tr>`).join('') || `<tr><td colspan="4" class="sub">${T('Nadie ha fichado este mes.', 'Ningú no ha fitxat aquest mes.')}</td></tr>`}</tbody></table></div></div>` : ''}
    <div class="card"><h3>${esGestion() ? T('Todos los fichajes', 'Tots els fitxatges') : T('Mis fichajes', 'Els meus fitxatges')}</h3><div class="tw"><table><thead><tr>${esGestion() ? `<th>${T('Persona', 'Persona')}</th>` : ''}<th>${T('Día', 'Dia')}</th><th>${T('Entrada', 'Entrada')}</th><th>${T('Salida', 'Sortida')}</th><th>${T('Tiempo', 'Temps')}</th><th>${T('Modo', 'Mode')}</th>${esAdmin() ? '<th></th>' : ''}</tr></thead>
      <tbody>${fich.map(x => `<tr>${esGestion() ? `<td>${esc(nom(x.email))}</td>` : ''}<td>${fFecha(x.entrada)}</td><td>${fHora(x.entrada)}</td><td>${x.salida ? fHora(x.salida) : `<span class="chip o">${T('abierto', 'obert')}</span>`}</td><td>${x.salida ? fHoras(ms(x)) : '—'}</td><td>${esc(modoTxt(x.modo))}</td>${esAdmin() ? `<td><button class="link" onclick="corregirFichaje(${x.id})">✏️</button></td>` : ''}</tr>`).join('') || `<tr><td colspan="7" class="sub">${T('Sin fichajes este mes.', 'Sense fitxatges aquest mes.')}</td></tr>`}</tbody></table></div></div>
    <div class="card"><div class="titulo"><h3>${T('Personas del equipo', 'Persones de l\'equip')} (${equipo.filter(x => x.activo).length})</h3>${esAdmin() ? `<button class="btn pri peq" onclick="miembroForm()">➕ ${T('Añadir persona', 'Afegir persona')}</button>` : ''}</div>
      <div class="tw"><table><thead><tr><th>${T('Nombre', 'Nom')}</th><th>${T('Correo', 'Correu')}</th><th>${T('Rol', 'Rol')}</th><th>${T('Área', 'Àrea')}</th><th>${T('Estado', 'Estat')}</th>${esAdmin() ? '<th></th>' : ''}</tr></thead>
      <tbody>${equipo.map(x => `<tr><td><b>${esc(x.nombre)}</b></td><td>${esc(x.email)}</td><td>${rolTxt(x.rol)}</td><td>${esc(x.area || '')}</td><td>${!x.activo ? `<span class="chip gr">${T('de baja', 'de baixa')}</span>` : x.uid ? `<span class="chip g">${T('activo', 'actiu')}</span>` : `<span class="chip o">${T('pendiente de activar', 'pendent d\'activar')}</span>${esAdmin() && x.codigo_alta ? `<br><span class="sub">${T('código', 'codi')}: <b style="letter-spacing:.1em;">${esc(x.codigo_alta)}</b></span>` : ''}`}</td>${esAdmin() ? `<td style="white-space:nowrap;"><button class="link" title="${T('Editar', 'Editar')}" onclick="miembroForm('${esc(x.email)}')">✏️</button> <button class="link" title="${T('Código de alta nuevo', 'Codi d\'alta nou')}" onclick="regenerarCodigo('${esc(x.email)}')">🔑</button></td>` : ''}</tr>`).join('')}</tbody></table></div>
      ${esAdmin() ? `<p class="sub" style="margin:8px 0 0;">${T('Al añadir a alguien sale su código de alta. Dale el código y dile que entre con «Primera vez: crear mi contraseña» usando el mismo correo; la primera vez le pedirá el código. Con 🔑 le das uno nuevo si cambia de cuenta.', 'Quan afegeixis algú surt el seu codi d\'alta. Dona-li el codi i digues-li que entri amb «Primera vegada: crear la meva contrasenya» amb el mateix correu; la primera vegada li demanarà el codi. Amb 🔑 li dones un de nou si canvia de compte.')}</p>` : ''}</div>`;
}
function exportarFichajes(){
  const eq = NX.cache.equipo || [], nom = e => (eq.find(x => x.email.toLowerCase() === String(e).toLowerCase()) || {}).nombre || e;
  descargarCSV(`fichajes-nexus-${NX.mes}.csv`, [T('Persona', 'Persona'), T('Correo', 'Correu'), T('Día', 'Dia'), T('Entrada', 'Entrada'), T('Salida', 'Sortida'), T('Minutos', 'Minuts'), T('Modo', 'Mode'), T('Nota', 'Nota')],
    (NX.cache.fichMes || []).map(x => [nom(x.email), x.email, fFecha(x.entrada), fHora(x.entrada), x.salida ? fHora(x.salida) : '', x.salida ? Math.round((new Date(x.salida) - new Date(x.entrada)) / 60000) : '', modoTxt(x.modo), x.nota || '']));
}
function corregirFichaje(id){
  const x = (NX.cache.fichMes || []).find(f => f.id === id); if(!x) return;
  const loc = iso => { if(!iso) return ''; const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
  modal('✏️ ' + T('Corregir fichaje', 'Corregir fitxatge'), `<label>${T('Entrada', 'Entrada')}</label><input type="datetime-local" id="cf-e" value="${loc(x.entrada)}"><label>${T('Salida', 'Sortida')}</label><input type="datetime-local" id="cf-s" value="${loc(x.salida)}"><label>${T('Motivo de la corrección', 'Motiu de la correcció')}</label><input id="cf-n" value="${esc(x.nota || '')}">`,
    `<button class="btn pri" onclick="guardarCorreccion(${id})">${T('Guardar', 'Desar')}</button>`);
}
async function guardarCorreccion(id){
  const e = v('cf-e'), s = v('cf-s'); if(!e) return;
  if(s && new Date(s) <= new Date(e)){ alert(T('La salida tiene que ser después de la entrada.', 'La sortida ha de ser després de l\'entrada.')); return; }
  try { await q(NX.sb.from('nx_fichajes').update({ entrada: new Date(e).toISOString(), salida: s ? new Date(s).toISOString() : null, nota: (v('cf-n') ? v('cf-n') + ' · ' : '') + T('corregido por', 'corregit per') + ' ' + NX.yo.nombre }).eq('id', id)); cerrarModal(); ruta(); } catch(err){ alert(err.message); }
}
function miembroForm(email){
  const x = email ? (NX.cache.equipo || []).find(m => m.email === email) : null;
  modal(x ? '✏️ ' + esc(x.nombre) : '➕ ' + T('Persona del equipo', 'Persona de l\'equip'), `
    <label>${T('Nombre y apellidos', 'Nom i cognoms')}</label><input id="mb-n" value="${esc(x ? x.nombre : '')}">
    <label>${T('Correo (con el que entrará)', 'Correu (amb el qual entrarà)')}</label><input id="mb-e" type="email" value="${esc(x ? x.email : '')}" ${x ? 'disabled' : ''}>
    <div class="grid2"><div><label>${T('Rol', 'Rol')}</label><select id="mb-r">${Object.keys(ROLES).map(r => `<option value="${r}" ${x && x.rol === r ? 'selected' : (!x && r === 'tecnico' ? 'selected' : '')}>${rolTxt(r)}</option>`).join('')}</select></div>
    <div><label>${T('Área', 'Àrea')}</label><input id="mb-a" value="${esc(x ? x.area || '' : '')}" placeholder="${T('Ej.: Acompañamiento, Cooperación…', 'Ex.: Acompanyament, Cooperació…')}"></div></div>
    <label>${T('Teléfono', 'Telèfon')}</label><input id="mb-t" value="${esc(x ? x.telefono || '' : '')}">
    ${x ? `<label style="display:flex;gap:8px;align-items:center;"><input type="checkbox" id="mb-act" style="width:auto;" ${x.activo ? 'checked' : ''}> ${T('Activo (si lo desmarcas ya no podrá entrar)', 'Actiu (si el desmarques ja no podrà entrar)')}</label>` : ''}
    <p class="sub">${T('Roles: Administración (todo) · Coordinación (todo menos el equipo) · Técnico/a (personas y proyectos) · Voluntariado (solo las personas que tiene asignadas).', 'Rols: Administració (tot) · Coordinació (tot menys l\'equip) · Tècnic/a (persones i projectes) · Voluntariat (només les persones que té assignades).')}</p>`,
    `<button class="btn pri" onclick="guardarMiembro(${x ? `'${esc(x.email)}'` : ''})">${T('Guardar', 'Desar')}</button>`);
}
async function guardarMiembro(email){
  const fila = { nombre: v('mb-n'), rol: v('mb-r'), area: v('mb-a') || null, telefono: v('mb-t') || null };
  if(!fila.nombre){ alert(T('Falta el nombre.', 'Falta el nom.')); return; }
  try {
    if(email){ fila.activo = $('mb-act').checked; if(email.toLowerCase() === NX.yo.email.toLowerCase() && (!fila.activo || fila.rol !== 'admin') && !confirm(T('Te estás quitando a ti mismo/a la administración. ¿Seguro?', 'T\'estàs traient a tu mateix/a l\'administració. Segur?'))) return; await q(NX.sb.from('nx_equipo').update(fila).eq('email', email)); }
    else { const e = v('mb-e').toLowerCase(); if(!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(e)){ alert(T('Correo no válido.', 'Correu no vàlid.')); return; } const c = nuevoCodigo(); await q(NX.sb.from('nx_equipo').insert(Object.assign({ email: e, codigo_alta: c }, fila))); alert(T('Persona añadida. Su código de alta es: ', 'Persona afegida. El seu codi d\'alta és: ') + c + '\n\n' + T('Dáselo junto con la dirección de la Intranet.', 'Dona-l\'hi amb l\'adreça de la Intranet.')); }
    cerrarModal(); ruta();
  } catch(err){ alert(/duplicate/i.test(err.message) ? T('Ese correo ya está en el equipo.', 'Aquest correu ja és a l\'equip.') : err.message); }
}

// ---------- Personas atendidas ----------
NX.filtroP = { txt: '', mias: false, bajas: false };
async function vPersonas(){
  const personas = await q(NX.sb.from('nx_personas').select('id,nombre,apellidos,municipio,pais,nacionalidad,telefono,tecnico_email,activo,creado_en').order('creado_en', { ascending: false }).limit(2000));
  NX.cache.personas = personas;
  $('vista').innerHTML = `<div class="titulo"><h2>👥 ${T('Personas atendidas', 'Persones ateses')}</h2>${puedeEditar() ? `<button class="btn pri" onclick="personaForm()">➕ ${T('Nueva persona', 'Nova persona')}</button>` : ''}</div>
    <div class="card"><div class="fila"><input id="p-bus" style="flex:1;min-width:200px;" placeholder="🔎 ${T('Buscar por nombre, teléfono, municipio…', 'Cercar per nom, telèfon, municipi…')}" value="${esc(NX.filtroP.txt)}" oninput="NX.filtroP.txt=this.value;pintarPersonas()">
      <label style="display:flex;gap:6px;align-items:center;margin:0;font-weight:600;"><input type="checkbox" style="width:auto;" ${NX.filtroP.mias ? 'checked' : ''} onchange="NX.filtroP.mias=this.checked;pintarPersonas()"> ${T('Solo las mías', 'Només les meves')}</label>
      <label style="display:flex;gap:6px;align-items:center;margin:0;font-weight:600;"><input type="checkbox" style="width:auto;" ${NX.filtroP.bajas ? 'checked' : ''} onchange="NX.filtroP.bajas=this.checked;pintarPersonas()"> ${T('Ver también las de baja', 'Veure també les de baixa')}</label>
      <button class="btn peq" onclick="exportarPersonas()">⬇️ CSV</button></div>
      <div id="p-lista" style="margin-top:10px;"></div></div>`;
  pintarPersonas();
}
function personasFiltradas(){
  const f = NX.filtroP, n = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), t = n(f.txt), yo = NX.yo.email.toLowerCase();
  return (NX.cache.personas || []).filter(p => (f.bajas || p.activo) && (!f.mias || String(p.tecnico_email || '').toLowerCase() === yo) && (!t || n([p.nombre, p.apellidos, p.telefono, p.municipio, p.nacionalidad].join(' ')).includes(t)));
}
function pintarPersonas(){
  const l = personasFiltradas(), eq = NX.cache.equipo || [];
  $('p-lista').innerHTML = l.length ? `<div class="sub" style="margin-bottom:6px;">${l.length} ${T('personas', 'persones')}</div><div class="tw"><table><thead><tr><th>${T('Nombre', 'Nom')}</th><th>${T('Municipio / país', 'Municipi / país')}</th><th>${T('Teléfono', 'Telèfon')}</th><th>${T('Referente', 'Referent')}</th><th>${T('Alta', 'Alta')}</th></tr></thead>
    <tbody>${l.slice(0, 400).map(p => `<tr class="clic" onclick="location.hash='persona/${p.id}'"><td><b>${esc(p.nombre)} ${esc(p.apellidos || '')}</b>${p.activo ? '' : ` <span class="chip gr">${T('baja', 'baixa')}</span>`}</td><td>${esc([p.municipio, p.pais].filter(Boolean).join(' · '))}</td><td>${esc(p.telefono || '')}</td><td>${esc(((eq.find(x => x.email.toLowerCase() === String(p.tecnico_email || '').toLowerCase()) || {}).nombre) || p.tecnico_email || '')}</td><td>${fFecha(p.creado_en)}</td></tr>`).join('')}</tbody></table></div>`
    : `<p class="sub">${T('No hay personas con este filtro.', 'No hi ha persones amb aquest filtre.')}</p>`;
}
function exportarPersonas(){
  descargarCSV('personas-nexus.csv', [T('Nombre', 'Nom'), T('Apellidos', 'Cognoms'), T('Municipio', 'Municipi'), T('País', 'País'), T('Nacionalidad', 'Nacionalitat'), T('Referente', 'Referent'), T('Alta', 'Alta'), T('Activa', 'Activa')],
    personasFiltradas().map(p => [p.nombre, p.apellidos || '', p.municipio || '', p.pais || '', p.nacionalidad || '', p.tecnico_email || '', fFecha(p.creado_en), p.activo ? 'sí' : 'no']));
}
const PAISES = ['Espanya', 'Camerun', 'Ruanda', 'Altres'];
async function personaForm(id){
  if(!NX.cache.equipo) NX.cache.equipo = await q(NX.sb.from('nx_equipo').select('email,nombre,rol,area,telefono,activo,uid,creado_en').order('nombre'));
  const p = id ? await q(NX.sb.from('nx_personas').select('*').eq('id', id).single()) : { pais: 'Espanya', tecnico_email: NX.yo.email.toLowerCase(), consentimiento_fecha: hoyISO(), consentimiento_tipo: 'papel' };
  const inp = (k, l, t) => `<div><label>${l}</label><input id="pf-${k}" type="${t || 'text'}" value="${esc(p[k] || '')}"></div>`;
  modal(id ? '✏️ ' + esc(p.nombre) : '➕ ' + T('Nueva persona atendida', 'Nova persona atesa'), `
    <div class="grid2">${inp('nombre', T('Nombre', 'Nom'))}${inp('apellidos', T('Apellidos', 'Cognoms'))}</div>
    <div class="grid3">${inp('dni_nie', 'DNI / NIE / ' + T('pasaporte', 'passaport'))}${inp('fecha_nacimiento', T('Nacimiento', 'Naixement'), 'date')}<div><label>${T('Sexo', 'Sexe')}</label><select id="pf-sexo"><option value="">—</option>${[['mujer', T('Mujer', 'Dona')], ['hombre', T('Hombre', 'Home')], ['otro', T('Otro', 'Altre')]].map(([k, t]) => `<option value="${k}" ${p.sexo === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
    <div class="grid3">${inp('telefono', T('Teléfono', 'Telèfon'))}${inp('email', T('Correo', 'Correu'), 'email')}${inp('nacionalidad', T('Nacionalidad', 'Nacionalitat'))}</div>
    <div class="grid2">${inp('municipio', T('Municipio / ciudad', 'Municipi / ciutat'))}<div><label>${T('País donde se atiende', 'País on s\'atén')}</label><select id="pf-pais">${PAISES.map(x => `<option ${p.pais === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div>
    <label>${T('Situación (qué necesita)', 'Situació (què necessita)')}</label><textarea id="pf-situacion" rows="2">${esc(p.situacion || '')}</textarea>
    <label>${T('Referente en Nexus', 'Referent a Nexus')}</label><select id="pf-tecnico_email">${(NX.cache.equipo || []).filter(x => x.activo).map(x => `<option value="${esc(x.email.toLowerCase())}" ${String(p.tecnico_email || '').toLowerCase() === x.email.toLowerCase() ? 'selected' : ''}>${esc(x.nombre)} (${rolTxt(x.rol)})</option>`).join('')}</select>
    <div class="card" style="background:#fffaf0;border-color:#f1d9a6;margin:14px 0 0;">
      <b>🔒 ${T('Consentimiento de protección de datos', 'Consentiment de protecció de dades')}</b>
      <p class="sub" style="margin:4px 0;">${T('Sin el consentimiento firmado no se puede guardar ningún dato. ', 'Sense el consentiment signat no es pot desar cap dada. ')}<button class="link" onclick="imprimirConsentimiento()">🖨️ ${T('Imprimir el modelo para firmar', 'Imprimir el model per signar')}</button></p>
      <div class="grid2"><div><label>${T('Cómo lo ha firmado', 'Com l\'ha signat')}</label><select id="pf-consentimiento_tipo"><option value="papel" ${p.consentimiento_tipo === 'papel' ? 'selected' : ''}>${T('En papel', 'En paper')}</option><option value="digital" ${p.consentimiento_tipo === 'digital' ? 'selected' : ''}>${T('Digital', 'Digital')}</option></select></div>${inp('consentimiento_fecha', T('Fecha de la firma', 'Data de la signatura'), 'date')}</div>
      ${id ? '' : `<label style="display:flex;gap:8px;align-items:center;"><input type="checkbox" id="pf-cons-ok" style="width:auto;"> ${T('Confirmo que la persona ha firmado el consentimiento', 'Confirmo que la persona ha signat el consentiment')}</label>`}</div>
    <label>${T('Notas internas', 'Notes internes')}</label><textarea id="pf-notas" rows="2">${esc(p.notas || '')}</textarea>
    ${id ? `<label style="display:flex;gap:8px;align-items:center;"><input type="checkbox" id="pf-activo" style="width:auto;" ${p.activo ? 'checked' : ''}> ${T('Persona activa (desmarca para darla de baja)', 'Persona activa (desmarca per donar-la de baixa)')}</label>` : ''}`,
    `<button class="btn pri" onclick="guardarPersona(${id ? `'${id}'` : ''})">💾 ${T('Guardar', 'Desar')}</button>`);
}
async function guardarPersona(id){
  const k = ['nombre', 'apellidos', 'dni_nie', 'fecha_nacimiento', 'sexo', 'telefono', 'email', 'nacionalidad', 'municipio', 'pais', 'situacion', 'tecnico_email', 'consentimiento_tipo', 'consentimiento_fecha', 'notas'];
  const fila = {}; k.forEach(x => fila[x] = v('pf-' + x) || null);
  if(!fila.nombre){ alert(T('Falta el nombre.', 'Falta el nom.')); return; }
  if(!fila.consentimiento_fecha || !fila.consentimiento_tipo){ alert(T('Falta la fecha del consentimiento.', 'Falta la data del consentiment.')); return; }
  if(!id && !$('pf-cons-ok').checked){ alert(T('Hay que confirmar que ha firmado el consentimiento. Sin él no se guarda nada.', 'Cal confirmar que ha signat el consentiment. Sense ell no es desa res.')); return; }
  if(id) fila.activo = $('pf-activo').checked;
  try {
    const r = id ? await q(NX.sb.from('nx_personas').update(fila).eq('id', id).select('id')) : await q(NX.sb.from('nx_personas').insert(fila).select('id'));
    cerrarModal(); toast('💾 ' + T('Guardado', 'Desat'));
    if(id) ruta(); else location.hash = 'persona/' + r[0].id;
  } catch(e){ alert(e.message); }
}
function imprimirConsentimiento(){
  const w = window.open('', '_blank'); if(!w) return;
  const ca = NX.lang === 'ca';
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${ca ? 'Consentiment' : 'Consentimiento'}</title><style>body{font-family:Arial,sans-serif;max-width:720px;margin:30px auto;line-height:1.55;padding:0 20px;font-size:14px}h1{font-size:19px}.l{border-bottom:1px solid #000;height:26px;margin:6px 0 14px}</style></head><body>
    <img src="${location.href.split('intranet/')[0]}assets/logo/nexus-logo-horitzontal.png" style="height:60px">
    <h1>${ca ? 'Consentiment per al tractament de dades personals' : 'Consentimiento para el tratamiento de datos personales'}</h1>
    <p>${ca ? 'Nom i cognoms:' : 'Nombre y apellidos:'}</p><div class="l"></div><p>DNI / NIE / ${ca ? 'passaport' : 'pasaporte'}:</p><div class="l"></div>
    <p>${ca ? 'Autoritzo <b>Nexus Espanya-Àfrica, iniciatives socials</b> a tractar les meves dades personals amb l\'única finalitat de fer-me l\'acompanyament i el seguiment que he demanat, i de comptar-me (sense nom) a les memòries i als informes de l\'entitat. Les dades no se cediran a tercers sense el meu consentiment, llevat de les obligacions legals.' : 'Autorizo a <b>Nexus Espanya-Àfrica, iniciatives socials</b> a tratar mis datos personales con la única finalidad de acompañarme y hacer el seguimiento que he pedido, y de contarme (sin nombre) en las memorias e informes de la entidad. Los datos no se cederán a terceros sin mi consentimiento, salvo obligación legal.'}</p>
    <p>${ca ? 'Puc exercir els drets d\'accés, rectificació, supressió, oposició, limitació i portabilitat adreçant-me a l\'entitat. També puc presentar una reclamació a l\'autoritat de protecció de dades.' : 'Puedo ejercer los derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad dirigiéndome a la entidad. También puedo presentar una reclamación ante la autoridad de protección de datos.'}</p>
    <p>${ca ? 'Lloc i data:' : 'Lugar y fecha:'}</p><div class="l"></div><p>${ca ? 'Signatura:' : 'Firma:'}</p><div class="l" style="height:70px"></div>
    <p style="font-size:11px;color:#555">${ca ? 'Model orientatiu: reviseu-lo amb l\'assessorament de protecció de dades de l\'entitat abans de fer-lo servir.' : 'Modelo orientativo: revisadlo con el asesoramiento de protección de datos de la entidad antes de usarlo.'}</p>
    <script>setTimeout(function(){print()},400)<\/script></body></html>`);
  w.document.close();
}
const TIPOS_ACT = [['atencion', 'Atención', 'Atenció'], ['tramite', 'Trámite', 'Tràmit'], ['acompanamiento', 'Acompañamiento', 'Acompanyament'], ['formacion', 'Formación', 'Formació'], ['empleo', 'Empleo', 'Ocupació'], ['derivacion', 'Derivación', 'Derivació'], ['seguimiento', 'Seguimiento', 'Seguiment'], ['otro', 'Otro', 'Altre']];
const tipoTxt = k => { const x = TIPOS_ACT.find(t => t[0] === k); return x ? T(x[1], x[2]) : k; };
async function vPersona(id){
  const [p, acts, docs, parts, proys] = await Promise.all([
    q(NX.sb.from('nx_personas').select('*').eq('id', id).maybeSingle()),
    q(NX.sb.from('nx_actuaciones').select('*').eq('persona_id', id).order('fecha', { ascending: false }).order('id', { ascending: false })),
    q(NX.sb.from('nx_documentos').select('*').eq('persona_id', id).order('creado_en', { ascending: false })),
    q(NX.sb.from('nx_proyecto_participantes').select('proyecto_id,desde').eq('persona_id', id)),
    q(NX.sb.from('nx_proyectos').select('id,nombre,estado').order('nombre'))
  ]);
  if(!p){ $('vista').innerHTML = `<div class="err">${T('No se ha encontrado la persona (o no tienes acceso).', 'No s\'ha trobat la persona (o no hi tens accés).')}</div>`; return; }
  if(!NX.cache.equipo) NX.cache.equipo = await q(NX.sb.from('nx_equipo').select('email,nombre,rol,area,telefono,activo,uid,creado_en').order('nombre'));
  NX.cache.proys = proys;
  const nom = e => ((NX.cache.equipo.find(x => x.email.toLowerCase() === String(e || '').toLowerCase()) || {}).nombre) || e || '';
  const proyN = pid => (proys.find(x => x.id === pid) || {}).nombre || '';
  const edad = p.fecha_nacimiento ? Math.floor((Date.now() - new Date(p.fecha_nacimiento + 'T00:00:00')) / 31557600000) : null;
  const dato = (l, x) => x ? `<div><span class="sub">${l}</span><br><b>${esc(x)}</b></div>` : '';
  $('vista').innerHTML = `
    <div class="titulo"><div><a href="#personas" class="sub">← ${T('Personas', 'Persones')}</a><h2 style="margin-top:4px;">${esc(p.nombre)} ${esc(p.apellidos || '')} ${p.activo ? '' : `<span class="chip gr">${T('baja', 'baixa')}</span>`}</h2>
      <span class="sub">${T('Referente', 'Referent')}: ${esc(nom(p.tecnico_email))} · ${T('consentimiento', 'consentiment')} ${p.consentimiento_tipo === 'digital' ? T('digital', 'digital') : T('en papel', 'en paper')} ${fFecha(p.consentimiento_fecha)}</span></div>
      ${puedeEditar() ? `<button class="btn" onclick="personaForm('${p.id}')">✏️ ${T('Editar datos', 'Editar dades')}</button>` : ''}</div>
    <div class="card"><div class="grid3">${dato('DNI / NIE', p.dni_nie)}${dato(T('Nacimiento', 'Naixement'), p.fecha_nacimiento ? fFecha(p.fecha_nacimiento) + (edad != null ? ` (${edad})` : '') : '')}${dato(T('Nacionalidad', 'Nacionalitat'), p.nacionalidad)}${dato(T('Teléfono', 'Telèfon'), p.telefono)}${dato(T('Correo', 'Correu'), p.email)}${dato(T('Municipio / país', 'Municipi / país'), [p.municipio, p.pais].filter(Boolean).join(' · '))}</div>
      ${p.situacion ? `<div style="margin-top:10px;"><span class="sub">${T('Situación', 'Situació')}</span><div style="white-space:pre-wrap;">${esc(p.situacion)}</div></div>` : ''}
      ${p.notas ? `<div style="margin-top:8px;"><span class="sub">${T('Notas internas', 'Notes internes')}</span><div style="white-space:pre-wrap;">${esc(p.notas)}</div></div>` : ''}</div>
    <div class="grid2" style="align-items:start;">
      <div class="card"><div class="titulo"><h3>📝 ${T('Actuaciones', 'Actuacions')} (${acts.length})</h3></div>
        <div class="card" style="background:#f7fbfe;margin-bottom:12px;">
          <div class="grid2"><div><label>${T('Fecha', 'Data')}</label><input type="date" id="ac-f" value="${hoyISO()}"></div><div><label>${T('Tipo', 'Tipus')}</label><select id="ac-t">${TIPOS_ACT.map(t => `<option value="${t[0]}">${T(t[1], t[2])}</option>`).join('')}</select></div></div>
          <label>${T('Qué se ha hecho', 'Què s\'ha fet')}</label><textarea id="ac-d" rows="2"></textarea>
          <div class="grid2"><div><label>${T('Resultado', 'Resultat')}</label><input id="ac-r"></div><div><label>${T('Próximo paso', 'Pròxim pas')}</label><input id="ac-n"></div></div>
          <label>${T('Proyecto (opcional)', 'Projecte (opcional)')}</label><select id="ac-p"><option value="">—</option>${proys.filter(x => x.estado === 'activo' || parts.some(y => y.proyecto_id === x.id)).map(x => `<option value="${x.id}">${esc(x.nombre)}</option>`).join('')}</select>
          <button class="btn pri" style="margin-top:10px;" onclick="guardarActuacion('${p.id}')">💾 ${T('Guardar actuación', 'Desar actuació')}</button></div>
        <div class="timeline">${acts.map(a => `<div class="it"><div class="f">${fFecha(a.fecha)} · <b>${tipoTxt(a.tipo)}</b> · ${esc(nom(a.tecnico_email))}${a.proyecto_id ? ' · 🌍 ' + esc(proyN(a.proyecto_id)) : ''}${(a.tecnico_email || '').toLowerCase() === NX.yo.email.toLowerCase() || esAdmin() ? ` · <button class="link sub" onclick="borrarActuacion(${a.id})">${T('borrar', 'esborrar')}</button>` : ''}</div>
          ${a.descripcion ? `<div style="white-space:pre-wrap;">${esc(a.descripcion)}</div>` : ''}${a.resultado ? `<div class="sub">✔ ${esc(a.resultado)}</div>` : ''}${a.proximo_paso ? `<div class="sub">➡ ${esc(a.proximo_paso)}</div>` : ''}</div>`).join('') || `<p class="sub">${T('Todavía no hay actuaciones.', 'Encara no hi ha actuacions.')}</p>`}</div></div>
      <div>
        <div class="card"><h3>🌍 ${T('Proyectos', 'Projectes')}</h3>
          ${parts.map(x => `<div class="fila" style="justify-content:space-between;padding:5px 0;"><a href="#proyecto/${x.proyecto_id}">${esc(proyN(x.proyecto_id))}</a><span class="sub">${T('desde', 'des de')} ${fFecha(x.desde)} ${puedeEditar() ? `<button class="link sub" onclick="quitarDeProyecto('${x.proyecto_id}','${p.id}')">✕</button>` : ''}</span></div>`).join('') || `<p class="sub">${T('No participa en ningún proyecto.', 'No participa en cap projecte.')}</p>`}
          ${puedeEditar() ? `<div class="fila" style="margin-top:8px;"><select id="pp-sel" style="flex:1;"><option value="">${T('Añadir a un proyecto…', 'Afegir a un projecte…')}</option>${proys.filter(x => x.estado === 'activo' && !parts.some(y => y.proyecto_id === x.id)).map(x => `<option value="${x.id}">${esc(x.nombre)}</option>`).join('')}</select><button class="btn peq" onclick="anadirAProyecto('${p.id}')">➕</button></div>` : ''}</div>
        <div class="card"><h3>📎 ${T('Documentos', 'Documents')} (${docs.length})</h3>
          ${docs.map(d => `<div class="fila" style="justify-content:space-between;padding:5px 0;border-bottom:1px dashed var(--line);"><button class="link" onclick="verDocumento('${esc(d.ruta)}')">📄 ${esc(d.nombre)}</button><span class="sub">${fFecha(d.creado_en)}${esGestion() || (d.subido_por || '').toLowerCase() === NX.yo.email.toLowerCase() ? ` <button class="link sub" onclick="borrarDocumento(${d.id},'${esc(d.ruta)}')">✕</button>` : ''}</span></div>`).join('') || `<p class="sub">${T('Sin documentos.', 'Sense documents.')}</p>`}
          ${puedeEditar() ? `<label class="btn peq" style="margin-top:10px;display:inline-flex;color:var(--ink);">⬆️ ${T('Subir documento', 'Pujar document')}<input type="file" style="display:none;" onchange="subirDocumento('${p.id}', this)"></label><p class="sub" style="margin:6px 0 0;">${T('Solo lo necesario para el acompañamiento. Se guarda en privado.', 'Només el necessari per a l\'acompanyament. Es desa en privat.')}</p>` : ''}</div>
      </div></div>`;
}
async function guardarActuacion(pid){
  const fila = { persona_id: pid, fecha: v('ac-f') || hoyISO(), tipo: v('ac-t'), descripcion: v('ac-d') || null, resultado: v('ac-r') || null, proximo_paso: v('ac-n') || null, proyecto_id: v('ac-p') || null, tecnico_email: NX.yo.email.toLowerCase() };
  if(!fila.descripcion){ alert(T('Escribe qué se ha hecho.', 'Escriu què s\'ha fet.')); return; }
  try {
    await q(NX.sb.from('nx_actuaciones').insert(fila));
    if(fila.proyecto_id) await NX.sb.from('nx_proyecto_participantes').upsert({ proyecto_id: fila.proyecto_id, persona_id: pid }, { onConflict: 'proyecto_id,persona_id', ignoreDuplicates: true });
    toast('💾 ' + T('Actuación guardada', 'Actuació desada')); ruta();
  } catch(e){ alert(e.message); }
}
async function borrarActuacion(id){ if(!confirm(T('¿Borrar esta actuación?', 'Esborrar aquesta actuació?'))) return; const { error } = await NX.sb.from('nx_actuaciones').delete().eq('id', id); if(error) alert(error.message); ruta(); }
async function anadirAProyecto(pid){ const pr = v('pp-sel'); if(!pr) return; const { error } = await NX.sb.from('nx_proyecto_participantes').insert({ proyecto_id: pr, persona_id: pid }); if(error) alert(error.message); ruta(); }
async function quitarDeProyecto(pr, pid){ if(!confirm(T('¿Quitarla de este proyecto?', 'Treure-la d\'aquest projecte?'))) return; await NX.sb.from('nx_proyecto_participantes').delete().eq('proyecto_id', pr).eq('persona_id', pid); ruta(); }
async function subirDocumento(pid, input){
  const f = input.files && input.files[0]; if(!f) return;
  if(f.size > 15 * 1024 * 1024){ alert(T('Máximo 15 MB.', 'Màxim 15 MB.')); return; }
  const limpio = f.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-80);
  const camino = `${pid}/${Date.now()}-${limpio}`;
  try {
    const up = await NX.sb.storage.from('nx-documentos').upload(camino, f, { contentType: f.type || 'application/octet-stream' }); if(up.error) throw up.error;
    await q(NX.sb.from('nx_documentos').insert({ persona_id: pid, nombre: f.name, ruta: camino }));
    toast('📎 ' + T('Documento subido', 'Document pujat')); ruta();
  } catch(e){ alert(e.message); }
}
async function verDocumento(camino){ const { data, error } = await NX.sb.storage.from('nx-documentos').createSignedUrl(camino, 120); if(error){ alert(error.message); return; } window.open(data.signedUrl, '_blank', 'noopener'); }
async function borrarDocumento(id, rutaDoc){ if(!confirm(T('¿Borrar este documento?', 'Esborrar aquest document?'))) return; await NX.sb.storage.from('nx-documentos').remove([rutaDoc]); await NX.sb.from('nx_documentos').delete().eq('id', id); ruta(); }

// ---------- Proyectos y cooperación ----------
const ESTADOS_P = { idea: ['Idea', 'Idea', 'gr'], activo: ['Activo', 'Actiu', 'g'], pausado: ['En pausa', 'En pausa', 'o'], finalizado: ['Finalizado', 'Finalitzat', 'gr'] };
const estP = k => { const x = ESTADOS_P[k] || [k, k, 'gr']; return `<span class="chip ${x[2]}">${T(x[0], x[1])}</span>`; };
const BANDERA = { Espanya: '🇪🇸', Camerun: '🇨🇲', Ruanda: '🇷🇼' };
function progreso(inds){ const l = (inds || []).filter(i => Number(i.meta) > 0); if(!l.length) return null; return Math.round(l.reduce((t, i) => t + Math.min(1, Number(i.valor || 0) / Number(i.meta)), 0) / l.length * 100); }
async function vProyectos(){
  const [proys, inds, parts] = await Promise.all([q(NX.sb.from('nx_proyectos').select('*').order('estado').order('nombre')), q(NX.sb.from('nx_proyecto_indicadores').select('proyecto_id,meta,valor')), q(NX.sb.from('nx_proyecto_participantes').select('proyecto_id'))]);
  NX.cache.proyectos = proys;
  const orden = { activo: 0, idea: 1, pausado: 2, finalizado: 3 };
  proys.sort((a, b) => (orden[a.estado] ?? 9) - (orden[b.estado] ?? 9) || a.nombre.localeCompare(b.nombre));
  $('vista').innerHTML = `<div class="titulo"><h2>🌍 ${T('Proyectos y cooperación', 'Projectes i cooperació')}</h2>${esGestion() ? `<button class="btn pri" onclick="proyectoForm()">➕ ${T('Nuevo proyecto', 'Nou projecte')}</button>` : ''}</div>
    <div class="cifras"><div class="cifra"><b>${proys.filter(p => p.estado === 'activo').length}</b><span>${T('activos', 'actius')}</span></div>
      <div class="cifra"><b>${new Set(parts.map(x => x.proyecto_id)).size ? parts.length : 0}</b><span>${T('participaciones de personas', 'participacions de persones')}</span></div>
      <div class="cifra"><b>${fEur(proys.filter(p => p.estado === 'activo').reduce((t, p) => t + (Number(p.presupuesto) || 0), 0))}</b><span>${T('presupuesto activo', 'pressupost actiu')}</span></div></div>
    <div class="proys">${proys.map(p => { const pr = progreso(inds.filter(i => i.proyecto_id === p.id)); const n = parts.filter(x => x.proyecto_id === p.id).length; return `<div class="card proy" onclick="location.hash='proyecto/${p.id}'">
      <div class="fila" style="justify-content:space-between;"><span>${BANDERA[p.pais] || '🌐'} <span class="sub">${esc([p.lugar, p.pais].filter(Boolean).join(' · '))}</span></span>${estP(p.estado)}</div>
      <h3 style="margin:8px 0 4px;">${esc(p.nombre)}</h3>${p.socios ? `<div class="sub">🤝 ${esc(p.socios)}</div>` : ''}
      <div class="sub" style="margin:4px 0 8px;">${p.fecha_inicio ? fFecha(p.fecha_inicio) : ''}${p.fecha_fin ? ' → ' + fFecha(p.fecha_fin) : ''} · 👥 ${n}</div>
      ${pr != null ? `<div class="barra"><i style="width:${pr}%"></i></div><div class="sub" style="margin-top:3px;">${pr}% ${T('de los objetivos', 'dels objectius')}</div>` : `<div class="sub">${T('Sin indicadores todavía', 'Sense indicadors encara')}</div>`}</div>`; }).join('') || `<p class="sub">${T('Todavía no hay proyectos.', 'Encara no hi ha projectes.')}</p>`}</div>`;
}
async function proyectoForm(id){
  if(!NX.cache.equipo) NX.cache.equipo = await q(NX.sb.from('nx_equipo').select('email,nombre,rol,area,telefono,activo,uid,creado_en').order('nombre'));
  const p = id ? await q(NX.sb.from('nx_proyectos').select('*').eq('id', id).single()) : { estado: 'activo', pais: 'Espanya' };
  const inp = (k, l, t) => `<div><label>${l}</label><input id="pr-${k}" type="${t || 'text'}" value="${esc(p[k] ?? '')}"></div>`;
  modal(id ? '✏️ ' + esc(p.nombre) : '➕ ' + T('Nuevo proyecto', 'Nou projecte'), `
    ${inp('nombre', T('Nombre del proyecto', 'Nom del projecte'))}
    <label>${T('Descripción', 'Descripció')}</label><textarea id="pr-descripcion" rows="3">${esc(p.descripcion || '')}</textarea>
    <div class="grid3"><div><label>${T('País', 'País')}</label><select id="pr-pais">${PAISES.map(x => `<option ${p.pais === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>${inp('lugar', T('Lugar', 'Lloc'))}<div><label>${T('Estado', 'Estat')}</label><select id="pr-estado">${Object.keys(ESTADOS_P).map(k => `<option value="${k}" ${p.estado === k ? 'selected' : ''}>${T(ESTADOS_P[k][0], ESTADOS_P[k][1])}</option>`).join('')}</select></div></div>
    ${inp('socios', T('Socios (p. ej. Soleil Levant, Logos…)', 'Socis (p. ex. Soleil Levant, Logos…)'))}
    <div class="grid2">${inp('fecha_inicio', T('Inicio', 'Inici'), 'date')}${inp('fecha_fin', T('Fin', 'Fi'), 'date')}</div>
    <div class="grid2">${inp('presupuesto', T('Presupuesto (€)', 'Pressupost (€)'), 'number')}${inp('financiador', T('Quién lo financia', 'Qui el finança'))}</div>
    <label>${T('Responsable', 'Responsable')}</label><select id="pr-responsable_email"><option value="">—</option>${NX.cache.equipo.filter(x => x.activo).map(x => `<option value="${esc(x.email.toLowerCase())}" ${String(p.responsable_email || '') === x.email.toLowerCase() ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select>`,
    `${id && esAdmin() ? `<button class="btn peligro" onclick="borrarProyecto('${id}')">🗑 ${T('Borrar', 'Esborrar')}</button>` : ''}<button class="btn pri" onclick="guardarProyecto(${id ? `'${id}'` : ''})">💾 ${T('Guardar', 'Desar')}</button>`);
}
async function guardarProyecto(id){
  const fila = {}; ['nombre', 'descripcion', 'pais', 'lugar', 'estado', 'socios', 'fecha_inicio', 'fecha_fin', 'financiador', 'responsable_email'].forEach(k => fila[k] = v('pr-' + k) || null);
  fila.presupuesto = v('pr-presupuesto') ? Number(v('pr-presupuesto')) : null;
  if(!fila.nombre){ alert(T('Falta el nombre.', 'Falta el nom.')); return; }
  try { const r = id ? await q(NX.sb.from('nx_proyectos').update(fila).eq('id', id).select('id')) : await q(NX.sb.from('nx_proyectos').insert(fila).select('id')); cerrarModal(); location.hash = 'proyecto/' + r[0].id; if(id) ruta(); } catch(e){ alert(e.message); }
}
async function borrarProyecto(id){ if(!confirm(T('¿Borrar el proyecto con sus indicadores? Las actuaciones se quedan, sin proyecto.', 'Esborrar el projecte amb els seus indicadors? Les actuacions es queden, sense projecte.'))) return; const { error } = await NX.sb.from('nx_proyectos').delete().eq('id', id); if(error){ alert(error.message); return; } cerrarModal(); location.hash = 'proyectos'; }
async function vProyecto(id){
  const [p, inds, parts, acts] = await Promise.all([
    q(NX.sb.from('nx_proyectos').select('*').eq('id', id).maybeSingle()),
    q(NX.sb.from('nx_proyecto_indicadores').select('*').eq('proyecto_id', id).order('id')),
    q(NX.sb.from('nx_proyecto_participantes').select('persona_id,desde').eq('proyecto_id', id)),
    q(NX.sb.from('nx_actuaciones').select('id,fecha,tipo,descripcion,persona_id,tecnico_email').eq('proyecto_id', id).order('fecha', { ascending: false }).limit(50))
  ]);
  if(!p){ $('vista').innerHTML = `<div class="err">${T('Proyecto no encontrado.', 'Projecte no trobat.')}</div>`; return; }
  const ids = [...new Set(parts.map(x => x.persona_id).concat(acts.map(a => a.persona_id)))];
  const pers = ids.length ? await q(NX.sb.from('nx_personas').select('id,nombre,apellidos').in('id', ids.slice(0, 300))) : [];
  const nomP = pid => { const x = pers.find(y => y.id === pid); return x ? x.nombre + ' ' + (x.apellidos || '') : T('(sin acceso)', '(sense accés)'); };
  if(!NX.cache.equipo) NX.cache.equipo = await q(NX.sb.from('nx_equipo').select('email,nombre,rol,area,telefono,activo,uid,creado_en').order('nombre'));
  const resp = (NX.cache.equipo.find(x => x.email.toLowerCase() === String(p.responsable_email || '')) || {}).nombre;
  const pr = progreso(inds);
  $('vista').innerHTML = `
    <div class="titulo"><div><a href="#proyectos" class="sub">← ${T('Proyectos', 'Projectes')}</a><h2 style="margin-top:4px;">${BANDERA[p.pais] || '🌐'} ${esc(p.nombre)} ${estP(p.estado)}</h2>
      <span class="sub">${esc([p.lugar, p.pais].filter(Boolean).join(' · '))}${p.fecha_inicio ? ' · ' + fFecha(p.fecha_inicio) : ''}${p.fecha_fin ? ' → ' + fFecha(p.fecha_fin) : ''}${resp ? ' · ' + T('Responsable', 'Responsable') + ': ' + esc(resp) : ''}</span></div>
      ${esGestion() ? `<button class="btn" onclick="proyectoForm('${p.id}')">✏️ ${T('Editar', 'Editar')}</button>` : ''}</div>
    ${p.descripcion || p.socios || p.presupuesto ? `<div class="card">${p.descripcion ? `<div style="white-space:pre-wrap;margin-bottom:8px;">${esc(p.descripcion)}</div>` : ''}<div class="fila">${p.socios ? `<span class="chip">🤝 ${esc(p.socios)}</span>` : ''}${p.presupuesto ? `<span class="chip g">💶 ${fEur(p.presupuesto)}</span>` : ''}${p.financiador ? `<span class="chip o">${esc(p.financiador)}</span>` : ''}</div></div>` : ''}
    <div class="grid2" style="align-items:start;">
      <div class="card"><h3>🎯 ${T('Indicadores', 'Indicadors')}${pr != null ? ` · ${pr}%` : ''}</h3>
        ${inds.map(i => { const pc = Number(i.meta) > 0 ? Math.min(100, Math.round(Number(i.valor || 0) / Number(i.meta) * 100)) : null; return `<div style="padding:8px 0;border-bottom:1px dashed var(--line);">
          <div class="fila" style="justify-content:space-between;"><b>${esc(i.nombre)}</b><span>${Number(i.valor || 0).toLocaleString()}${i.meta ? ' / ' + Number(i.meta).toLocaleString() : ''} ${esc(i.unidad || '')}</span></div>
          ${pc != null ? `<div class="barra" style="margin:5px 0;"><i style="width:${pc}%"></i></div>` : ''}
          ${puedeEditar() ? `<div class="fila"><input type="number" id="ind-${i.id}" value="${Number(i.valor || 0)}" style="width:110px;"><button class="btn peq" onclick="guardarIndicador(${i.id})">💾</button>${esGestion() ? `<button class="link sub" onclick="borrarIndicador(${i.id})">${T('quitar', 'treure')}</button>` : ''}<span class="sub">${T('actualizado', 'actualitzat')} ${fFecha(i.actualizado_en)}</span></div>` : ''}</div>`; }).join('') || `<p class="sub">${T('Sin indicadores. Añade lo que queréis medir: personas formadas, talleres, equipos entregados…', 'Sense indicadors. Afegeix el que voleu mesurar: persones formades, tallers, equips lliurats…')}</p>`}
        ${puedeEditar() ? `<div class="grid3" style="margin-top:10px;"><input id="ni-n" placeholder="${T('Indicador', 'Indicador')}"><input id="ni-m" type="number" placeholder="${T('Meta', 'Meta')}"><input id="ni-u" placeholder="${T('Unidad (personas, talleres…)', 'Unitat (persones, tallers…)')}"></div><button class="btn peq" style="margin-top:8px;" onclick="nuevoIndicador('${p.id}')">➕ ${T('Añadir indicador', 'Afegir indicador')}</button>` : ''}</div>
      <div>
        <div class="card"><h3>👥 ${T('Participantes', 'Participants')} (${parts.length})</h3>
          ${parts.map(x => `<div style="padding:4px 0;"><a href="#persona/${x.persona_id}">${esc(nomP(x.persona_id))}</a> <span class="sub">· ${T('desde', 'des de')} ${fFecha(x.desde)}</span></div>`).join('') || `<p class="sub">${T('Se añaden desde la ficha de cada persona, o solas al registrar una actuación con este proyecto.', 'S\'afegeixen des de la fitxa de cada persona, o soles en registrar una actuació amb aquest projecte.')}</p>`}</div>
        <div class="card"><h3>📝 ${T('Últimas actuaciones', 'Últimes actuacions')} (${acts.length})</h3>
          ${acts.slice(0, 15).map(a => `<div style="padding:5px 0;border-bottom:1px dashed var(--line);"><span class="sub">${fFecha(a.fecha)} · ${tipoTxt(a.tipo)} · </span><a href="#persona/${a.persona_id}">${esc(nomP(a.persona_id))}</a>${a.descripcion ? `<div class="sub">${esc(a.descripcion.slice(0, 140))}</div>` : ''}</div>`).join('') || `<p class="sub">${T('Ninguna todavía.', 'Cap encara.')}</p>`}</div>
      </div></div>`;
}
async function nuevoIndicador(pid){ const n = v('ni-n'); if(!n) return; const { error } = await NX.sb.from('nx_proyecto_indicadores').insert({ proyecto_id: pid, nombre: n, meta: v('ni-m') ? Number(v('ni-m')) : null, unidad: v('ni-u') || null }); if(error) alert(error.message); ruta(); }
async function guardarIndicador(id){ const { error } = await NX.sb.from('nx_proyecto_indicadores').update({ valor: Number(v('ind-' + id)) || 0, actualizado_en: new Date().toISOString() }).eq('id', id); if(error) alert(error.message); else { toast('💾 ' + T('Indicador actualizado', 'Indicador actualitzat')); ruta(); } }
async function borrarIndicador(id){ if(!confirm(T('¿Quitar este indicador?', 'Treure aquest indicador?'))) return; await NX.sb.from('nx_proyecto_indicadores').delete().eq('id', id); ruta(); }

// ---------- Subvenciones y donaciones (presidencia y coordinación) ----------
NX.subv = { filtro: 'pend', sel: null };
const ESTADOS_S = { seguimiento: ['En seguimiento', 'En seguiment'], abierta: ['Abierta', 'Oberta'], presentada: ['Pedida', 'Demanada'], concedida: ['Concedida', 'Concedida'], denegada: ['Denegada', 'Denegada'], cerrada: ['Cerrada', 'Tancada'] };
const DOCS_BASE = [T('Estatutos', 'Estatuts'), 'NIF', T('Inscripción en el registro de entidades', 'Inscripció al registre d\'entitats'), T('Certificado de estar al corriente con Hacienda', 'Certificat d\'estar al corrent amb Hisenda'), T('Certificado de la Seguridad Social', 'Certificat de la Seguretat Social'), T('Memoria del proyecto', 'Memòria del projecte'), T('Presupuesto', 'Pressupost'), T('Certificado de la cuenta bancaria', 'Certificat del compte bancari')];
const sFin = s => { if(!s.fecha_limite) return null; const h = /^\d{2}:\d{2}/.test(s.hora_limite || '') ? s.hora_limite.slice(0, 5) : '23:59'; return new Date(s.fecha_limite + 'T' + h + ':00').getTime(); };
const sDias = s => s.fecha_limite ? Math.round((new Date(s.fecha_limite + 'T00:00:00') - new Date(hoyISO() + 'T00:00:00')) / 864e5) : null;
function sQueda(fin){ const ms = fin - Date.now(); if(ms <= 0) return T('plazo cerrado', 'termini tancat'); const m = Math.floor(ms / 6e4), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return d >= 2 ? T(`quedan ${d} días`, `queden ${d} dies`) : d === 1 ? T(`queda 1 día y ${h} h`, `queda 1 dia i ${h} h`) : T(`quedan ${h} h ${m % 60} min`, `queden ${h} h ${m % 60} min`); }
const pedida = s => ['presentada', 'concedida'].includes(s.estado);
async function vSubvenciones(){
  const [subs, proys] = await Promise.all([q(NX.sb.from('nx_subvenciones').select('*').order('fecha_limite', { ascending: true, nullsFirst: false })), q(NX.sb.from('nx_proyectos').select('id,nombre').order('nombre'))]);
  NX.cache.subs = subs; NX.cache.proysS = proys; pintarSubvenciones();
}
function pintarSubvenciones(){
  const subs = NX.cache.subs || [], F = NX.subv.filtro;
  const pend = subs.filter(s => ['seguimiento', 'abierta'].includes(s.estado)), ped = subs.filter(pedida);
  const lista = (F === 'pedidas' ? ped : F === 'todas' ? subs : pend).slice().sort((a, b) => (pedida(a) - pedida(b)) || ((sDias(a) ?? 9e9) - (sDias(b) ?? 9e9)));
  const urg = pend.filter(s => s.tipo === 'convocatoria' && sDias(s) !== null && sDias(s) >= 0 && sDias(s) <= 7);
  const enJuego = pend.concat(subs.filter(s => s.estado === 'presentada')).filter(s => s.tipo === 'convocatoria').reduce((t, s) => t + (Number(s.importe_solicitado) || num(s.importe)), 0);
  const conseguido = subs.filter(s => s.estado === 'concedida').reduce((t, s) => t + (Number(s.importe_concedido) || 0), 0);
  const prio = s => { if(s.tipo === 'donacion') return `<span class="chip g">${T('Todo el año', 'Tot l\'any')}</span>`; const d = sDias(s); if(d === null) return `<span class="chip gr">${T('Sin fecha', 'Sense data')}</span>`; if(d < 0) return `<span class="chip gr">${T('Vencida', 'Vençuda')}</span>`; return d <= 15 ? `<span class="chip r">${T('Prioridad 1', 'Prioritat 1')}</span>` : d <= 45 ? `<span class="chip o">${T('Prioridad 2', 'Prioritat 2')}</span>` : `<span class="chip">${T('Prioridad 3', 'Prioritat 3')}</span>`; };
  const resto = s => { if(s.estado === 'concedida') return `<b style="color:#2e6b14;">🎉 ${T('Concedida', 'Concedida')}</b>`; if(s.estado === 'presentada') return `<span class="sub">${T('Pedida', 'Demanada')} ${fFecha(s.presentada_en)}</span>`; const d = sDias(s); if(d === null) return '—'; if(d < 0) return T('Plazo terminado', 'Termini acabat'); return d <= 2 ? `<b data-fin="${sFin(s)}">${sQueda(sFin(s))}</b>` : `<b>${d} ${T('días', 'dies')}</b>`; };
  const tab = (k, t, n) => `<button class="tab ${F === k ? 'on' : ''}" onclick="NX.subv.filtro='${k}';pintarSubvenciones()">${t} (${n})</button>`;
  $('vista').innerHTML = `<div class="titulo"><h2>💶 ${T('Subvenciones y donaciones', 'Subvencions i donacions')}</h2><div class="fila"><button class="btn pri" onclick="subvForm()">➕ ${T('Convocatoria', 'Convocatòria')}</button><button class="btn" onclick="subvForm(null,'donacion')">🎁 ${T('Donación', 'Donació')}</button></div></div>
    <div class="cifras"><div class="cifra"><b>${pend.length}</b><span>${T('en marcha', 'en marxa')}</span></div><div class="cifra"><b>${ped.length} / ${pend.length + ped.length}</b><span>${T('pedidas', 'demanades')}</span></div><div class="cifra"><b style="color:#2e6b14;">${fEur(enJuego)}</b><span>${T('en juego', 'en joc')}</span></div><div class="cifra"><b>${fEur(conseguido)}</b><span>${T('conseguido', 'aconseguit')}</span></div></div>
    ${urg.length ? `<div class="urg">⏱️ <b>${T('Contador en tiempo real', 'Comptador en temps real')}:</b> ${urg.map(s => `<button class="link" style="color:inherit;text-decoration:underline;" onclick="subvVer('${s.id}')"><b>${esc(s.titulo)}</b></button> ${T('cierra', 'tanca')} ${fFecha(s.fecha_limite)}${s.hora_limite ? ' ' + esc(s.hora_limite.slice(0, 5)) : ''} · <b data-fin="${sFin(s)}">${sQueda(sFin(s))}</b>`).join(' · ')}</div>` : ''}
    <div class="card"><div class="tabs">${tab('pend', '⏳ ' + T('Pendientes', 'Pendents'), pend.length)}${tab('pedidas', '✅ ' + T('Pedidas', 'Demanades'), ped.length)}${tab('todas', '📋 ' + T('Todas', 'Totes'), subs.length)}</div>
      <div class="tw"><table><thead><tr><th>${T('Prioridad', 'Prioritat')}</th><th>${T('Convocatoria', 'Convocatòria')}</th><th>${T('Importe / qué pedimos', 'Import / què demanem')}</th><th>${T('Fecha límite', 'Data límit')}</th><th>${T('Tiempo', 'Temps')}</th><th>${T('¿Pedida?', 'Demanada?')}</th></tr></thead>
      <tbody>${lista.map(s => `<tr class="clic" onclick="subvVer('${s.id}')"><td>${prio(s)}</td><td><b>${s.tipo === 'donacion' ? '🎁 ' : ''}${esc(s.titulo)}</b><br><span class="sub">${esc(s.organismo || '')}${s.entidad && s.entidad !== 'Nexus' ? ' · ' + esc(s.entidad) : ''}</span></td><td>${esc(s.importe || '—')}</td><td>${s.fecha_limite ? `<b>${fFecha(s.fecha_limite)}</b>${s.hora_limite ? `<br><span class="sub">${esc(s.hora_limite.slice(0, 5))} h</span>` : ''}` : '—'}</td><td>${resto(s)}</td>
        <td>${s.estado === 'concedida' ? '🎉' : `<button class="ped ${pedida(s) ? 'si' : ''}" onclick="event.stopPropagation();subvPedida('${s.id}')">${pedida(s) ? '✅ ' + T('Pedida', 'Demanada') : '⏳ ' + T('No pedida', 'No demanada')}</button>`}</td></tr>`).join('') || `<tr><td colspan="6" class="sub">${T('No hay nada en esta lista.', 'No hi ha res en aquesta llista.')}</td></tr>`}</tbody></table></div></div>
    <div id="s-det"></div>`;
  clearInterval(NX.reloj); NX.reloj = setInterval(() => { const l = document.querySelectorAll('[data-fin]'); if(!l.length){ clearInterval(NX.reloj); return; } l.forEach(e => e.textContent = sQueda(Number(e.dataset.fin))); }, 30000);
  if(NX.subv.sel) subvVer(NX.subv.sel, true);
}
function subvVer(id, sinScroll){
  const s = (NX.cache.subs || []).find(x => x.id === id), box = $('s-det'); if(!s || !box) return; NX.subv.sel = id;
  const docs = Array.isArray(s.documentos) ? s.documentos : [], hechos = docs.filter(d => d.ok).length;
  const proy = (NX.cache.proysS || []).find(p => p.id === s.proyecto_id);
  const carta = s.tipo === 'donacion' ? T(`Buenos días:\n\nOs escribimos desde Nexus Espanya-Àfrica, iniciatives socials, asociación sin ánimo de lucro que impulsa proyectos sociales y de cooperación entre España y África.\n\nOs queríamos pedir si podríais colaborar con nosotros con: ${s.importe || '[qué pedimos]'}.\n\nLo destinaríamos a ${proy ? proy.nombre : '[proyecto]'}. Os podemos enviar más información y justificar el uso.\n\nMuchas gracias.\n\n${NX.yo.nombre}\nNexus Espanya-Àfrica`, `Bon dia,\n\nUs escrivim des de Nexus Espanya-Àfrica, iniciatives socials, associació sense ànim de lucre que impulsa projectes socials i de cooperació entre Espanya i Àfrica.\n\nUs volíem demanar si podríeu col·laborar amb nosaltres amb: ${s.importe || '[què demanem]'}.\n\nHo destinaríem a ${proy ? proy.nombre : '[projecte]'}. Us podem enviar més informació i justificar-ne l'ús.\n\nMoltes gràcies.\n\n${NX.yo.nombre}\nNexus Espanya-Àfrica`) : '';
  box.innerHTML = `<div class="card" id="s-card"><div class="titulo"><div><h3 style="margin:0;">${s.tipo === 'donacion' ? '🎁 ' : ''}${esc(s.titulo)}</h3><span class="sub">${esc(s.organismo || '')}${s.categoria ? ' · ' + esc(s.categoria) : ''} · ${T(ESTADOS_S[s.estado][0], ESTADOS_S[s.estado][1])}${proy ? ' · 🌍 ' + esc(proy.nombre) : ''}</span></div>
      <div class="fila">${s.url ? `<a class="btn peq" href="${esc(s.url)}" target="_blank" rel="noopener">🌐 ${T('Web oficial', 'Web oficial')}</a>` : ''}<button class="btn peq" onclick="subvForm('${s.id}')">✏️ ${T('Editar', 'Editar')}</button></div></div>
    <div class="grid3"><div><span class="sub">${T('Importe / qué pedimos', 'Import / què demanem')}</span><br><b>${esc(s.importe || '—')}</b></div><div><span class="sub">${T('Fecha límite', 'Data límit')}</span><br><b>${s.fecha_limite ? fFecha(s.fecha_limite) + (s.hora_limite ? ' ' + esc(s.hora_limite.slice(0, 5)) : '') : '—'}</b></div><div><span class="sub">${T('Contacto', 'Contacte')}</span><br><b>${esc(s.contacto_email || '—')}</b></div></div>
    ${s.notas ? `<p style="white-space:pre-wrap;">${esc(s.notas)}</p>` : ''}
    ${s.pasos ? `<h4>🪜 ${T('Pasos', 'Passos')}</h4><ol>${s.pasos.split('\n').filter(x => x.trim()).map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : ''}
    <h4>📎 ${T('Documentos', 'Documents')} (${hechos}/${docs.length})</h4>
    ${docs.map((d, i) => `<label class="doc ${d.ok ? 'ok' : ''}" style="font-weight:400;font-size:14px;color:var(--ink);"><input type="checkbox" ${d.ok ? 'checked' : ''} onchange="subvDoc('${s.id}', ${i}, this.checked)"><span style="flex:1;">${esc(d.t)}</span><button class="link sub" onclick="event.preventDefault();subvDocQuitar('${s.id}', ${i})">✕</button></label>`).join('')}
    <div class="fila" style="margin-top:6px;"><input id="sd-n" placeholder="${T('Añadir documento…', 'Afegir document…')}" style="flex:1;" onkeydown="if(event.key==='Enter')subvDocAnadir('${s.id}')"><button class="btn peq" onclick="subvDocAnadir('${s.id}')">➕</button>${docs.length < 3 ? `<button class="link" onclick="subvDocBase('${s.id}')">📋 ${T('Lista básica', 'Llista bàsica')}</button>` : ''}</div>
    ${carta ? `<h4>✉️ ${T('Carta de petición', 'Carta de petició')}</h4><textarea id="s-carta" rows="9">${esc(carta)}</textarea><div class="fila" style="margin-top:6px;">${s.contacto_email ? `<a class="btn peq pri" href="mailto:${esc(s.contacto_email)}?subject=${encodeURIComponent(T('Petición de colaboración · Nexus', 'Petició de col·laboració · Nexus'))}&body=${encodeURIComponent(carta)}">📧 ${T('Abrir en el correo', 'Obrir al correu')}</a>` : ''}<button class="btn peq" onclick="navigator.clipboard.writeText($('s-carta').value).then(()=>toast('📋 OK'))">📋 ${T('Copiar', 'Copiar')}</button></div>` : ''}
    <div class="fila" style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line);">
      ${s.estado === 'presentada' ? `<button class="btn ok" onclick="subvResolver('${s.id}','concedida')">🎉 ${T('Concedida', 'Concedida')}</button><button class="btn" onclick="subvResolver('${s.id}','denegada')">${T('Denegada', 'Denegada')}</button>` : ''}
      ${['seguimiento', 'abierta'].includes(s.estado) ? `<button class="btn pri" onclick="subvPedida('${s.id}')">✅ ${T('Marcar como pedida', 'Marcar com a demanada')}</button>` : ''}
      ${s.importe_solicitado ? `<span class="sub">${T('Pedido', 'Demanat')}: <b>${fEur(s.importe_solicitado)}</b></span>` : ''}${s.importe_concedido ? `<span class="sub">${T('Concedido', 'Concedit')}: <b>${fEur(s.importe_concedido)}</b></span>` : ''}</div></div>`;
  if(!sinScroll) $('s-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function subvGuardar(id, cambios){
  const { data, error } = await NX.sb.from('nx_subvenciones').update(cambios).eq('id', id).select();
  if(error){ alert(error.message); return false; }
  const i = NX.cache.subs.findIndex(x => x.id === id); if(i >= 0 && data && data[0]) NX.cache.subs[i] = data[0];
  pintarSubvenciones(); return true;
}
async function subvPedida(id){
  const s = NX.cache.subs.find(x => x.id === id); if(!s || s.estado === 'concedida') return;
  if(s.estado === 'presentada'){ if(confirm(T('¿Volver a ponerla como no pedida?', 'Tornar-la a posar com a no demanada?'))) await subvGuardar(id, { estado: 'abierta', presentada_en: null }); return; }
  const imp = prompt(T('¿Cuánto se ha pedido? (euros, opcional)', 'Quant s\'ha demanat? (euros, opcional)'), s.importe_solicitado || (num(s.importe) || '')); if(imp === null) return;
  await subvGuardar(id, { estado: 'presentada', presentada_en: hoyISO(), importe_solicitado: num(imp) || null });
}
async function subvResolver(id, estado){
  const c = { estado };
  if(estado === 'concedida'){ const imp = prompt(T('¿Cuánto se ha concedido? (euros)', 'Quant s\'ha concedit? (euros)'), ''); if(imp === null) return; c.importe_concedido = num(imp) || null; }
  await subvGuardar(id, c);
}
const subvDocs = id => (NX.cache.subs.find(x => x.id === id).documentos || []).map(d => Object.assign({}, d));
async function subvDoc(id, i, ok){ const d = subvDocs(id); d[i].ok = ok; await subvGuardar(id, { documentos: d }); }
async function subvDocQuitar(id, i){ const d = subvDocs(id); d.splice(i, 1); await subvGuardar(id, { documentos: d }); }
async function subvDocAnadir(id){ const t = v('sd-n'); if(!t) return; const d = subvDocs(id); d.push({ t, ok: false }); await subvGuardar(id, { documentos: d }); }
async function subvDocBase(id){ const d = subvDocs(id); DOCS_BASE.forEach(t => { if(!d.some(x => x.t === t)) d.push({ t, ok: false }); }); await subvGuardar(id, { documentos: d }); }
function subvForm(id, tipo){
  const s = id ? NX.cache.subs.find(x => x.id === id) : { tipo: tipo || 'convocatoria', estado: tipo === 'donacion' ? 'abierta' : 'abierta', entidad: 'Nexus' };
  const don = s.tipo === 'donacion';
  const inp = (k, l, t, ph) => `<div><label>${l}</label><input id="sf-${k}" type="${t || 'text'}" value="${esc(s[k] ?? '')}" placeholder="${esc(ph || '')}"></div>`;
  modal((id ? '✏️ ' : '➕ ') + (don ? T('Donación en especie', 'Donació en espècie') : T('Convocatoria', 'Convocatòria')), `
    ${inp('titulo', don ? T('Entidad o empresa donante', 'Entitat o empresa donant') : T('Nombre de la convocatoria', 'Nom de la convocatòria'))}
    <div class="grid2">${inp('organismo', don ? T('Quién es', 'Qui és') : T('Organismo', 'Organisme'))}${inp('categoria', T('Categoría', 'Categoria'), 'text', T('Generalitat, Estado, Europa, Fundación…', 'Generalitat, Estat, Europa, Fundació…'))}</div>
    ${inp('importe', don ? T('Qué pedimos', 'Què demanem') : T('Importe', 'Import'), 'text', don ? T('Ej.: 10 ordenadores, 15 sillas', 'Ex.: 10 ordinadors, 15 cadires') : '')}
    ${don ? '' : `<div class="grid2">${inp('fecha_limite', T('Fecha límite', 'Data límit'), 'date')}${inp('hora_limite', T('Hora límite (si la dice)', 'Hora límit (si la diu)'), 'time')}</div>`}
    <div class="grid2">${inp('url', T('Web oficial', 'Web oficial'), 'url', 'https://…')}${inp('contacto_email', T('Correo de contacto', 'Correu de contacte'), 'email')}</div>
    <div class="grid2"><div><label>${T('Proyecto al que va', 'Projecte al qual va')}</label><select id="sf-proyecto_id"><option value="">—</option>${(NX.cache.proysS || []).map(p => `<option value="${p.id}" ${s.proyecto_id === p.id ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select></div>
      <div><label>${T('Estado', 'Estat')}</label><select id="sf-estado">${Object.keys(ESTADOS_S).map(k => `<option value="${k}" ${s.estado === k ? 'selected' : ''}>${T(ESTADOS_S[k][0], ESTADOS_S[k][1])}</option>`).join('')}</select></div></div>
    ${inp('entidad', T('Entidad que pide', 'Entitat que demana'), 'text', 'Nexus')}
    <label>${T('Pasos para presentarla (uno por línea)', 'Passos per presentar-la (un per línia)')}</label><textarea id="sf-pasos" rows="4">${esc(s.pasos || '')}</textarea>
    <label>${T('Notas', 'Notes')}</label><textarea id="sf-notas" rows="2">${esc(s.notas || '')}</textarea>`,
    `${id ? `<button class="btn peligro" onclick="subvBorrar('${id}')">🗑 ${T('Borrar', 'Esborrar')}</button>` : ''}<button class="btn pri" onclick="subvGuardarForm(${id ? `'${id}'` : 'null'}, '${s.tipo}')">💾 ${T('Guardar', 'Desar')}</button>`);
}
async function subvGuardarForm(id, tipo){
  const f = { tipo }; ['titulo', 'organismo', 'categoria', 'importe', 'fecha_limite', 'hora_limite', 'url', 'contacto_email', 'proyecto_id', 'estado', 'entidad', 'pasos', 'notas'].forEach(k => { if($('sf-' + k)) f[k] = v('sf-' + k) || null; });
  if(!f.titulo){ alert(T('Falta el nombre.', 'Falta el nom.')); return; }
  if(f.url && !/^https:\/\//i.test(f.url)){ alert(T('La web tiene que empezar por https://', 'La web ha de començar per https://')); return; }
  try {
    if(id){ const ok = await subvGuardar(id, f); if(ok) cerrarModal(); }
    else { const r = await q(NX.sb.from('nx_subvenciones').insert(f).select()); NX.cache.subs.push(r[0]); NX.subv.sel = r[0].id; cerrarModal(); pintarSubvenciones(); }
  } catch(e){ alert(e.message); }
}
async function subvBorrar(id){ if(!confirm(T('¿Borrarla?', 'Esborrar-la?'))) return; const { error } = await NX.sb.from('nx_subvenciones').delete().eq('id', id); if(error){ alert(error.message); return; } NX.cache.subs = NX.cache.subs.filter(x => x.id !== id); NX.subv.sel = null; cerrarModal(); pintarSubvenciones(); }

nxArrancar();
