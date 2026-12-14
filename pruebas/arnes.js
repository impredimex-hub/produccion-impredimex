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
const espera = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.$eval(sel, e => e.textContent.trim()).catch(() => null);
const arbol = p => p.evaluate(() => window.__arbol());
module.exports = { abrir, espera, txt, arbol, chromium, baseConCatalogos, PADRON, SEMILLA, ORIGEN, MANTO, CALIDAD };
