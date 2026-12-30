// v1.24.9: quitar una OP de un turno cerrado desde el detalle del reporte (solo el administrador).
//   NODE_PATH=$(npm root -g) node pruebas/quitar-op.test.js
const {abrir, espera, txt, arbol, chromium, baseConCatalogos} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const HOY = new Date(2026, 11, 30, 17).getTime();
const solo = s => String(s || '').replace(/\s+/g, ' ').trim();
const ID = '2026-02-20_FL3_1', ID_APP = '2026-02-21_FL3_1', ID_UNA = '2026-02-22_FL3_1';

// Los reportes se escriben con las funciones de la app (resumen y acumulados de OP incluidos)
async function sembrar(p){
  await p.evaluate(async ([ID, ID_APP, ID_UNA]) => {
    const rep = (fecha, origen, tramos, extra) => Object.assign({area: 'FLEXO', maquina: 'FL3', fecha, turno: 1, estado: 'cerrado', origen, archivo: origen === 'excel' ? 'x.xlsx' : null,
      supervisorNombre: 'NUÑEZ REYES EDGAR JARED', supervisorNomina: origen === 'app' ? '1237' : null, creado: 1, cerradoEn: 1, tramos}, extra || {});
    const tr = (fila, op, ini, fin, cant, paros, x) => Object.assign({fila, op, inicio: ini, fin, cantidad: cant, operadorNomina: '2219', etiqueta: '28897', tipoEtiqueta: 'A', paros, merma: {}}, x || {});
    const lista = [
      [ID, rep('2026-02-20', 'excel', {a: tr(1, '46372', '06:00', '10:30', 2915, {p_reajustes: {min: 35, n: 1}}),
        b: tr(2, '46376', '10:30', '13:25', 1660, {p_cambio_trabajo: {min: 30, n: 1}}, {prueba: true}),
        c: tr(3, '', '13:25', '14:00', 0, {p_cambio_trabajo: {min: 35, n: 1}})})],
      [ID_APP, rep('2026-02-21', 'app', {a: tr(1, '46400', '06:00', '10:00', 9000, {}), b: tr(2, '46401', '10:00', '14:00', 9000, {})},
        {noCumplimiento: {causaPrincipal: 'proceso', sucesos: [{tipo: 'falla_mp', comentario: 'x'}], explicacion: 'x'}})],
      [ID_UNA, rep('2026-02-22', 'excel', {a: tr(1, '46500', '06:00', '14:00', 20000, {})})]];
    for(const [id, d] of lista){ const calc = calcularReporte(d, id); d.ind = JSON.parse(JSON.stringify(Object.assign({}, calc.turno, {porTramo: undefined}))); await R('').update(armarEscritura(id, '2026-02', d, null, calc)); }
  }, [ID, ID_APP, ID_UNA]);
}
async function detalle(p, id){ await p.evaluate(id => verDetalle(id, '2026-02'), id); await p.waitForFunction(() => !/Cargando/.test(document.getElementById('modal-box').textContent)); await espera(p, 200); }

(async () => {
  const b = await chromium.launch();
  const p = await abrir(b, '2058', {fecha: HOY, db: baseConCatalogos()});
  await sembrar(p);
  let a = await arbol(p);
  const clave46376 = Object.keys(a.prod.ops || {}).find(k => (a.prod.ops[k].t || {})[ID + '_b']);
  ok(Object.keys(a.prod.reportes['2026-02'][ID].tramos).length === 3 && clave46376, 'reporte importado con 3 OP, con su acumulado de OP');
  await detalle(p, ID);
  ok(await p.$$eval('#modal-box [data-quitar-op]', x => x.length) === 3, 'el administrador ve «Quitar esta OP» en cada OP');
  // Cancelar no cambia nada
  await p.click('#modal-box [data-quitar-op="c"]'); await espera(p, 300);
  ok(/Quitar la OP 3/.test(await txt(p, '#modal-box')) && /se recalculan los indicadores del turno/.test(solo(await txt(p, '#modal-box'))), 'pide el motivo');
  await p.click('#pt-no'); await espera(p, 500);
  a = await arbol(p);
  ok(Object.keys(a.prod.reportes['2026-02'][ID].tramos).length === 3 && await p.$$eval('#modal-box [data-quitar-op]', x => x.length) === 3, 'cancelar no quita nada y regresa al detalle');
  // Quitar la OP 3
  await p.click('#modal-box [data-quitar-op="c"]'); await espera(p, 300);
  await p.fill('#pt-txt', 'Renglón sin OP del Excel'); await p.click('#pt-si');
  await p.waitForFunction(() => /OP 3 quitada/.test((document.getElementById('toast') || {}).textContent || ''), null, {timeout: 20000});
  await p.waitForFunction(() => document.querySelectorAll('#modal-box [data-quitar-op]').length === 2, null, {timeout: 20000});
  a = await arbol(p);
  const r = a.prod.reportes['2026-02'][ID], rs = a.prod.resumen['2026-02'][ID];
  const h = Object.values(r.historial || {})[0] || {};
  ok(Object.keys(r.tramos).sort().join() === 'a,b' && r.estado === 'cerrado' && r.origen === 'excel', 'la OP 3 ya no está; el reporte sigue cerrado e importado');
  ok(h.motivo === 'Renglón sin OP del Excel' && h.porNomina === '2058' && h.cambios[0].campo === 'OP 3' && h.cambios[0].despues === 'quitada' && /— · 13:25–14:00 · 0/.test(h.cambios[0].antes),
    'queda en el historial con el motivo: ' + JSON.stringify(h.cambios));
  ok(rs.M === 270 && rs.L === 2915 && r.ind.M === 270, 'se recalculan el resumen y los indicadores del turno (270 min de la OP 1; la prueba aparte): ' + JSON.stringify({M: rs.M, L: rs.L}));
  ok(/Historial de correcciones/.test(await txt(p, '#modal-box')) && /OP 3: .* → quitada/.test(solo(await txt(p, '#modal-box'))), 'el detalle se actualiza y muestra el historial');
  // Quitar la OP 2 (con su número de OP): se quita su acumulado
  await p.click('#modal-box [data-quitar-op="b"]'); await espera(p, 300);
  await p.fill('#pt-txt', 'La prueba no era de este turno'); await p.click('#pt-si');
  await p.waitForFunction(() => /OP 2 · 46376 quitada/.test((document.getElementById('toast') || {}).textContent || ''), null, {timeout: 20000});
  await espera(p, 600);
  a = await arbol(p);
  ok(!((a.prod.ops[clave46376] || {}).t || {})[ID + '_b'] && Object.keys(a.prod.reportes['2026-02'][ID].tramos).join() === 'a', 'también se quita su acumulado de OP');
  ok(!(await p.$('#modal-box [data-quitar-op]')), 'con una sola OP ya no se ofrece (para eso está «Anular»)');
  // Un turno de la app con explicación: se corrige desde «Corregir»
  await detalle(p, ID_APP);
  await p.click('#modal-box [data-quitar-op="b"]'); await espera(p, 400);
  ok(/usa «Corregir» para quitarla y volver a explicarlo/.test(await txt(p, '#toast')) && !(await p.$('#pt-txt')), 'turno de la app con explicación: pide «Corregir»');
  a = await arbol(p);
  ok(Object.keys(a.prod.reportes['2026-02'][ID_APP].tramos).length === 2, 'y no lo cambia');
  await detalle(p, ID_UNA);
  ok(!(await p.$('#modal-box [data-quitar-op]')), 'un reporte de una sola OP no tiene el botón');
  ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
  await p.close();
  // El supervisor no lo ve
  const db2 = baseConCatalogos(); db2.prod.reportes = a.prod.reportes; db2.prod.resumen = a.prod.resumen;
  const q = await abrir(b, '1237', {fecha: HOY, db: db2});
  await detalle(q, ID_APP);
  ok(/OP 2 · 46401/.test(await txt(q, '#modal-box')) && !(await q.$('#modal-box [data-quitar-op]')), 'el supervisor ve el reporte pero no «Quitar esta OP»');
  await b.close();
  console.log(`\nquitar-op: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
