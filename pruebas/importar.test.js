// Importación del histórico (SPEC-016) y exportación (SPEC-015)
// con los Excel reales. Rutas por variables de entorno:
//   EXCEL_2025=… EXCEL_2026=… NODE_PATH=$(npm root -g) node pruebas/importar.test.js
const {abrir, espera, txt, arbol, chromium, baseConCatalogos} = require('./arnes.js');
const E25 = process.env.EXCEL_2025, E26 = process.env.EXCEL_2026;
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const contar = (a, filtro) => { let n = 0; Object.values((a.prod || {}).reportes || {}).forEach(m => Object.values(m).forEach(r => {
  if(!filtro || filtro(r)) n += Object.keys(r.tramos || {}).length; })); return n; };

(async () => {
  const b = await chromium.launch();
  const p = await abrir(b, '2058', {fecha: new Date(2026, 11, 8, 15).getTime(), db: baseConCatalogos()});
  p.setDefaultTimeout(240000);
  await p.click('#nav button:has-text("Catálogos")'); await espera(p, 200);

  // 2025
  await p.click('text=Importar histórico'); await espera(p, 200);
  await p.setInputFiles('#im-archivo', E25);
  let t0 = Date.now();
  await p.click('#im-analizar');
  await p.waitForSelector('#im-ok', {timeout: 240000});
  const res = await txt(p, '#im-res');
  console.log('   ' + res.slice(0, 600).replace(/\s+/g, ' '));
  ok(/REPORTE IMPRESIÓN 4,6\d\d/.test(res), 'renglones de impresión 2025 reconocidos');
  await p.click('#im-ok'); await espera(p, 200); await p.click('#cf-si');
  await p.waitForFunction(() => /Listo\.|Se detuvo/.test((document.getElementById('im-estado') || {}).textContent || ''), null, {timeout: 240000});
  const est = await txt(p, '#im-estado'); console.log('   ' + est + ` (${Math.round((Date.now() - t0) / 1000)} s)`);
  let a = await arbol(p);
  const n25 = contar(a);
  ok(n25 > 4700 && /Listo/.test(est), 'renglones 2025 en la base: ' + n25);
  ok(Object.keys(a.prod.resumen).length >= 12, 'resúmenes por mes: ' + Object.keys(a.prod.resumen).join(','));
  const unRep = Object.values(a.prod.reportes['2025-03'])[0];
  ok(unRep.origen === 'excel' && unRep.estado === 'cerrado' && /2025|e25/.test(unRep.archivo), 'lo importado queda marcado como Excel');
  // Comparación con lo que el Excel calculó: con las fórmulas del Excel (sin las reglas de la empresa)
  const log25 = Object.values(a.prod.importaciones || {})[0] || {};
  ok(log25.distintosDelExcel < log25.importados * 0.02, `con las fórmulas del Excel, la productividad es la del archivo: ${log25.distintosDelExcel} distintos de ${log25.importados}`);
  // Lo guardado ya usa las reglas de la empresa (SPEC-008): tiempo disponible
  const rsm = Object.values(a.prod.resumen['2025-03']).filter(x => x.noImp > 0);
  ok(rsm.length > 0 && rsm.every(x => x.ind.disp == null || x.ind.disp >= (x.M - x.P) / x.M - 1e-9), 'lo importado se guarda con el tiempo disponible: ' + rsm.length + ' turnos de marzo con minutos que no cuentan');
  // Las claves del Excel se traducen a las de Mantenimiento
  const maqs = new Set(); Object.values(a.prod.reportes).forEach(m => Object.values(m).forEach(r => maqs.add(r.maquina)));
  ok(maqs.has('LAM1') && !maqs.has('LAM') && !maqs.has('DEP'), 'LAM del Excel entra como LAM1: ' + [...maqs].sort().join(','));
  const opsLam = Object.keys(a.prod.ops).filter(k => /_LAM/.test(k)), resLam = [].concat(...Object.values(a.prod.resumen).map(Object.keys)).filter(k => /_LAM/.test(k));
  ok(opsLam.length && opsLam.every(k => /_LAM1$/.test(k)) && resLam.length && resLam.every(k => /_LAM1_/.test(k)), `OP (${opsLam.length}) y resumen (${resLam.length}) con la clave de Mantenimiento`);

  // 2026: lo de laminado que repite 2025 se salta
  await p.setInputFiles('#im-archivo', E26);
  await p.click('#im-analizar');
  await p.waitForSelector('#im-ok', {timeout: 240000});
  console.log('   ' + (await txt(p, '#im-res')).slice(0, 400).replace(/\s+/g, ' '));
  await p.click('#im-ok'); await espera(p, 200); await p.click('#cf-si');
  await p.waitForFunction(() => /Listo\.|Se detuvo/.test((document.getElementById('im-estado') || {}).textContent || ''), null, {timeout: 240000});
  const est2 = await txt(p, '#im-estado'); console.log('   ' + est2);
  a = await arbol(p);
  const n26 = contar(a) - n25;
  ok(/Listo/.test(est2) && n26 > 5200, 'renglones 2026 nuevos: ' + n26);
  // Repetir el mismo archivo no duplica
  await p.setInputFiles('#im-archivo', E26);
  await p.click('#im-analizar'); await p.waitForSelector('#im-ok', {timeout: 240000});
  await p.click('#im-ok'); await espera(p, 200); await p.click('#cf-si');
  await p.waitForFunction(() => /Listo\.|Se detuvo/.test((document.getElementById('im-estado') || {}).textContent || ''), null, {timeout: 240000});
  const est3 = await txt(p, '#im-estado');
  ok(/^Listo\. 0 renglones importados/.test(est3), 'importar dos veces no duplica: ' + est3.slice(0, 80));
  const tamano = JSON.stringify(a.prod).length;
  console.log(`   tamaño de la base con 2025 y 2026: ${Math.round(tamano / 1048576 * 10) / 10} MB (reportes ${Math.round(JSON.stringify(a.prod.reportes).length / 1048576 * 10) / 10}, resumen ${Math.round(JSON.stringify(a.prod.resumen).length / 1048576 * 10) / 10}, ops ${Math.round(JSON.stringify(a.prod.ops).length / 1048576 * 10) / 10})`);

  // Reportes de un mes importado y exportación
  await p.click('#nav button:has-text("Reportes")'); await espera(p, 300);
  await p.fill('#rp-desde', '2026-03-01'); await p.fill('#rp-hasta', '2026-03-31'); await p.dispatchEvent('#rp-hasta', 'change'); await espera(p, 800);
  const nFilas = await p.$$eval('#rp-lista tr.clic', x => x.length);
  ok(nFilas > 300, 'marzo 2026 se ve en Reportes: ' + nFilas + ' turnos');
  await p.click('#rp-lista tr.clic >> nth=0'); await espera(p, 600);
  ok(/importado del Excel/.test(await txt(p, '#modal-box')), 'detalle de un turno importado');
  await p.click('#modal-box .btn-2:has-text("Cerrar")');
  await p.click('text=Exportar a Excel'); await espera(p, 200);
  await p.selectOption('#ex-desde', '2026-01'); await p.selectOption('#ex-hasta', '2026-11');
  const [d] = await Promise.all([p.waitForEvent('download', {timeout: 240000}), p.click('#ex-ok')]);
  await d.saveAs('/tmp/export-2026.xlsx');
  ok(true, 'exportación de enero a noviembre 2026: ' + d.suggestedFilename());
  const XLSX = require('xlsx-js-style');
  const wb = XLSX.readFile('/tmp/export-2026.xlsx');
  const enExcel = new Set(); wb.SheetNames.forEach(h => XLSX.utils.sheet_to_json(wb.Sheets[h]).forEach(f => { if(f['Máquina']) enExcel.add(f['Máquina']); }));
  ok(enExcel.has('LAM') && !enExcel.has('LAM1'), 'al exportar vuelve a decir LAM, como el Excel: ' + [...enExcel].sort().join(','));
  ok(p.errores.length === 0, 'sin errores de JavaScript ' + p.errores.slice(0, 3));
  await b.close();
  console.log(`\nimportación: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
