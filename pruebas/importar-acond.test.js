// Importación del Excel de acondicionado (SPEC-020, fase 2).
//   NODE_PATH=$(npm root -g) node pruebas/importar-acond.test.js
// Con el Excel real, además:  EXCEL_ACOND=/ruta/Captura_acondicionado_2026.xlsx
const XLSX = require('xlsx-js-style');
const {abrir, espera, txt, arbol, chromium, baseConCatalogos, MANTO, SEMILLA} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const HOY = new Date(2026, 11, 13, 10).getTime();
const solo = s => String(s || '').replace(/\s+/g, ' ').trim();

const mq = (clave, familia) => ({id: 'mq' + clave, clave, nombre: clave, familia, descripcion: familia + ' ' + clave, naves: ['A1'], activo: true});
const manto = JSON.parse(JSON.stringify(MANTO));
manto.manto_db.maquinas = manto.manto_db.maquinas.filter(m => m.clave !== 'REF1').concat(
  ['REF1', 'REF2', 'REF3'].map(k => mq(k, 'Refilado')), ['PEG1', 'PEG2', 'PEG3'].map(k => mq(k, 'Pegado')),
  ['REV1', 'REV2', 'REV3', 'REV4', 'REV6', 'REV8'].map(k => mq(k, 'Revisión')), ['COR1', 'COR2', 'COR3'].map(k => mq(k, 'Corte')));
function base(conAcond){
  const db = baseConCatalogos();
  if(conAcond) db.prod.catalogos.acondicionado = {en: 1, porNomina: '2058'};
  // Como quedó el catálogo cargado con la v1.10.0: «Falta de Core» y el «Mal refilado» de pegado no estaban
  db.prod.catalogos.conceptos.p_falta_mp.excel['REPORTE PEGADO'] = 'Falta de MP';
  db.prod.catalogos.conceptos.m_mal_refilado.excel['REPORTE PEGADO'] = 'Mal refilado previo a pegar  ';
  return db;
}

/* ── Un libro chico con la forma del real: encabezados en el renglón 4, 8, 7 y 7 ── */
const serial = (a, m, d) => (Date.UTC(a, m - 1, d) - Date.UTC(1899, 11, 30)) / 86400000;
const hora = h => { const [a, b] = h.split(':').map(Number); return (a * 60 + b) / 1440; };
const COMUN = ['Fecha', 'Orden de producción', 'Etiqueta', 'Máquina', 'Hora de inicio', 'Hora de fin', 'Supervisor', 'Turno', '# empleado', 'Operador'];
function hoja(arriba, cols, filas){
  const hdr = [null, null, 'Velocida real'].concat(COMUN, cols);
  const aoa = [];
  for(let i = 0; i < arriba; i++) aoa.push(i === 0 ? [null, 'REPORTE DE PRUEBA'] : []);
  aoa.push(hdr);
  filas.forEach(f => { const r = new Array(hdr.length).fill(null); Object.entries(f).forEach(([k, v]) => { const i = hdr.indexOf(k); if(i < 0) throw new Error('sin columna ' + k); r[i] = v; }); aoa.push(r); });
  return XLSX.utils.aoa_to_sheet(aoa);
}
const fila = (f, op, etq, maq, ini, fin, turno, emp, extra) => Object.assign({Fecha: serial(...f), 'Orden de producción': op, Etiqueta: etq, 'Máquina': maq,
  'Hora de inicio': hora(ini), 'Hora de fin': hora(fin), Supervisor: 'DAVID', Turno: turno, '# empleado': emp, Operador: 'OPERADOR ' + emp}, extra);
function libro(){
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, hoja(3, ['Metros procesados', 'Minutos del turno', 'Cambio de bobina / Core', 'Comida ', 'Depuracion de defecto ',
      'Arranque', 'Mal refilado', 'Nubes ', 'Registro', 'Arranque de impresión', 'Cometarios', 'Resultado\nVelocidad'], [
    fila([2026, 3, 2], 53101, 30109, 'ref1', '06:00', '11:20', 1, 3104, {'Metros procesados': 44255, 'Minutos del turno': 320, 'Cambio de bobina / Core': 40, 'Comida ': 30,
      'Depuracion de defecto ': '.15', Arranque: 9, 'Mal refilado': 150, 'Nubes ': 20, Registro: 40, 'Arranque de impresión': 5}),
    fila([2026, 3, 2], 53102, 30109, 'RFE3', '06:00', '09:00', 1, 3104, {'Metros procesados': 1000})]), 'REPORTE REFILADO');
  XLSX.utils.book_append_sheet(wb, hoja(7, ['Metros pegados', 'Minutos del turno', 'Falta de MP', 'Falta de Core', 'Comida ', 'Arranque', 'Cambio de cinta/Fin de rollo',
      'Mal refilado', 'Mal refilado previo a pegar  ', 'Otro proceso previo ', 'Comentarios'], [
    fila([2026, 3, 2], 53107, 30110, 'PEG 1', '06:00', '18:00', 1, 3101, {'Metros pegados': 70000, 'Minutos del turno': 720, 'Falta de MP': 10, 'Falta de Core': 5,
      'Comida ': 30, Arranque: 0.7, 'Cambio de cinta/Fin de rollo': 8, 'Mal refilado': 1, 'Mal refilado previo a pegar  ': 0.5}),
    fila([2026, 3, 3], 53107, 30110, 'PEG2', '06:00', '14:00', 1, 3101, {'Metros pegados': 52042, 'Minutos del turno': 480, Arranque: 2})]), 'REPORTE PEGADO');
  XLSX.utils.book_append_sheet(wb, hoja(6, ['Metros procesados', 'Minutos del turno', 'Empalmes', 'Cambio de rollo', 'Comida', 'Arranque', 'Empalmes2',
      'Defectos de pegado', 'Defectos de impresión', 'Comentarios', 'Tipo de etiqueta'], [
    fila([2026, 3, 2], 53107, 30110, 'REV1', '18:00', '05:50', 2, 3102, {'Metros procesados': 60000, 'Minutos del turno': 710, Empalmes: 48, 'Cambio de rollo': 87,
      Comida: 30, Empalmes2: 0.8, 'Defectos de pegado': 4.2, 'Defectos de impresión': 1.5, 'Tipo de etiqueta': 'M'}),
    fila([2026, 3, 4], 53110, 30110, 'REV2', '14:00', '21:30', 2, 3102, {'Metros procesados': 30000, 'Minutos del turno': 25250})]), 'REPORTE REVISADO');
  XLSX.utils.book_append_sheet(wb, hoja(6, ['Total de piezas', 'Metros procesados', 'Minutos del turno', 'Reajuste', 'Comida', 'Arranque', 'Cambio de cinta/Fin de rollo',
      'Falla de adhesivo (mal pegado)', 'Errores de impresión', 'Comentarios '], [
    fila([2026, 3, 2], 53197, 29678, 'COR1', '06:00', '13:50', 1, 3103, {'Total de piezas': 36800, 'Metros procesados': 1751.68, 'Minutos del turno': 470, Reajuste: 120,
      Comida: 30, 'Cambio de cinta/Fin de rollo': 0.91, 'Falla de adhesivo (mal pegado)': 5, 'Errores de impresión': 1}),
    fila([2026, 3, 2], 53198, 29678, 'CO1', '06:00', '13:50', 1, 3103, {'Total de piezas': 100})]), 'REPORTE CORTE');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([
    ['#ETIQ', 'NOMBRE DE ETIQUETA', 'TIPO DE ETIQUETA', 'TINTAS', 'ENGRANAJE', 'MEDIDA DE DESARROLLO', 'MEDIDA DE EJE', 'REPETICIONES DE EJE', 'Cliente', 'Estatus', 'Sustrato 1', 'Sustrato 2', 'Sustrato 3'],
    [30110, 'MANGA', 'M', 6, 80, 21.5, 12, 4, 'X', 'ACTIVA', 'PETG40H', '       ', null],
    [30109, 'ENVOLVENTE', 'E', 6, 80, 24.1, 8.5, 4, 'X', 'ACTIVA', 'BOPTR20', null, null],
    [29678, 'BANDA', 'M', 6, 80, 4.76, 6.2, 8, 'X', 'ACTIVA', 'PETG240', null, null]]), 'BASE DE DATOS');
  return XLSX.write(wb, {type: 'buffer', bookType: 'xlsx'});
}

async function analizar(p, buffer, nombre){
  await p.setInputFiles('#im-archivo', {name: nombre, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer});
  await p.click('#im-analizar'); await p.waitForFunction(() => /Importar|No se pudo|turnos/.test((document.getElementById('im-res') || {}).textContent || ''), null, {timeout: 300000});
  return solo(await txt(p, '#im-res'));
}
async function importar(p){
  await p.click('#im-ok'); await espera(p, 150); await p.click('#cf-si');
  await p.waitForFunction(() => /Listo\.|Se detuvo/.test((document.getElementById('im-estado') || {}).textContent || ''), null, {timeout: 600000});
  await p.waitForFunction(() => !/Leyendo/.test((document.getElementById('im-cargas') || {}).textContent || ''), null, {timeout: 120000});
  return solo(await txt(p, '#im-estado'));
}
const aImportar = async p => { await p.click('#nav button:has-text("Catálogos")'); await espera(p, 200); await p.click('text=Importar histórico'); await espera(p, 300); };

(async () => {
  const b = await chromium.launch();
  const buf = libro();

  // ── 1. Sin el catálogo de acondicionado no se importa ──
  {
    const p = await abrir(b, '2058', {fecha: HOY, db: base(false), manto});
    await aImportar(p);
    const r = await analizar(p, buf, 'acond-prueba.xlsx');
    ok(/primero carga el catálogo de acondicionado/.test(r) && /REPORTE PEGADO: primero/.test(r), 'sin el catálogo de acondicionado pide cargarlo antes');
    await p.close();
  }

  // ── 2. El libro de prueba ──
  {
    const p = await abrir(b, '2058', {fecha: HOY, db: base(true), manto});
    await aImportar(p);
    const r = await analizar(p, buf, 'acond-prueba.xlsx');
    ok(/REPORTE REFILADO 1 · REPORTE PEGADO 2 · REPORTE REVISADO 2 · REPORTE CORTE 1 renglones/.test(r), 'renglones por pestaña (sin los de máquina inválida): ' + r.slice(0, 140));
    ok(/«RFE3» no está en el catálogo/.test(r) && /«CO1» no está en el catálogo/.test(r), 'máquinas mal escritas no se importan; «ref1» y «PEG 1» sí');
    ok(/«\.15» en «Depuracion de defecto» no es un número/.test(r) && /25,250 minutos/.test(r), 'avisa del texto en celdas de número y de los minutos imposibles');
    ok(!/Columnas sin concepto/.test(r), 'todas las columnas con datos tienen concepto');
    const est = await importar(p);
    ok(/Listo/.test(est) && /6 renglones importados/.test(est), 'importa: ' + est);
    const a = await arbol(p), R = a.prod.reportes['2026-03'], S = a.prod.resumen['2026-03'];
    const tr = id => Object.values(R[id].tramos)[0];
    // Pegado
    const pe = R['2026-03-02_PEG1_1'], tp = tr('2026-03-02_PEG1_1');
    ok(pe && pe.jornada === 12 && pe.mermaUnidad === 'kg' && pe.origen === 'excel', 'pegado de 06:00 a 18:00 entra como jornada de 12 horas, merma en kg');
    ok(tp.paros.p_falta_mp.min === 15 && Math.abs(tp.merma.m_mal_refilado.cant - 1.5) < 1e-9, '«Falta de MP» + «Falta de Core» y los dos «Mal refilado» se suman');
    ok(tp.eje === 12 && JSON.stringify(Object.values(tp.sustratos)) === '["PETG40H"]' && tp.tipoEtiqueta === 'M', 'eje, sustrato y tipo salen de la pestaña BASE DE DATOS');
    const sp = S['2026-03-02_PEG1_1'];
    ok(sp.ind.mermaPct == null && Math.abs(sp.mermaKg - 8.7) < 1e-9 && Math.abs(sp.mermaPrevia.REFILADO - 1.5) < 1e-9 && sp.mermaEst && sp.mermaEst.m === Math.round(8.7 * 1000 / (52 * .12)),
      'resumen de pegado: kg propios, el mal refilado a refilado y la merma estimada: ' + JSON.stringify({kg: sp.mermaKg, prev: sp.mermaPrevia, est: sp.mermaEst}));
    ok(sp.ind.cumplimiento != null && sp.merma === 0, 'el cumplimiento sale sin merma');
    // Revisado
    ok(R['2026-03-02_REV1_2'].jornada === 12 && R['2026-03-04_REV2_2'].jornada === 8, 'revisado de 18:00 a 05:50 es de 12 horas; de 14:00 a 21:30, de 8');
    ok(Math.abs(S['2026-03-02_REV1_2'].mermaKg - 0.8) < 1e-9 && Math.abs(S['2026-03-02_REV1_2'].mermaPrevia.PEGADO - 4.2) < 1e-9 && Math.abs(S['2026-03-02_REV1_2'].mermaPrevia.IMPRESION - 1.5) < 1e-9,
      'revisado: defectos de pegado e impresión van aparte');
    // Corte
    const tc = tr('2026-03-02_COR1_1');
    ok(tc.cantidad === 36800 && tc.desarrollo === 4.76 && S['2026-03-02_COR1_1'].L === 1751.68, 'corte: 36,800 piezas con desarrollo 4.76 (del Excel) = 1,751.68 m');
    ok(Math.abs(S['2026-03-02_COR1_1'].mermaPrevia.PEGADO - 5) < 1e-9 && Math.abs(S['2026-03-02_COR1_1'].mermaPrevia.IMPRESION - 1) < 1e-9, 'corte: falla de adhesivo a pegado y errores de impresión a impresión');
    // Refilado: merma en metros, evaluada, sin lo de impresión
    const sr = S['2026-03-02_REF1_1'], trf = tr('2026-03-02_REF1_1');
    ok(sr.mermaUnidad === 'metros' && Math.abs(sr.ind.mermaPct - 159 / 44255) < 1e-6, 'refilado: merma = 159 m (arranque y mal refilado) ÷ 44,255 m: ' + sr.ind.mermaPct);
    ok(sr.mermaPrevia.IMPRESION === 65 && trf.merma.m_nubes.cant === 20 && trf.merma.m_arranque_previo.cant === 5, 'refilado: nubes, registro y arranque de impresión (65 m) se le cargan a impresión');
    ok(!trf.paros.p_depuracion_defecto, 'el texto «.15» no se importa');
    // OP en metros y solo merma propia
    const op = a.prod.ops['53197_COR1'];
    ok(op && Object.values(op.t)[0].cant === 1751.68 && Object.values(op.t)[0].merma === 0, 'la OP de corte acumula metros, no piezas ni kilos');
    // Otra vez el mismo archivo: nada nuevo
    await analizar(p, buf, 'acond-prueba.xlsx');
    ok(/0 renglones importados · 6 ya estaban/.test(await importar(p)), 'importar otra vez el mismo archivo no duplica');
    // Recalcular deja igual lo de acondicionado
    const antes = JSON.stringify(a.prod.resumen['2026-03']['2026-03-02_PEG1_1'].ind);
    await p.click('#cat-subnav button:has-text("Indicadores")'); await espera(p, 300);
    await p.selectOption('#rc-desde', '2026-03'); await p.selectOption('#rc-hasta', '2026-03');
    await p.click('#rc-ok'); await espera(p, 200); if(await p.$('#cf-si')) await p.click('#cf-si');
    await p.waitForFunction(() => /Listo|recalcul/i.test((document.getElementById('rc-estado') || {}).textContent || ''), null, {timeout: 60000}); await espera(p, 400);
    const desp = (await arbol(p)).prod.resumen['2026-03']['2026-03-02_PEG1_1'];
    ok(desp.ind.mermaPct == null && Math.abs(desp.ind.cumplimiento - JSON.parse(antes).cumplimiento) < 1e-9 && desp.L === 70000, 'Recalcular respeta los kilos y los metros de acondicionado');
    // Deshacer
    await p.click('#cat-subnav button:has-text("Importar histórico")'); await espera(p, 600);
    await p.evaluate(() => { const tr = [...document.querySelectorAll('#im-cargas tr')].find(tr => tr.querySelector('[data-dh]')); tr.querySelector('[data-dh]').click(); });
    await p.waitForSelector('#dh-resumen', {timeout: 120000});
    await p.click('#dh-ok'); await espera(p, 150); await p.click('#cf-si'); await p.waitForSelector('#dh-listo', {timeout: 120000});
    const z = await arbol(p);
    ok(!Object.keys((z.prod.reportes || {})['2026-03'] || {}).length && !Object.keys(z.prod.ops || {}).some(k => /_(REF|PEG|REV|COR)\d$/.test(k)), '«Deshacer importación» quita lo de acondicionado');
    await p.close();
  }

  // ── 3. El Excel real ──
  if(process.env.EXCEL_ACOND){
    const p = await abrir(b, '2058', {fecha: HOY, db: base(true), manto});
    p.setDefaultTimeout(600000);
    await aImportar(p);
    const t0 = Date.now();
    const r = await analizar(p, require('fs').readFileSync(process.env.EXCEL_ACOND), 'Captura_acondicionado_2026.xlsx');
    console.log('   ' + r.slice(0, 700));
    ok(/REPORTE REFILADO 3,30\d · REPORTE PEGADO 1,79\d · REPORTE REVISADO 3,03\d · REPORTE CORTE 1,01\d/.test(r), 'el archivo real: renglones por pestaña');
    const est = await importar(p);
    console.log('   ' + est + ` (${Math.round((Date.now() - t0) / 1000)} s)`);
    const a = await arbol(p);
    let n = 0, doce = 0, rep = 0, kg = 0, est2 = 0, sinTipo = 0;
    Object.values(a.prod.reportes).forEach(m => Object.values(m).forEach(x => { if(!esA(x.area)) return; rep++; n += Object.keys(x.tramos).length; if(x.jornada === 12) doce++; }));
    Object.values(a.prod.resumen).forEach(m => Object.values(m).forEach(x => { if(x.mermaUnidad === 'kg'){ kg++; if(x.mermaEst) est2++; } }));
    function esA(ar){ return ['REFILADO', 'PEGADO', 'REVISADO', 'CORTE'].includes(ar); }
    ok(n > 9000 && /Listo/.test(est), `renglones importados: ${n} en ${rep} turnos`);
    ok(doce > 300, `turnos de 12 horas: ${doce}`);
    ok(est2 / kg > 0.85, `turnos en kg con merma estimada: ${est2} de ${kg}`);
    const ref = [].concat(...Object.values(a.prod.resumen).map(m => Object.values(m))).filter(x => x.area === 'REFILADO' && x.ind && x.ind.mermaPct != null);
    const L = ref.reduce((s, x) => s + x.L, 0), M = ref.reduce((s, x) => s + x.merma, 0);
    console.log(`   refilado 2026: merma ${(100 * M / L).toFixed(2)}% de ${Math.round(L).toLocaleString()} m`);
    ok(ref.length > 1000, 'refilado con merma evaluada: ' + ref.length + ' turnos');
    await p.close();
  }

  await b.close();
  console.log(`\nimportar acondicionado: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
