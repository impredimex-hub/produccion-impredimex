// Arnés de pruebas en navegador: sirve la app desde un origen falso, cambia
// Firebase por pruebas/firebase-falso.js y responde por el worker.
//   NODE_PATH=$(npm root -g) node pruebas/app.test.js
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const RAIZ = path.join(__dirname, '..');
const ORIGEN = 'https://prueba.impredimex.local/produccion-impredimex/';
const reglas = require('../herramientas/reglas.js');
const { SEMILLA } = (() => {   // la semilla sale del propio index.html
  const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  const js = /<script id="js-semilla">([\s\S]*?)<\/script>/.exec(html)[1];
  const m = {exports: {}}; new Function('module', js)(m); return m.exports;
})();
let XLSX_JS = null;
try{ XLSX_JS = fs.readFileSync(process.env.XLSX_BUNDLE || require.resolve('xlsx-js-style/dist/xlsx.bundle.js'), 'utf8'); }
catch(e){ try{ XLSX_JS = fs.readFileSync('/home/claude/herr/node_modules/xlsx-js-style/dist/xlsx.bundle.js', 'utf8'); }catch(_){} }
// Chart.js para el tablero (SPEC-014): npm i chart.js@4.4.7
let CHART_JS = null;
try{ CHART_JS = fs.readFileSync(require.resolve('chart.js/dist/chart.umd.js'), 'utf8'); }
catch(e){ try{ CHART_JS = fs.readFileSync('/home/claude/herr/node_modules/chart.js/dist/chart.umd.js', 'utf8'); }catch(_){} }

const PADRON = {
  '2058': {nombreCompleto: 'MORENO GARCIA VICTOR', estatus: 'ACTIVO', puesto: 'GERENTE DE OPERACIONES', apps: ['produccion'], roles: {produccion: 'ADMIN'}},
  '1237': {nombreCompleto: 'CABRERA MARTINEZ RICARDO', estatus: 'ACTIVO', puesto: 'SUPERVISOR DE PRODUCCIÓN', apps: ['produccion'], roles: {produccion: 'SUPERVISOR'}},
  '2432': {nombreCompleto: 'LOPEZ RUIZ SAMUEL', estatus: 'ACTIVO', puesto: 'SUPERVISOR DE PRODUCCIÓN', apps: ['produccion'], roles: {produccion: 'SUPERVISOR'}},
  '900':  {nombreCompleto: 'DIRECCION GENERAL', estatus: 'ACTIVO', puesto: 'DIRECTOR', apps: ['produccion']},
  // SPEC-002 (v1.13.0): supervisores con departamento. Los de arriba no lo traen: ven todo.
  '3101': {nombreCompleto: 'RAMIREZ SOTO JULIA', estatus: 'ACTIVO', puesto: 'SUPERVISOR DE ACONDICIONADO', departamento: 'ACONDICIONADO', apps: ['produccion'], roles: {produccion: 'SUPERVISOR'}},
  '3102': {nombreCompleto: 'HERRERA DIAZ OMAR', estatus: 'ACTIVO', puesto: 'SUPERVISOR DE PRODUCCIÓN', departamento: 'Operaciones ', apps: ['produccion'], roles: {produccion: 'SUPERVISOR'}},
  '3103': {nombreCompleto: 'GOMEZ LARA ANA', estatus: 'ACTIVO', puesto: 'ANALISTA', departamento: 'ACONDICIONADO', apps: ['produccion'], roles: {produccion: 'CONSULTA'}},
  '1502': {nombreCompleto: 'ERICK ROMAN SANTIAGO TICANTE', estatus: 'ACTIVO', puesto: 'LAMINADOR', apps: []},
  '489':  {nombreCompleto: 'ADRIAN GUADALUPE SOSA BAUTISTA', estatus: 'ACTIVO', puesto: 'PRENSISTA', apps: []},
  '777':  {nombreCompleto: 'SIN ACCESO', estatus: 'ACTIVO', apps: ['manto']},
  '555':  {nombreCompleto: 'DADO DE BAJA', estatus: 'BAJA', apps: ['produccion']}
};
const CLAVES = Object.fromEntries(Object.keys(PADRON).map(n => [n, 'clave' + n]));

function baseConCatalogos(extra){
  const prod = {catalogos: JSON.parse(JSON.stringify({areas: SEMILLA.areas, maquinas: SEMILLA.maquinas, conceptos: SEMILLA.conceptos,
    causas: SEMILLA.causas, noTrabajado: SEMILLA.noTrabajado, familias: SEMILLA.familias, alias: SEMILLA.alias, reglas: SEMILLA.reglas, materiales: SEMILLA.materiales}))};
  return {prod: Object.assign(prod, extra || {})};
}

// Catálogo de máquinas de Mantenimiento (manto_db/maquinas es un arreglo),
// con la forma real: claves vacías para infraestructura, una inactiva y una
// familia que Producción todavía no tiene.
const mq = (clave, nombre, familia, descripcion, activo) => ({id: 'mq' + clave, clave, nombre, familia, descripcion, naves: ['A1'], activo: activo !== false});
const MANTO = {manto_db: {maquinas: [
  mq('FL1', 'FL1', 'Flexografía', 'Flexográfica 1'), mq('FL2', 'FL2', 'Flexografía', 'Flexográfica 2'),
  mq('FL3', 'FL3', 'Flexografía', 'Flexográfica 3'), mq('FL4', 'FL4', 'Flexografía', 'Flexográfica 4'),
  mq('RT5', 'RT5', 'Rotograbado', 'Rotograbado 5'), mq('RT6', 'RT6', 'Rotograbado', 'Rotograbado 6'), mq('RT7', 'RT7', 'Rotograbado', 'Rotograbado 7'),
  mq('OME1', 'Omega', 'Digital', 'Suajadora'), mq('LAM1', 'LAM1', 'Laminado', 'Laminadora'), mq('DEP1', 'Depuradora', 'Depuración', 'Depuradora de impresión'),
  mq('', 'Compresor', 'Infraestructura', ''), mq('REF1', 'REF1', 'Refilado', 'Refiladora 1'), mq('REV5', 'REV5', 'Revisión', 'Revisadora 5', false),
  mq('SER1', 'SER1', 'Serigrafía', 'Serigrafía 1')
], ots: {'OT-1': {maquina: 'FL1'}}, personal: {'1237': {nombre: 'x'}}}};
// Lo que las reglas de Mantenimiento le dejan a Producción (copiado de su
// database.rules.json): solo leer manto_db/maquinas, con credencial vigente.
const REGLAS_MANTO = {rules: {manto_db: {maquinas: {'.read':
  "(auth != null && auth.token.app === 'procesos' && auth.token.emitida > now / 1000 - 604800) || (auth != null && auth.token.app === 'produccion' && auth.token.emitida > now / 1000 - 604800)"}}}};
// Galería de etiquetas de Control de Procesos (cal/etiquetas/<Etiq>)
const CALIDAD = {cal: {etiquetas: {
  '30120': {Etiq: '30120', Nombre_etiq: 'ETQ PEPINO 1 L', Cliente: 'ALEN DEL NORTE', Tipo: 'M', Med_des: 21.9, Med_eje: 10.5, Repeticiones: 4, Estatus: 'ACTIVA'},
  '29745': {Etiq: '29745', Nombre_etiq: 'SQUIRT 1.5 L', Cliente: 'REFRESQUERA', Tipo: 'e ', Estatus: 'ACTIVA'},
  '00812': {Etiq: '00812', Nombre_etiq: 'ETIQUETA CORTA', Cliente: 'X', Tipo: 'A', Med_des: '', Estatus: 'ACTIVA'},
  '30210': {Etiq: '30210', Nombre_etiq: 'CABALLITOS CERV DE RAIZ 1.5L', Cliente: 'CABALLITOS', Tipo: 'Envolvente', Estatus: 'ACTIVA'},
  '30211': {Etiq: '30211', Nombre_etiq: 'SIN TIPO EN GALERIA', Cliente: 'Y', Tipo: 0, Estatus: 'ACTIVA'}
}}};
const REGLAS_CALIDAD = {rules: {cal: {'.read': 'auth != null'}}};

async function abrir(navegador, nomina, opciones){
  opciones = opciones || {};
  const ctx = await navegador.newContext({viewport: opciones.viewport || {width: 1366, height: 900}, serviceWorkers: 'block', deviceScaleFactor: opciones.escala || 1,
    locale: 'es-MX', timezoneId: 'America/Mexico_City', acceptDownloads: true});
  const p = await ctx.newPage();
  p.errores = [];
  p.on('pageerror', e => p.errores.push(e.message));
  p.on('console', m => { if(m.type() === 'error' && !/permission_denied|PERMISSION_DENIED|Failed to load resource|^Login:|^Sesión:/.test(m.text())) p.errores.push(m.text()); });
  const falso = fs.readFileSync(path.join(__dirname, 'simulador-reglas.js'), 'utf8') + '\n' + fs.readFileSync(path.join(__dirname, 'firebase-falso.js'), 'utf8');
  await ctx.route('https://www.gstatic.com/**', r => r.fulfill({contentType: 'application/javascript',
    body: r.request().url().includes('firebase-app-compat') ? falso : ''}));
  await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({contentType: 'text/css', body: ''}));
  await ctx.route('https://cdn.jsdelivr.net/**', r => {
    if(/chart\.js/.test(r.request().url())) return CHART_JS && !opciones.sinGraficas ? r.fulfill({contentType: 'application/javascript', body: CHART_JS}) : r.abort();
    return XLSX_JS ? r.fulfill({contentType: 'application/javascript', body: XLSX_JS}) : r.abort();
  });
  await ctx.route('https://mantoapp-push.victormorenogarcia05.workers.dev/**', async r => {
    if(r.request().method() === 'OPTIONS') return r.fulfill({status: 204});
    const {idToken, app, base} = JSON.parse(r.request().postData() || '{}');
    if(base === 'manto' && opciones.mantoCaido) return r.fulfill({status: 503, contentType: 'application/json', body: JSON.stringify({error: 'caído'})});
    if(base != null && !(app === 'produccion' && base === 'manto')) return r.fulfill({status: 400, contentType: 'application/json', body: JSON.stringify({error: 'base'})});
    const nom = String(idToken || '').replace('suite.', '');
    const f = PADRON[nom];
    if(opciones.workerCaido) return r.fulfill({status: 503, contentType: 'application/json', body: JSON.stringify({error: 'caído'})});
    if(!f || f.estatus !== 'ACTIVO') return r.fulfill({status: 403, contentType: 'application/json', body: JSON.stringify({error: 'La cuenta está dada de baja'})});
    if(!f.apps.includes(app)) return r.fulfill({status: 403, contentType: 'application/json', body: JSON.stringify({error: 'Sin acceso a esta aplicación'})});
    const rol = ['ADMIN','SUPERVISOR','CONSULTA'].includes((f.roles || {}).produccion) ? f.roles.produccion : 'CONSULTA';
    const claims = {app, nomina: nom, rol, emitida: Math.floor(Date.now() / 1000)};
    const token = 'x.' + Buffer.from(JSON.stringify({uid: 'n' + nom, claims, proyecto: base === 'manto' ? 'manto' : 'prod'})).toString('base64') + '.x';
    r.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify({token, nomina: nom, rol})});
  });
  await ctx.route(ORIGEN + '**', r => {
    const u = new URL(r.request().url()); let f = u.pathname.replace('/produccion-impredimex/', '') || 'index.html';
    const ruta = path.join(RAIZ, f);
    if(!fs.existsSync(ruta)) return r.fulfill({status: 404, body: ''});
    const tipo = f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : f.endsWith('.json') ? 'application/json' : 'image/png';
    r.fulfill({contentType: tipo, body: fs.readFileSync(ruta)});
  });
  const datos = {padron: PADRON, claves: CLAVES, reglas: opciones.reglas || reglas, db: opciones.db || baseConCatalogos(), desfase: opciones.desfase || 0,
    manto: opciones.manto || MANTO, reglasManto: REGLAS_MANTO, calidad: opciones.calidad || CALIDAD, reglasCalidad: REGLAS_CALIDAD,
    calidadCae: !!opciones.calidadCaida};
  await ctx.addInitScript(([d, nom]) => {
    window.__FALSO = d;
    if(nom && !sessionStorage.getItem('falso:iniciado')){ localStorage.setItem('falso:suite', nom); localStorage.setItem('impredimex:sesion', '1'); sessionStorage.setItem('falso:iniciado', '1'); }
  }, [datos, opciones.sinSesion ? null : nomina]);
  if(opciones.fecha){ await ctx.addInitScript(t => { const D = Date; const desf = t - D.now();
    class F extends D { constructor(...a){ super(...(a.length ? a : [D.now() + desf])); } static now(){ return D.now() + desf; } }
    window.Date = F; }, opciones.fecha); }
  await p.goto(ORIGEN + 'index.html');
  if(!opciones.sinSesion && !opciones.noEsperar) await p.waitForSelector('#nav button', {timeout: 10000});
  return p;
}
const txt = (p, sel) => p.$eval(sel, e => e.textContent.trim()).catch(() => null);
const arbol = p => p.evaluate(() => window.__arbol());

/* ── Captura en tres pasos (SPEC-021) ── */
// SPEC-021 (v1.17.0): la lista es de un turno; se cambian el turno y la fecha tocándolos.
// Abre la máquina desde su tarjeta o desde «Otra máquina».
async function elegirTurno(p, fecha, turno){
  if(await p.$eval('#cap-turnos', e => e.classList.contains('hide')).catch(() => false)){ await p.evaluate(() => volverATurnos()); await espera(p, 300); }
  if(fecha){ await p.fill('#mt-fecha', fecha); await espera(p, 250); }
  if(turno != null){ await p.selectOption('#mt-turno', String(turno)); await espera(p, 250); }
  return p.evaluate(() => turnoMT());
}
async function abrirSelector(p, area, maq, fecha, turno){
  const s = await elegirTurno(p, fecha, turno);
  const tarjeta = await p.$(`button.mt-maq[onclick*="'${s.fecha}','${maq}',${s.turno})"]`);
  if(tarjeta) await tarjeta.click();
  else if(await p.$('#mt-otra')){
    await p.click('#mt-otra'); await espera(p, 150);
    if(await p.$(`.mo-maqs [data-k="${maq}"]`)) await p.click(`.mo-maqs [data-k="${maq}"]`);
    else { await p.evaluate(() => cerrarModal()); await p.evaluate(([f, k, t]) => abrirDeMisTurnos(f, k, t), [s.fecha, maq, s.turno]); }
  }
  // Sin tarjeta ni «Otra máquina» (fuera de plazo o turno que no empieza): como lo abriría Pendientes
  else await p.evaluate(([f, k, t]) => abrirDeMisTurnos(f, k, t), [s.fecha, maq, s.turno]);
  await espera(p, 600);
}
const pasoActual = p => p.evaluate(() => REP && REP.paso);
async function irAPaso(p, paso){ await p.click(`#cap-pasos [data-p="${paso}"]`); await espera(p, 200); }
// Paso 1: los datos de la OP
async function llenarOP(p, tid, d){
  if(await pasoActual(p) !== 'prod') await irAPaso(p, 'prod');
  const f = async (campo, v) => { const s = `[data-t="${tid}"][data-f="${campo}"]`; await p.fill(s, v); await p.press(s, 'Tab'); };
  for(const k of ['operadorNomina','inicio','fin','op','etiqueta','cantidad']) if(d[k] != null) await f(k, String(d[k]));
  await espera(p, 150);
}
// Paso 2 en una OP y pestaña, sin esperar a que el paso 1 esté completo
async function verOP(p, tid, tipo){
  await p.evaluate(([t, tipo]) => { REP.paso = 'paros'; REP.opSel = t; REP.tab = tipo || 'paros'; pintarPaso(); }, [tid, tipo || 'paros']);
  await espera(p, 80);
}
// Un concepto de paro o merma por su ventana: cantidad y detalle
async function concepto(p, tid, tipo, id, v, det){
  await verOP(p, tid, tipo);
  const reg = await p.$(`.reg[data-t="${tid}"][data-tipo="${tipo}"][data-id="${id}"]`);
  const tile = reg ? null : await p.$(`.tile[data-c="add"][data-t="${tid}"][data-tipo="${tipo}"][data-id="${id}"]`);
  if(reg) await reg.click(); else if(tile) await tile.click();
  else await p.evaluate(([t, tipo, id]) => modalConcepto(t, tipo, id), [tid, tipo, id]);
  await espera(p, 80);
  await p.fill('#mc-val', String(v));
  for(const [campo, x] of Object.entries(det || {})){
    if(await p.$(`[data-mcd="${campo}"]`)) await p.fill(`[data-mcd="${campo}"]`, x);
    else await p.click(`[data-mcf="${campo}"][data-mco="${x}"]`);
  }
  await espera(p, 50);
  await p.click('#mc-ok'); await espera(p, 120);
}
// Guarda las OP que falten hasta llegar al análisis.
// v1.23.0: contesta «Sí, no hubo merma» y, si hay tiempo sin OP, lo explica con op.huecos (una causa)
// o, en el inicio o el final del turno, con «Lo captura otro supervisor» (op.otro). Sin eso, se queda en el paso 1.
async function aAnalisis(p, op){
  op = op || {};
  for(let i = 0; i < 14 && await pasoActual(p) !== 'analisis'; i++){
    await p.click('#b-paso'); await espera(p, 350);
    if(await p.$('#m0-si')){ await p.click('#m0-si'); await espera(p, 350); }
    if(await pasoActual(p) === 'prod'){
      const hs = await p.evaluate(() => huecosPendientes(REP.data).map(x => ({k: x.k, borde: esBorde(REP.data, x)})));
      if(hs.length && !op.otro && !op.huecos) return false;
      for(const h of hs){
        const c = h.borde && op.otro ? '_otro' : (op.huecos || 'programa');
        await p.click(`[data-c="hcausa"][data-h="${h.k}"][data-causa="${c}"]`); await espera(p, 150);
      }
    }
  }
  return await pasoActual(p) === 'analisis';
}
// Un suceso del análisis (del apartado que se ve): tipo, comentario e indicadores
async function suceso(p, i, tipo, comentario, indicadores){
  while(!(await p.$('#suc-tipo-' + i))){ await p.click('[data-c="sucAdd"]'); await espera(p, 100); }
  if(tipo) await p.selectOption('#suc-tipo-' + i, tipo);
  if(comentario != null) await p.fill('#suc-com-' + i, comentario);
  for(const id of indicadores || []) await p.check(`[data-a="ind"][data-i="${i}"][data-ind="${id}"]`);
  await espera(p, 80);
}
// Llega al análisis y explica cada apartado (v1.23.0: uno por OP debajo) con un suceso que cubre
// sus indicadores; luego cierra. Con op.otro y lo que falta para otro supervisor, se le deja el turno.
async function cerrarTurnoCon(p, op){
  op = op || {};
  if(!(await aAnalisis(p, op))) return false;
  for(const id of await p.$$eval('[data-c="prodSi"]', x => x.map(e => e.dataset.t))){ await p.click(`[data-c="prodSi"][data-t="${id}"]`); await espera(p, 150); }
  const secs = await p.evaluate(() => seccionesAnalisis(REP.calc).map(s => ({k: s.k, fuera: s.fuera.map(f => f.id)})));
  for(const s of secs){
    if(await p.$(`[data-c="anSec"][data-k="${s.k}"]`)){ await p.click(`[data-c="anSec"][data-k="${s.k}"]`); await espera(p, 150); }
    if(op.causa && await p.$(`[data-c="causa"][data-causa="${op.causa}"]`)) await p.click(`[data-c="causa"][data-causa="${op.causa}"]`);
    await suceso(p, 0, op.tipo || 'falla_mp', op.comentario || 'Se registró lo que pasó en el turno con detalle suficiente', s.fuera);
  }
  await p.click('#b-paso'); await espera(p, 800);
  return true;
}
const espera = (p, ms) => p.waitForTimeout(ms);
module.exports = { abrir, espera, txt, arbol, chromium, baseConCatalogos, PADRON, SEMILLA, ORIGEN, MANTO, CALIDAD,
  abrirSelector, elegirTurno, irAPaso, llenarOP, verOP, concepto, aAnalisis, suceso, cerrarTurnoCon, pasoActual };
