// Deshacer una importación (SPEC-016): se borra solo lo del Excel de ese archivo;
// lo capturado en la app no cambia ni un dato.
//   NODE_PATH=$(npm root -g) node pruebas/deshacer.test.js
// Arma dos Excel pequeños con las columnas de siempre; no usa los archivos reales.
const fs = require('fs'), path = require('path');
const {abrir, espera, txt, arbol, chromium, baseConCatalogos} = require('./arnes.js');
let XLSX; try{ XLSX = require('xlsx-js-style'); }catch(e){ XLSX = require('/home/claude/herr/node_modules/xlsx-js-style'); }
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const COLS = new Function('return ' + /'REPORTE IMPRESIÓN': (\[[^\]]*\])/.exec(html)[1])();
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };

const serial = f => { const [y, m, d] = f.split('-').map(Number); return (Date.UTC(y, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000; };
const HORAS = {1: [6, 14], 2: [14, 21.5], 3: [21.5, 30]};
const renglon = (fecha, maq, turno, op, metros, emp) => ({'Fecha': serial(fecha), 'Máquina': maq, 'Turno': turno, 'Orden de producción': op, 'Etiqueta': '30120',
  'Hora de inicio': HORAS[turno][0] / 24 % 1, 'Hora de fin': HORAS[turno][1] / 24 % 1, '# de empleado': emp || 489, 'Operador': 'Operador de prueba',
  'Supervisor': 'Supervisor de prueba', 'Metros impresos': metros, 'Minutos del turno': 240, 'Cambio de trabajo': 30, 'Arranque': 120});
function libro(filas){
  const aoa = [COLS, ...filas.map(f => COLS.map(h => f[h] == null ? null : f[h]))];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'REPORTE IMPRESIÓN');
  return XLSX.write(wb, {type: 'buffer', bookType: 'xlsx'});
}
const A = 'Prueba 2026.xlsx', B = 'Otro 2025.xlsx';
const libroA = libro([
  renglon('2026-11-03', 'FL1', 1, '5001', 9000),
  renglon('2026-11-03', 'FL1', 1, '5002', 7000, 490),     // mismo turno, segunda OP
  renglon('2026-11-04', 'FL2', 2, '5003', 8000),          // ese turno ya está en la app: se salta
  renglon('2026-10-15', 'RT7', 1, '6001', 15000),         // se corregirá en la app
  renglon('2026-10-16', 'RT7', 2, '6002', 15000),         // tendrá una acción
  renglon('2026-11-05', 'FL1', 1, '5001', 6000)           // se corregirá entre revisar y borrar
]);
const libroB = libro([renglon('2025-05-10', 'FL3', 1, '4001', 11000)]);

// Lo capturado en la app antes de importar
const deApp = (fecha, maq, turno, op, L) => ({area: 'FLEXO', maquina: maq, fecha, turno, estado: 'cerrado', origen: 'app', supervisorNomina: '1237', supervisorNombre: 'Supervisor',
  limite: new Date(2026, 10, 30).getTime(), creado: 1, tramos: {t1: {op, cantidad: L, inicio: '14:00', fin: '21:30', operadorNomina: '489', paros: {p_cambio_trabajo: {min: 20}}, merma: {}}},
  ind: {prod: .9}, noCumplimiento: {causaPrincipal: 'mantenimiento', explicacion: 'Se cambió un rodillo'}});
const APP = {'2026-11-04_FL2_2': deApp('2026-11-04', 'FL2', 2, '5003', 12000), '2026-11-06_FL1_2': deApp('2026-11-06', 'FL1', 2, '5001', 10000)};
function base(){
  return baseConCatalogos({
    reportes: {'2026-11': APP},
    resumen: {'2026-11': {'2026-11-04_FL2_2': {area: 'FLEXO', maquina: 'FL2', fecha: '2026-11-04', turno: 2, estado: 'cerrado', origen: 'app', L: 12000},
                          '2026-11-06_FL1_2': {area: 'FLEXO', maquina: 'FL1', fecha: '2026-11-06', turno: 2, estado: 'cerrado', origen: 'app', L: 10000}}},
    ops: {'5003_FL2': {t: {'2026-11-04_FL2_2_t1': {cant: 12000, merma: 0, arrTon: 0, ts: 1, fecha: '2026-11-04'}}},
          '5001_FL1': {t: {'2026-11-06_FL1_2_t1': {cant: 10000, merma: 0, arrTon: 0, ts: 2, fecha: '2026-11-06'}}}},
    noTrabajados: {'2026-11': {'2026-11-07_FL1_3': {causa: 'sin_programa', fecha: '2026-11-07', maquina: 'FL1', turno: 3, porNomina: '1237', limite: 1}}},
    acciones: {a0: {estado: 'abierta', que: 'Acción de la app', causa: 'mantenimiento', maquina: 'FL2', area: 'FLEXO', reportes: {'2026-11-04_FL2_2': '2026-11'}}}
  });
}

// Utilidades sobre el árbol
const copia = x => JSON.parse(JSON.stringify(x));
function podar(o){ if(o && typeof o === 'object'){ Object.keys(o).forEach(k => { o[k] = podar(o[k]); if(o[k] == null) delete o[k]; }); return Object.keys(o).length ? o : null; } return o; }
function quitar(o, ruta){ const p = ruta.split('/'); let x = o; for(let i = 0; i < p.length - 1; i++){ x = x && x[p[i]]; } if(x) delete x[p[p.length - 1]]; }
const ordenado = x => JSON.stringify(x, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, k2) => (a[k2] = v[k2], a), {}) : v);
const sinBitacora = t => { const c = copia(t); delete c.prod.importaciones; return c; };
const appDe = t => ({reportes: Object.fromEntries(Object.entries(t.prod.reportes['2026-11']).filter(([, r]) => r.origen === 'app')),
  resumen: Object.keys(APP).map(id => t.prod.resumen['2026-11'][id]), ops: [t.prod.ops['5003_FL2'].t['2026-11-04_FL2_2_t1'], t.prod.ops['5001_FL1'].t['2026-11-06_FL1_2_t1']],
  noTrabajados: t.prod.noTrabajados, acciones: t.prod.acciones});
// Lo que el deshacer debe quitar de un turno importado
const rutasDe = (t, mes, id) => { const r = t.prod.reportes[mes][id], ops = [];
  Object.entries(t.prod.ops || {}).forEach(([k, o]) => Object.keys((o && o.t) || {}).forEach(e => { if(Object.keys(r.tramos).some(tid => e === `${id}_${tid}`)) ops.push(`prod/ops/${k}/t/${e}`); }));
  return [`prod/reportes/${mes}/${id}`, `prod/resumen/${mes}/${id}`, ...ops]; };

async function importar(p, buffer, nombre){
  await p.setInputFiles('#im-archivo', {name: nombre, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer});
  await p.click('#im-analizar'); await p.waitForSelector('#im-ok');
  await p.click('#im-ok'); await espera(p, 150); await p.click('#cf-si');
  await p.waitForFunction(() => /Listo\.|Se detuvo/.test((document.getElementById('im-estado') || {}).textContent || ''));
  await p.waitForFunction(() => !/Leyendo/.test((document.getElementById('im-cargas') || {}).textContent || ''));
  return txt(p, '#im-estado');
}
const filaDe = (p, archivo) => p.evaluate(a => [...document.querySelectorAll('#im-cargas tr')].filter(tr => tr.cells[1] && tr.cells[1].textContent === a).map(tr => tr.textContent), archivo);
async function revisar(p, archivo){
  await p.evaluate(a => { const tr = [...document.querySelectorAll('#im-cargas tr')].find(tr => tr.cells[1] && tr.cells[1].textContent === a && tr.querySelector('[data-dh]')); tr.querySelector('[data-dh]').click(); }, archivo);
  await p.waitForSelector('#dh-resumen', {timeout: 120000});
}

(async () => {
  const b = await chromium.launch();
  const p = await abrir(b, '2058', {fecha: new Date(2026, 11, 9, 10).getTime(), db: base()});
  p.setDefaultTimeout(120000);
  await p.click('#nav button:has-text("Catálogos")'); await espera(p, 200);
  await p.click('text=Importar histórico'); await espera(p, 400);
  ok(/Todavía no se ha importado/.test(await txt(p, '#im-cargas')), 'sin cargas todavía');
  const t0 = await arbol(p);

  // ── Importar ──
  const msgA = await importar(p, libroA, A);
  ok(/Listo\./.test(msgA) && /5 renglones importados/.test(msgA) && /1 de turnos ya capturados en la app/.test(msgA), 'importa A y salta el turno que ya está en la app: ' + msgA);
  const msgB = await importar(p, libroB, B);
  ok(/1 renglones importados/.test(msgB), 'importa B');
  let t1 = await arbol(p);
  ok(ordenado(appDe(t1)) === ordenado(appDe(t0)), 'importar no cambió nada de lo capturado en la app');
  const fl1 = t1.prod.reportes['2026-11']['2026-11-03_FL1_1'];
  ok(fl1 && fl1.origen === 'excel' && fl1.archivo === A && Object.values(fl1.tramos).length === 2 && Object.values(fl1.tramos).every(x => x.archivo === A), 'cada renglón importado guarda su archivo');
  const logA = Object.values(t1.prod.importaciones).find(x => x.archivo === A);
  ok(logA && JSON.stringify(Object.keys(logA.meses).sort()) === '["2026-10","2026-11"]', 'la carga guarda sus meses');
  ok((await filaDe(p, A)).some(x => /vigente/.test(x)) && (await filaDe(p, B)).some(x => /vigente/.test(x)), 'las dos cargas aparecen vigentes');

  // Lo que se tocó en la app después de importar
  await p.evaluate(async () => {
    await R('reportes/2026-10/2026-10-15_RT7_1/historial/h1').set({en: Date.now(), porNomina: '2058', porNombre: 'Admin', motivo: 'Metros mal capturados', cambios: {}});
    await R('acciones/a1').set({estado: 'abierta', que: 'Revisar rodillo', causa: 'mantenimiento', maquina: 'RT7', area: 'ROTO', creadaPorNomina: '2058', reportes: {'2026-10-16_RT7_2': '2026-10'}});
  });
  t1 = await arbol(p);

  // ── Revisar no borra nada ──
  await revisar(p, A);
  const res = await txt(p, '#dh-resumen');
  ok(/se borrarían 2 turnos \(3 renglones\) importados,\s+en noviembre 2026/.test(res), 'revisión: 2 turnos y 3 renglones de A (los otros dos se conservan): ' + res);
  ok(/2 turnos capturados en la app/.test(res), 'y cuenta los de la app que no se tocan');
  const cons = await txt(p, '#dh-conservar');
  ok(/se corrigió en la app/.test(cons) && /tiene acciones/.test(cons) && /Se conservan 2/.test(cons), 'lista los que se conservan y por qué');
  ok(ordenado(await arbol(p)) === ordenado(t1), 'revisar no cambia la base');
  await p.click('#dh-ok'); await espera(p, 150); await p.click('#cf-no'); await espera(p, 300);
  ok(ordenado(await arbol(p)) === ordenado(t1), 'cancelar no borra nada');

  // Entre la revisión y el borrado alguien corrige uno: ese ya no se borra
  await p.evaluate(() => R('reportes/2026-11/2026-11-05_FL1_1/historial/h2').set({en: Date.now(), porNomina: '2058', porNombre: 'Admin', motivo: 'Ajuste', cambios: {}}));
  t1 = await arbol(p);

  // ── Borrar ──
  await p.click('#dh-ok'); await espera(p, 150); await p.click('#cf-si');
  await p.waitForSelector('#dh-listo');
  const listo = await txt(p, '#dh-listo');
  ok(/Se borró 1 turno \(2 renglones\)/.test(listo) && /Se conservaron 3/.test(listo), 'borra uno; el corregido después de revisar se conserva: ' + listo);
  const t2 = await arbol(p);
  ok(ordenado(appDe(t2)) === ordenado(appDe(t1)), 'lo capturado en la app (reportes, resúmenes, acumulados de OP, no trabajados, acciones) queda idéntico');
  const esperado = copia(t1);
  [['2026-11', '2026-11-03_FL1_1']].forEach(([mes, id]) => rutasDe(t1, mes, id).forEach(r => quitar(esperado, r)));
  ok(!rutasDe(t1, '2026-11', '2026-11-03_FL1_1').some(r => r.includes('2026-11-04_FL2_2')), 'las rutas a borrar no incluyen nada de la app');
  // El de 11-03 sí se borró; los conservados y B siguen
  ok(!t2.prod.reportes['2026-11']['2026-11-03_FL1_1'] && !(t2.prod.resumen['2026-11'] || {})['2026-11-03_FL1_1'], 'el turno importado se fue con su resumen');
  ok(!(t2.prod.ops['5002_FL1']) && !Object.keys(t2.prod.ops['5001_FL1'].t).some(k => k.startsWith('2026-11-03_FL1_1')), 'y sus acumulados de OP; el de la app en la misma OP sigue');
  ok(t2.prod.reportes['2026-10']['2026-10-15_RT7_1'] && t2.prod.reportes['2026-10']['2026-10-16_RT7_2'] && t2.prod.reportes['2026-11']['2026-11-05_FL1_1'], 'los conservados siguen');
  ok(t2.prod.reportes['2025-05']['2025-05-10_FL3_1'], 'lo del otro archivo sigue');
  // Comparación exacta: todo igual menos lo que se debía quitar
  const esp = podar(sinBitacora(esperado)), real = podar(sinBitacora(t2));
  ok(ordenado(esp) === ordenado(real), 'fuera de la bitácora, la base es exactamente la de antes menos ese turno');
  const dA = Object.values(t2.prod.importaciones).filter(x => x.archivo === A);
  ok(dA.length === 1 && dA[0].deshecha && dA[0].deshecha.turnos === 1 && dA[0].deshecha.renglones === 2 && dA[0].deshecha.conservados === 3 && dA[0].deshecha.porNomina === '2058', 'la carga queda marcada como deshecha');
  ok((await filaDe(p, A)).some(x => /deshecha/.test(x)) && (await filaDe(p, B)).some(x => /vigente/.test(x)), 'la lista lo muestra');

  // ── Se recupera volviendo a importar ──
  await p.click('text=Importar histórico'); await espera(p, 400);
  const msgA2 = await importar(p, libroA, A);
  const t3 = await arbol(p);
  ok(/2 renglones importados/.test(msgA2) && t3.prod.reportes['2026-11']['2026-11-03_FL1_1'] && ordenado(appDe(t3)) === ordenado(appDe(t1)), 'reimportar A recupera lo borrado y sigue sin tocar la app: ' + msgA2);

  // ── Una carga de antes de la v1.5.1 (sin meses ni archivo por renglón) ──
  await p.evaluate(async b => {
    const log = (await R('importaciones').once('value')).val();
    for(const [k, x] of Object.entries(log)) if(x.archivo === b) await R('importaciones/' + k + '/meses').remove();
    const r = (await R('reportes/2025-05/2025-05-10_FL3_1').once('value')).val();
    for(const tid of Object.keys(r.tramos)) await R(`reportes/2025-05/2025-05-10_FL3_1/tramos/${tid}/archivo`).remove();
  }, B);
  await p.click('text=Importar histórico'); await espera(p, 600);
  const t4 = await arbol(p);
  await revisar(p, B);
  ok(/se borrarían 1 turno \(1 renglón\) importados,\s+en mayo 2025/.test(await txt(p, '#dh-resumen')), 'carga vieja: revisa todos los meses y encuentra su turno');
  await p.click('#dh-ok'); await espera(p, 150); await p.click('#cf-si'); await p.waitForSelector('#dh-listo');
  const t5 = await arbol(p);
  ok(!(t5.prod.reportes['2025-05'] || {})['2025-05-10_FL3_1'] && ordenado(appDe(t5)) === ordenado(appDe(t1)), 'la borra y la app sigue igual');
  const e5 = copia(t4); rutasDe(t4, '2025-05', '2025-05-10_FL3_1').forEach(r => quitar(e5, r));
  ok(ordenado(podar(sinBitacora(e5))) === ordenado(podar(sinBitacora(t5))), 'y nada más cambió');
  ok(p.errores.length === 0, 'sin errores de JavaScript ' + p.errores);
  await b.close();
  console.log(`\ndeshacer: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
