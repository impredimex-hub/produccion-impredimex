// Importación (SPEC-016, v1.24.4): a los renglones sin hora de inicio o de fin se les estima la hora
// con sus «Minutos del turno», en el orden del Excel. Con un libro chico generado aquí.
//   NODE_PATH=$(npm root -g) node pruebas/importar-horas.test.js
const XLSX = require('xlsx-js-style');
const {abrir, espera, txt, arbol, chromium, baseConCatalogos} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const HOY = new Date(2026, 11, 30, 8).getTime();
const solo = s => String(s || '').replace(/\s+/g, ' ').trim();
const serial = (a, m, d) => (Date.UTC(a, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000;
const hora = h => { const [a, b] = h.split(':').map(Number); return (a * 60 + b) / 1440; };
const HDR = ['Operador', 'Hora de inicio', 'Hora de fin', '# de empleado', 'Fecha', 'Supervisor', 'Máquina', 'Turno', 'Orden de producción', 'Etiqueta',
  'Nombre etiqueta', 'Metros impresos', 'Minutos del turno', 'Comentarios (PRUEBA=X)'];
// [máquina, turno, OP, inicio, fin, minutos, metros]  (la fecha: 2 de enero de 2024)
const FILAS = [
  ['FL1', 1, 45816, null, null, 310, 4108],          // turno sin ninguna hora: 06:00–11:10
  ['FL1', 1, 45780, null, null, 170, 0],             //                         11:10–14:00
  ['RT7', 3, 45900, null, null, 510, 30000],         // turno 3, cruza la medianoche: 21:30–06:00
  ['FL3', 2, 45910, null, null, 30, 1000],           // antes de la primera con hora: hacia atrás, 14:00–14:30
  ['FL3', 2, 45911, '14:30', '16:00', 90, 9000],     // con hora
  ['FL3', 2, 45912, null, null, 60, 5000],           // después: 16:00–17:00
  ['FL2', 1, 45920, '06:00', null, 100, 7000],       // solo inicio: fin 07:40
  ['FL2', 1, 45921, null, '14:00', 60, 3000],        // solo fin: inicio 13:00
  ['FL4', 1, 45930, null, null, null, 0]             // sin hora y sin minutos: no se estima
];
// v1.24.5: la etiqueta de cada renglón (la 30120 está en la galería de Calidad: ALEN DEL NORTE; la 99999 no)
const ETQ = i => i === 2 ? 99999 : 30120;
function libro(){
  const aoa = [HDR].concat(FILAS.map(([maq, turno, op, ini, fin, min, metros], i) =>
    ['OPERADOR ' + i, ini ? hora(ini) : null, fin ? hora(fin) : null, 2153, serial(2024, 1, 2), 'JARED', maq, turno, op, ETQ(i), i === 4 ? 'NOMBRE DEL EXCEL' : null, metros, min, '']));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'REPORTE IMPRESIÓN');
  return XLSX.write(wb, {type: 'buffer', bookType: 'xlsx'});
}
async function importar(p, buffer){
  await p.setInputFiles('#im-archivo', {name: 'horas_2024.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer});
  await p.click('#im-analizar'); await p.waitForSelector('#im-ok', {timeout: 120000});
  const res = solo(await txt(p, '#im-res'));
  await p.click('#im-ok'); await espera(p, 150); await p.click('#cf-si');
  await p.waitForFunction(() => /Listo\.|Se detuvo/.test((document.getElementById('im-estado') || {}).textContent || ''), null, {timeout: 120000});
  return {res, est: solo(await txt(p, '#im-estado'))};
}

(async () => {
  const b = await chromium.launch();
  const p = await abrir(b, '2058', {fecha: HOY, db: baseConCatalogos()});
  await p.click('#nav button:has-text("Catálogos")'); await espera(p, 200);
  await p.click('text=Importar histórico'); await espera(p, 200);
  const buf = libro();
  const {res, est} = await importar(p, buf);
  ok(/En 7 renglones sin hora de inicio o de fin se estimó la hora con sus «Minutos del turno»/.test(res) && /1 renglón sin hora tampoco tiene minutos: se queda sin hora/.test(res),
    'la revisión dice cuántas horas se estimaron y cuántas no: ' + solo(await txt(p, '#im-horas')));
  ok(/^Listo\. 9 renglones importados/.test(est), 'se importan todos: ' + est);
  const a = await arbol(p), reps = a.prod.reportes['2024-01'];
  const de = (id, op) => Object.values(reps[id].tramos).find(t => t.op === String(op));
  const h = (id, op) => { const t = de(id, op); return `${t.inicio}-${t.fin}${t.horaEstimada ? '*' : ''}`; };
  ok(h('2024-01-02_FL1_1', 45816) === '06:00-11:10*' && h('2024-01-02_FL1_1', 45780) === '11:10-14:00*', 'turno sin horas: desde el inicio del turno, una tras otra, en el orden del Excel');
  ok(h('2024-01-02_RT7_3', 45900) === '21:30-06:00*', 'turno 3: cruza la medianoche');
  ok(h('2024-01-02_FL3_2', 45910) === '14:00-14:30*' && h('2024-01-02_FL3_2', 45911) === '14:30-16:00' && h('2024-01-02_FL3_2', 45912) === '16:00-17:00*',
    'con una OP con hora: la de antes termina donde empieza, la de después empieza donde termina; la capturada no se marca');
  ok(h('2024-01-02_FL2_1', 45920) === '06:00-07:40*' && h('2024-01-02_FL2_1', 45921) === '13:00-14:00*', 'si solo falta una, sale de la otra');
  ok(!de('2024-01-02_FL4_1', 45930).inicio && !de('2024-01-02_FL4_1', 45930).horaEstimada, 'sin minutos no se estima');
  const rsm = a.prod.resumen['2024-01']['2024-01-02_FL1_1'];
  // Los indicadores salen de los minutos: con la hora estimada, el reporte calcula lo mismo que se importó
  const vista = await p.evaluate(async () => {
    const d = (await R('reportes/2024-01/2024-01-02_FL1_1').once('value')).val();
    const c = calcularReporte(d, '2024-01-02_FL1_1'); return {M: c.turno.M, prod: c.turno.prod};
  });
  ok(vista.M === 480 && rsm.M === 480 && Math.abs((vista.prod || 0) - (rsm.ind.prod || 0)) < 1e-9, 'al abrir el reporte da los mismos minutos e indicadores que el resumen importado: ' + JSON.stringify(vista));
  // El detalle dice que es estimada
  await p.click('#nav button:has-text("Reportes")'); await espera(p, 300);
  await p.evaluate(() => verDetalle('2024-01-02_FL1_1', '2024-01')); await espera(p, 600);
  ok(/06:00–11:10 hora estimada/.test(solo(await txt(p, '#modal-box'))), 'el detalle la marca como «hora estimada»');
  await p.click('#modal-box button:has-text("Cerrar")'); await espera(p, 150);
  // v1.24.5: el Excel trae el cliente de la galería de Calidad
  const hojaEx = await p.evaluate(async () => {
    let libro = null; const w = XLSX.writeFile; XLSX.writeFile = l => { libro = l; };
    try{ await exportar('2024-01', '2024-01', false, () => {}); } finally { XLSX.writeFile = w; }
    return XLSX.utils.sheet_to_json(libro.Sheets['REPORTE IMPRESIÓN'], {header: 1});
  });
  const ci = hojaEx[0].indexOf('Cliente'), oi = hojaEx[0].indexOf('Orden de producción'), ni = hojaEx[0].indexOf('Nombre etiqueta');
  const cli = Object.fromEntries(hojaEx.slice(1).map(f => [f[oi], f[ci]])), nom = Object.fromEntries(hojaEx.slice(1).map(f => [f[oi], f[ni] || '']));
  ok(ci === hojaEx[0].length - 1 && hojaEx[0][ci - 1] === 'Anulado', 'la columna Cliente va al final, después de las que ya había');
  ok(cli['45816'] === 'ALEN DEL NORTE' && cli['45780'] === 'ALEN DEL NORTE' && (cli['45900'] == null || cli['45900'] === ''),
    'lo importado sin cliente lo toma de la galería por su etiqueta; la que no está queda vacía: ' + JSON.stringify(cli));
  ok(nom['45816'] === 'ETQ PEPINO 1 L' && nom['45911'] === 'NOMBRE DEL EXCEL' && nom['45900'] === '',
    'v1.24.6: el nombre que venía vacío sale de la galería; el que traía el Excel se queda: ' + JSON.stringify(nom));
  // v1.24.10: tipo, piezas y metros² de la galería (30120: tipo M, desarrollo 21.9, eje 10.5, 4 repeticiones)
  const col = n => hojaEx[0].indexOf(n), fila = op => hojaEx.slice(1).find(f => String(f[oi]) === op) || [];
  const f0 = fila('45816'), f2 = fila('45900');
  ok(f0[col('Tipo de etiqueta')] === 'M' && !f2[col('Tipo de etiqueta')], 'el tipo de etiqueta sale de la galería; la que no está queda vacía: ' + f0[col('Tipo de etiqueta')]);
  ok(Math.abs(f0[col('Pzas producidas')] - f0[col('Metros buenos')] * 4 / 0.219) < 1e-6 && f0[col('Metros buenos')] === 4108,
    'Pzas producidas = metros buenos × repeticiones ÷ (desarrollo ÷ 100): ' + f0[col('Pzas producidas')]);
  ok(Math.abs(f0[col('Metros 2')] - 4108 * 0.105 * 4) < 1e-6 && !f2[col('Pzas producidas')] && !f2[col('Metros 2')],
    'Metros 2 = metros impresos × (eje ÷ 100) × repeticiones; sin etiqueta en la galería quedan vacíos: ' + f0[col('Metros 2')]);
  ok(fila('45780')[col('Metros 2')] === 0 && fila('45780')[col('Pzas producidas')] === 0, 'una OP de 0 metros: 0 piezas y 0 metros², como el Excel');
  // Reimportar el mismo archivo no duplica
  await p.click('#nav button:has-text("Catálogos")'); await espera(p, 200);
  await p.click('text=Importar histórico'); await espera(p, 200);
  const r2 = await importar(p, buf);
  ok(/^Listo\. 0 renglones importados · 9 ya estaban/.test(r2.est), 'importar dos veces no duplica: ' + r2.est);
  ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
  await b.close();
  console.log(`\nimportar-horas: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
