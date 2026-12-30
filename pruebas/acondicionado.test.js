// Acondicionado (SPEC-020): refilado, pegado, revisado y corte en la captura.
//   NODE_PATH=$(npm root -g) node pruebas/acondicionado.test.js
const {abrir, espera, txt, arbol, chromium, baseConCatalogos, PADRON, MANTO, CALIDAD, SEMILLA, llenarOP, concepto, verOP, irAPaso, aAnalisis, pasoActual, abrirSelector} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const HOY = new Date(2026, 11, 9, 10, 0).getTime();            // miércoles 9 dic 2026
const solo = s => String(s || '').replace(/\s+/g, ' ').trim();

Object.assign(PADRON, {
  '3101': {nombreCompleto: 'OPERADORA DE PRUEBA UNO', estatus: 'ACTIVO', puesto: 'PEGADOR', apps: []},
  '3103': {nombreCompleto: 'OPERADORA DE PRUEBA TRES', estatus: 'ACTIVO', puesto: 'CORTADOR', apps: []},
  '3104': {nombreCompleto: 'OPERADOR DE PRUEBA CUATRO', estatus: 'ACTIVO', puesto: 'REFILADOR', apps: []}});
const mq = (clave, familia) => ({id: 'mq' + clave, clave, nombre: clave, familia, descripcion: familia + ' ' + clave, naves: ['A1'], activo: true});
const manto = JSON.parse(JSON.stringify(MANTO));
manto.manto_db.maquinas = manto.manto_db.maquinas.filter(m => m.clave !== 'REF1').concat(
  ['REF1', 'REF2', 'REF3'].map(k => mq(k, 'Refilado')), ['PEG1', 'PEG2', 'PEG3'].map(k => mq(k, 'Pegado')),
  ['REV1', 'REV2'].map(k => mq(k, 'Revisión')), ['COR1', 'COR2', 'COR3'].map(k => mq(k, 'Corte')));
const calidad = JSON.parse(JSON.stringify(CALIDAD));
Object.assign(calidad.cal.etiquetas, {
  '30110': {Etiq: '30110', Nombre_etiq: 'MANGA DE PRUEBA', Cliente: 'X', Tipo: 'M', Med_des: 21.5, Med_eje: 12, Repeticiones: 4, Sustrato1: 'PETG40H', Sustrato2: '       ', Estatus: 'ACTIVA'},
  '29678': {Etiq: '29678', Nombre_etiq: 'BANDA DE PRUEBA', Cliente: 'X', Tipo: 'M', Med_des: 4.76, Med_eje: 6.2, Repeticiones: 8, Sustrato1: 'PETG240', Estatus: 'ACTIVA'},
  '30999': {Etiq: '30999', Nombre_etiq: 'SIN MEDIDAS', Cliente: 'X', Tipo: 'M', Sustrato1: 'BOPBL25', Estatus: 'ACTIVA'}});
function base(extra){
  const db = baseConCatalogos(extra);
  SEMILLA.ACOND.forEach(a => { db.prod.catalogos.areas[a].activa = true; });
  return db;
}
const opciones = (db, fecha) => ({fecha: fecha || HOY, db, manto, calidad});

// SPEC-021: paso 1 los datos de la OP; paso 2 sus paros y merma, uno por ventana
async function llenar(p, tid, d){
  await llenarOP(p, tid, d); await espera(p, 300);
  for(const [tipo, id, v, det] of (d.conceptos || [])) await concepto(p, tid, tipo, id, v, det);
  await espera(p, 200);
}
const tramos = p => p.$$eval('.tramo', x => x.map(e => e.id.replace('tr-', '')));
// Turno «1/12»: el turno 1 con jornada de 12 horas (se cambia en el encabezado del reporte si la app propuso otra)
const jornadaDe = p => p.evaluate(() => REP && REP.data && +REP.data.jornada === 12 ? 12 : 8);
async function abrirRep(p, area, maq, fecha, turno){
  const [t, j] = String(turno).split('/');
  await abrirSelector(p, area, maq, fecha, t);
  if(t !== '3' && (j === '12') !== (await jornadaDe(p) === 12)){ await p.click('[data-c="jornada"]'); await espera(p, 300); }
}
const enProd = async p => { if(await pasoActual(p) !== 'prod') await irAPaso(p, 'prod'); };
const errores = async p => { await enProd(p); return p.$eval('#cap-tramos', e => [...e.querySelectorAll('.errores')].map(x => x.textContent).join(' ').replace(/\s+/g, ' ').trim()); };
const resumenAcond = async (p, tid) => { await verOP(p, tid, 'merma'); return solo(await txt(p, '#ar-' + tid)); };
const analisis = async p => { await aAnalisis(p); return solo(await txt(p, '.an-res')); };

(async () => {
  const b = await chromium.launch();

  // ── 1. Cálculo ──
  {
    const p = await abrir(b, '1237', opciones(base()));
    const r = await p.evaluate(() => ({
      c3: Calculo.cumplimiento({sinMerma: true, objVel: 100, objDisp: .5, objProd: 1000, vel: 50, disp: .6, prod: .475}),
      c4: Calculo.cumplimiento({objVel: 100, objDisp: .5, objProd: 1000, vel: 50, disp: .6, prod: .475, mermaPct: .02, objMerma: .01}),
      f12: Calculo.fueraDeTurno(1, '06:00', '18:00', 12), f8: Calculo.fueraDeTurno(1, '06:00', '18:00'),
      n12: Calculo.fueraDeTurno(2, '18:00', '05:50', 12), n12mal: Calculo.fueraDeTurno(2, '14:00', '21:30', 12),
      g: gramajeDe('PETG40H'), g240: gramajeDe('PETG240'), gpvc: gramajeDe('PVC35RS'), gbop: gramajeDe('BOPBL25'),
      mpk: metrosPorKg({sustratos: ['PETG40H'], eje: 12}), mpkSin: metrosPorKg({sustratos: ['BOPBL25'], eje: 12}),
      u: [unidadMermaEn('PEGADO', '2026-12-13'), unidadMermaEn('REFILADO', '2026-12-13'), unidadMermaEn('FLEXO', '2026-12-13')],
      corte: metrosDe({cantidad: 36800, desarrollo: 4.76}, 'CORTE'), corteMano: metrosDe({cantidad: 1000, desarrolloManual: 5}, 'CORTE'),
      orden: conceptosDe('PEGADO', 'paro').slice(0, 3).map(x => x[0])}));
    ok(Math.abs(r.c3 - (1 + .5 + .5) / 3) < 1e-9 && Math.abs(r.c4 - (1 + .5 + .5 + .5) / 4) < 1e-9, 'cumplimiento: con la merma en kg sale de tres indicadores');
    ok(r.f12 === null && /fuera del turno 1, que es de 06:00 a 14:00/.test(r.f8), 'turno 1 de 12 horas acepta 06:00 a 18:00; el de 8 no');
    ok(r.n12 === null && /fuera del turno 2, que es de 18:00 a 06:00/.test(r.n12mal), 'turno 2 de 12 horas: 18:00 a 06:00 cruzando la medianoche');
    ok(Math.abs(r.g - 52) < 1e-9 && Math.abs(r.g240 - 52) < 1e-9 && Math.abs(r.gpvc - 48.3) < 1e-9 && r.gbop === null,
      'gramaje = micras × densidad (PETG240 se toma como 40 micras; BOPP sin densidad no se estima)');
    ok(Math.abs(r.mpk - 1000 / (52 * .12)) < 1e-9 && r.mpkSin === null, 'PETG de 40 micras con 12 cm de eje: ' + r.mpk.toFixed(1) + ' m por kg');
    ok(JSON.stringify(r.u) === '["kg","metros","metros"]', 'unidad de merma: pegado en kg, refilado e impresión en metros');
    ok(Math.abs(r.corte - 1751.68) < 1e-6 && r.corteMano === 50, 'corte: piezas × desarrollo ÷ 100 (de la galería o escrito a mano)');
    ok(JSON.stringify(r.orden) === '["p_autorizacion_calidad","p_cambio_trabajo","p_aporte_adhesivo"]', 'pegado: los paros en el orden en que más se usaron en su Excel');
    await p.close();
  }

  // ── 2. Pegado: merma en kg, estimada en metros, de otro proceso aparte ──
  {
    const p = await abrir(b, '1237', opciones(base()));
    await p.click('#nav button:has-text("Captura")').catch(() => {}); await espera(p, 300);
    await abrirRep(p, 'PEGADO', 'PEG2', '2026-12-08', '1');
    ok(/jornada de 8 h · 06:00 a 14:00/.test(solo(await txt(p, '.rp-cab'))) && /Cambiar a 12 h/.test(await txt(p, '[data-c="jornada"]')), 'acondicionado: la jornada de 8 o 12 horas se elige en el reporte');
    const [tid] = await tramos(p);
    await llenar(p, tid, {operadorNomina: '3101', inicio: '06:00', fin: '14:00', op: '53107', etiqueta: '30110', cantidad: 52042,
      conceptos: [['paros', 'p_autorizacion_calidad', 70, {motivo_calidad: 'Espera de auditor'}], ['paros', 'p_cambio_trabajo', 10], ['paros', 'p_comedor', 30],
                  ['merma', 'm_cambio_cinta', 8], ['merma', 'm_arranque', 0.7], ['merma', 'm_mal_refilado', 1.6]]});
    await enProd(p);
    ok(/Metros pegados/.test(await txt(p, '#cap-tramos')), 'pegado captura «Metros pegados»');
    await verOP(p, tid, 'merma');
    ok(/Merma · 10\.3 kg/.test(await txt(p, '.tabs2')) && /Se pesa en kilos/.test(await txt(p, '.p2')), 'la merma se pide en kilos: ' + solo(await txt(p, '.tabs2')));
    const res = await resumenAcond(p, tid);
    const est = 8.7 * 1000 / (52 * .12);
    ok(new RegExp(`De pegado: 8\\.7 kg ≈ ${Math.round(est).toLocaleString('en-US')} m estimados \\(2\\.68% de lo producido\\), sin evaluar`).test(res), 'estimada en metros con el sustrato y el eje: ' + res);
    ok(/de otro proceso \(no cuenta aquí\): refilado 1\.6 kg/.test(res), 'el mal refilado se le carga a refilado');
    const bar = await analisis(p);
    ok(!/Merma\s*Objetivo/.test(bar) && /merma estimada ≈ 2\.68% · sin evaluar/.test(bar), 'análisis: sin merma evaluada, con la estimada: ' + bar);
    // velocidad 52042/370, disponibilidad 370/450 (comedor no cuenta) contra 74.4%, productividad 52042/(350×450×0.744)
    const vel = 52042 / 370, objProd = 350 * 450 * (125000 / (350 * 480)), cumpl = (1 + Math.min(1, (52042 / objProd) / .95) + vel / 350) / 3;
    const cTurno = await p.evaluate(() => REP.calc.turno.cumplimiento);
    ok(Math.abs(cTurno - cumpl) < 1e-9, `cumplimiento de tres indicadores (${(cumpl * 100).toFixed(1)}%): ` + cTurno);
    ok(!(await p.evaluate(() => REP.calc.fuera.some(f => f.id === 'merma'))), 'la merma en kg no cuenta como incumplida');
    await espera(p, 400);
    const a = await arbol(p), id = '2026-12-08_PEG2_1';
    const rep = a.prod.reportes['2026-12'][id], rs = a.prod.resumen['2026-12'][id];
    const t = Object.values(rep.tramos)[0];
    ok(rep.mermaUnidad === 'kg' && rep.jornada === 8 && t.eje === 12 && JSON.stringify(Object.values(t.sustratos || {})) === '["PETG40H"]', 'el reporte guarda unidad, jornada, eje y sustrato de la galería: '
      + JSON.stringify({u: rep.mermaUnidad, j: rep.jornada, eje: t.eje, su: t.sustratos}));
    ok(rs.mermaUnidad === 'kg' && Math.abs(rs.mermaKg - 8.7) < 1e-9 && rs.mermaEst && rs.mermaEst.m === Math.round(est) && rs.mermaEst.L === 52042
       && rs.mermaPrevia && Math.abs(rs.mermaPrevia.REFILADO - 1.6) < 1e-9 && rs.merma === 0 && rs.ind.mermaPct == null && rs.jornada === 8,
      'resumen: kilos, estimada, la de otro proceso aparte, sin merma evaluada: ' + JSON.stringify({kg: rs.mermaKg, est: rs.mermaEst, prev: rs.mermaPrevia, m: rs.merma}));
    ok(Math.abs(rs.ind.cumplimiento - cumpl) < 1e-6, 'resumen: el cumplimiento de tres indicadores');
    const op = a.prod.ops['53107_PEG2'];
    ok(op && Object.values(op.t)[0].merma === 0 && Object.values(op.t)[0].cant === 52042, 'la OP no suma los kilos como metros');
    await p.close();
  }

  // ── 3. Turnos de 12 horas ──
  {
    const p = await abrir(b, '1237', opciones(base()));
    await p.click('#nav button:has-text("Captura")').catch(() => {}); await espera(p, 300);
    await abrirRep(p, 'PEGADO', 'PEG1', '2026-12-08', '1/12');
    ok(/jornada de 12 h · 06:00 a 18:00/.test(solo(await txt(p, '.rp-cab'))), 'el reporte dice su jornada');
    const [tid] = await tramos(p);
    ok(await p.inputValue(`[data-t="${tid}"][data-f="fin"]`) === '18:00', 'la OP en blanco trae el horario de 12 horas');
    await p.click('[data-c="jornada"]'); await espera(p, 300);
    ok(await p.inputValue(`[data-t="${tid}"][data-f="fin"]`) === '14:00', 'en blanco, al cambiar a 8 horas el horario propuesto cambia con el turno');
    await p.click('[data-c="jornada"]'); await espera(p, 300);
    await llenar(p, tid, {operadorNomina: '3101', inicio: '06:00', fin: '18:00', op: '53300', etiqueta: '30110', cantidad: 70000, conceptos: [['paros', 'p_comedor', 30]]});
    ok(!/fuera del turno/.test(await errores(p)), 'de 06:00 a 18:00 cabe en el turno 1 de 12 horas');
    await p.click('[data-c="jornada"]'); await espera(p, 300);
    ok(/fuera del turno 1, que es de 06:00 a 14:00/.test(await errores(p)) && /jornada de 8 h/.test(await txt(p, '.rp-cab')), 'cambiado a 8 horas, lo capturado no se mueve y avisa que 18:00 queda fuera');
    await p.click('[data-c="jornada"]'); await espera(p, 300);
    await p.evaluate(() => guardar('borrador', {silencioso: true})); await espera(p, 600);
    let a = await arbol(p);
    ok(a.prod.reportes['2026-12']['2026-12-08_PEG1_1'].jornada === 12 && a.prod.resumen['2026-12']['2026-12-08_PEG1_1'].jornada === 12, 'se guarda la jornada de 12 horas');
    // Al día siguiente la app propone 12 horas para esa máquina
    await abrirSelector(p, 'PEGADO', 'PEG1', '2026-12-09', 2);
    ok(await jornadaDe(p) === 12 && /jornada de 12 h · 18:00 a 06:00/.test(solo(await txt(p, '.rp-cab'))), 'propone la jornada del día hábil anterior: ' + await jornadaDe(p));
    await abrirSelector(p, 'PEGADO', 'PEG2', '2026-12-09', 2);
    ok(await jornadaDe(p) === 8, 'otra máquina que trabajó de 8 horas: 8 horas');
    await abrirSelector(p, 'PEGADO', 'PEG1', '2026-12-12', 2);
    ok(await jornadaDe(p) === 8, 'el sábado se propone de 8 horas');
    await abrirRep(p, 'PEGADO', 'PEG1', '2026-12-09', '2/12');
    const [t2] = await tramos(p);
    await llenar(p, t2, {operadorNomina: '3101', inicio: '18:00', fin: '05:50', op: '53301', etiqueta: '30110', cantidad: 60000});
    ok(!/fuera del turno/.test(await errores(p)) && (await txt(p, '#min-' + t2)) === '710 min', 'turno 2 de 12 horas: 18:00 a 05:50 son 710 minutos');
    await p.close();
  }

  // ── 4. Corte: piezas a metros ──
  {
    const p = await abrir(b, '1237', opciones(base()));
    await p.click('#nav button:has-text("Captura")').catch(() => {}); await espera(p, 300);
    await abrirRep(p, 'CORTE', 'COR1', '2026-12-08', '1');
    const [tid] = await tramos(p);
    await llenar(p, tid, {operadorNomina: '3103', inicio: '06:00', fin: '13:50', op: '53197', etiqueta: '29678', cantidad: 36800,
      conceptos: [['paros', 'p_reajustes', 120], ['paros', 'p_comedor', 30], ['merma', 'm_cambio_cinta', 0.91], ['merma', 'm_falla_adhesivo', 5]]});
    await enProd(p);
    ok(/Piezas cortadas/.test(await txt(p, '#cap-tramos')) && /= 1,752 m \(desarrollo 4\.76 cm\)/.test(await txt(p, '#am-' + tid)), 'corte: 36,800 piezas = 1,752 m con el desarrollo de la galería');
    ok(/de otro proceso \(no cuenta aquí\): pegado 5 kg/.test(await resumenAcond(p, tid)), 'la falla de adhesivo se le carga a pegado');
    ok(/sobre 1,752 m producidos/.test(solo(await txt(p, '.p2'))), 'la merma se compara contra los metros');
    await enProd(p);
    await p.click('text=+ Corrió otra OP en este turno'); await espera(p, 300);
    const t2 = (await tramos(p))[1];
    await llenar(p, t2, {operadorNomina: '3103', inicio: '13:50', fin: '14:00', op: '53198', etiqueta: '30999', cantidad: 1000});
    ok(!!(await p.$(`#des-${t2} [data-f="desarrolloManual"]`)), 'la etiqueta sin desarrollo en la galería lo pide');
    await p.fill(`#des-${t2} [data-f="desarrolloManual"]`, '5'); await p.press(`#des-${t2} [data-f="desarrolloManual"]`, 'Tab'); await espera(p, 200);
    ok(/= 50 m \(desarrollo 5 cm, escrito a mano\)/.test(await txt(p, '#am-' + t2)), 'con el desarrollo escrito: 1,000 piezas = 50 m');
    await llenar(p, t2, {conceptos: [['merma', 'm_reajuste', 0.3]]});
    ok(/no se puede estimar en metros: la galería no trae el eje/.test(await resumenAcond(p, t2)), 'sin eje en la galería dice por qué no se estima');
    ok(/Producido 1,802 m/.test(await analisis(p)), 'los indicadores van en metros');
    await p.close();
  }

  // ── 5. Refilado: merma en metros, como impresión ──
  {
    const p = await abrir(b, '1237', opciones(base()));
    await p.click('#nav button:has-text("Captura")').catch(() => {}); await espera(p, 300);
    await abrirRep(p, 'REFILADO', 'REF3', '2026-12-08', '1');
    const [tid] = await tramos(p);
    await llenar(p, tid, {operadorNomina: '3104', inicio: '06:00', fin: '11:20', op: '53101', etiqueta: '30110', cantidad: 44255,
      conceptos: [['paros', 'p_cambio_bobina', 40], ['paros', 'p_comedor', 30], ['merma', 'm_arranque', 9], ['merma', 'm_mal_refilado', 150],
                  ['merma', 'm_reajuste', 15], ['merma', 'm_registro', 40]]});
    ok(/de otro proceso \(no cuenta aquí\): impresión 40 m/.test(await resumenAcond(p, tid)), 'el registro movido se le carga a impresión');
    const bar = await analisis(p);
    ok(/Merma\s*Objetivo 0\.8% o menos\s*0\.39%/.test(bar), 'merma = conceptos ÷ metros refilados, sin lo de impresión (174 de 44,255): ' + bar);
    ok(!/estimada/.test(bar), 'en metros no hay estimación');
    await p.close();
  }

  // ── 6. Turnos por capturar: sábado de una semana de 12 horas (v1.24.0: antes en Pendientes) ──
  {
    const db = base({resumen: {'2026-12': {
      '2026-12-11_PEG1_1': {area: 'PEGADO', maquina: 'PEG1', fecha: '2026-12-11', turno: 1, estado: 'cerrado', origen: 'app', jornada: 12, tramos: 1, L: 1, M: 720, P: 0, ind: {}},
      '2026-12-11_PEG2_1': {area: 'PEGADO', maquina: 'PEG2', fecha: '2026-12-11', turno: 1, estado: 'cerrado', origen: 'app', jornada: 8, tramos: 1, L: 1, M: 480, P: 0, ind: {}}}}});
    const p = await abrir(b, '1237', opciones(db, new Date(2026, 11, 13, 10).getTime()));
    await p.click('#nav button:has-text("Captura")'); await espera(p, 300);
    const lista = async t => { await p.fill('#mt-fecha', '2026-12-12'); await p.dispatchEvent('#mt-fecha', 'change'); await p.selectOption('#mt-turno', String(t)); await espera(p, 600);
      return p.$$eval('#cap-turnos .mt-maq', x => x.map(e => e.dataset.k)); };
    const t1 = await lista(1), t2 = await lista(2);
    ok(t1.includes('PEG1') && t1.includes('PEG2') && !t2.includes('PEG1') && t2.includes('PEG2'),
      'el sábado después de un viernes de 12 horas solo espera el turno 1: ' + JSON.stringify({t1: t1.filter(k => /PEG/.test(k)), t2: t2.filter(k => /PEG/.test(k))}));
    await p.close();
  }

  // ── 7. Catálogos: cargar acondicionado sobre una base que ya tiene catálogos ──
  {
    const db = baseConCatalogos();
    const c = db.prod.catalogos, A = SEMILLA.ACOND;
    A.forEach(a => { c.areas[a] = {nombre: SEMILLA.areas[a].nombre, grupo: 'ACONDICIONADO', unidad: 'metros', campoProduccion: 'Cantidad', camposExtra: [], indicadores: {}, activa: false, orden: SEMILLA.areas[a].orden}; });
    Object.entries(c.conceptos).forEach(([id, k]) => {
      if(Object.keys(k.areas).every(a => A.includes(a))){ delete c.conceptos[id]; return; }
      A.forEach(a => { delete k.areas[a]; if(k.noRestaDisp) delete k.noRestaDisp[a]; });
      Object.keys(k.excel || {}).filter(h => /REPORTE (REFILADO|PEGADO|REVISADO|CORTE)/.test(h)).forEach(h => delete k.excel[h]);
      delete k.origen; delete k.ordenEn;
    });
    Object.keys(c.maquinas).filter(k => /^(REF|PEG|REV|COR)/.test(k)).forEach(k => delete c.maquinas[k]);
    delete c.materiales;
    c.conceptos.p_comedor.nombre = 'Comedor (editado)';
    c.maquinas.REF1 = {objetivos: {'2025-01-01': {velocidadMin: 999, disp: {1: .5, 2: .5, 3: .5}, merma: {E: .01, M: .01, A: .01}}}};
    const antes = Object.keys(c.conceptos).length;
    const p = await abrir(b, '2058', opciones(db));
    await p.click('#nav button:has-text("Catálogos")'); await espera(p, 300);
    await p.click('#cat-subnav button:has-text("Áreas")'); await espera(p, 300);
    ok(/Cargar catálogo de acondicionado/.test(await txt(p, '#cat-acond')), 'Catálogos → Áreas ofrece cargar acondicionado');
    await p.click('#cat-acond-ok'); await espera(p, 200); await p.click('#cf-si'); await espera(p, 800);
    const a = (await arbol(p)).prod.catalogos;
    ok(antes === 46 && Object.keys(a.conceptos).length === 63, `17 conceptos nuevos (${antes} → ${Object.keys(a.conceptos).length})`);
    ok(a.areas.PEGADO.mermaUnidad === 'kg' && a.areas.PEGADO.campoProduccion === 'Metros pegados' && a.areas.CORTE.aMetros === 'desarrollo' && a.areas.PEGADO.activa === false,
      'las áreas quedan configuradas y apagadas');
    ok(a.conceptos.p_comedor.nombre === 'Comedor (editado)' && a.conceptos.p_comedor.areas.PEGADO && a.conceptos.p_comedor.noRestaDisp.PEGADO,
      'un concepto editado conserva su nombre, se abre a acondicionado y no resta disponibilidad');
    ok(a.conceptos.m_def_pegado.origen.REVISADO === 'PEGADO' && a.conceptos.m_mal_refilado.origen.PEGADO === 'REFILADO' && !a.conceptos.m_mal_refilado.origen.REFILADO,
      'merma de otro proceso: defectos de pegado en revisado → pegado; mal refilado en pegado → refilado (en refilado es propio)');
    ok(!a.conceptos.p_entonacion.areas.PEGADO && a.conceptos.p_entonacion.areas.FLEXO, 'lo de impresión no cambia');
    ok(a.maquinas.REF1.objetivos['2025-01-01'].velocidadMin === 999 && a.maquinas.PEG1.objetivos['2024-01-01'].velocidadMin === 350 && a.maquinas.COR3.esquema,
      'objetivos: los que ya había se quedan, los que faltan se cargan');
    ok(a.materiales.PETG.densidad === 1.3 && a.materiales.PETG240.micras === 40 && a.acondicionado && a.acondicionado.porNomina === '2058', 'materiales y quién lo cargó');
    // Activar pegado y pasarlo a metros con fecha
    await p.click('#cat-cuerpo tr.clic:has-text("Pegado")'); await espera(p, 300);
    await p.selectOption('#ea-mu', 'metros'); await p.fill('#ea-mud', '2027-01-04'); await p.check('#ea-act'); await p.click('#ea-ok'); await espera(p, 600);
    const pe = (await arbol(p)).prod.catalogos.areas.PEGADO;
    ok(pe.activa === true && pe.mermaUnidad === 'metros' && pe.mermaMetrosDesde === '2027-01-04', 'el administrador activa el área y fija desde cuándo la merma va en metros');
    ok(await p.evaluate(() => unidadMermaEn('PEGADO', '2027-01-03') === 'kg' && unidadMermaEn('PEGADO', '2027-01-04') === 'metros'), 'antes de esa fecha sigue en kilos');
    // Materiales
    await p.click('#cat-mat button:has-text("Agregar")'); await espera(p, 200);
    await p.fill('#mt-k', 'bopbl'); await p.fill('#mt-n', 'BOPP blanco'); await p.fill('#mt-d', '0.7'); await p.click('#mt-ok'); await espera(p, 600);
    ok((await arbol(p)).prod.catalogos.materiales.BOPBL.densidad === 0.7 && await p.evaluate(() => Math.abs(gramajeDe('BOPBL25') - 17.5) < 1e-9),
      'un material nuevo (BOPBL, 0.7) ya permite estimar BOPBL25');
    await p.close();
  }

  // ── 8. Tablero: la merma en kg no entra en la merma ──
  {
    const p = await abrir(b, '2058', opciones(base()));
    const r = await p.evaluate(() => {
      const kg = Tablero.deResumen({area: 'PEGADO', maquina: 'PEG1', fecha: '2026-12-08', turno: 1, estado: 'cerrado', L: 50000, M: 480, P: 100, merma: 0, mermaUnidad: 'kg',
        objProd: 100000, arrDesc: 0, ind: {objVel: 350, objDisp: .744, objMerma: null}});
      const fl = Tablero.deResumen({area: 'FLEXO', maquina: 'FL1', fecha: '2026-12-08', turno: 1, estado: 'cerrado', L: 20000, M: 480, P: 60, merma: 400, arrDesc: 0,
        objProd: 25000, ind: {objVel: 95, objDisp: .55, objMerma: .05}});
      const solo = Tablero.agregar([kg]), juntos = Tablero.agregar([kg, fl]);
      return {soloM: solo.ind.merma.v, soloC: solo.ind.cumpl.v, juntosM: juntos.ind.merma.v};
    });
    ok(r.soloM === null && r.soloC != null && Math.abs(r.juntosM - 400 / 20000) < 1e-9, 'tablero: un turno en kg no da merma; junto con flexo, la merma es la de flexo');
    await p.close();
  }

  // ── 9. Excel: la cantidad lleva el nombre del área (v1.24.2) ──
  {
    const p = await abrir(b, '2058', opciones(base()));
    const r = await p.evaluate(async () => {
      await cargarXLSX();
      const rep = (area, maq, cant) => [`2026-12-08_${maq}_1`, {area, maquina: maq, fecha: '2026-12-08', turno: 1, estado: 'cerrado', origen: 'app', supervisorNombre: 'X',
        tramos: {a: {operadorNomina: '3104', operadorNombre: 'OP', inicio: '06:00', fin: '14:00', op: '53100', etiqueta: '30110', cantidad: cant}}}];
      const libro = construirLibro([rep('REFILADO', 'REF1', 1000), rep('PEGADO', 'PEG1', 2000), rep('REVISADO', 'REV1', 3000), rep('CORTE', 'COR1', 400), rep('FLEXO', 'FL1', 9000)], [], {});
      const h = n => { const f = XLSX.utils.sheet_to_json(libro.Sheets[n], {header: 1}); return {cols: f[0], fila: f[1]}; };
      const out = {};
      [['REPORTE REFILADO', 'Metros refilados'], ['REPORTE PEGADO', 'Metros pegados'], ['REPORTE REVISADO', 'Metros revisados'], ['REPORTE CORTE', 'Piezas cortadas'], ['REPORTE IMPRESIÓN', 'Metros impresos']]
        .forEach(([n, c]) => { const x = h(n), i = x.cols.indexOf(c); out[n] = {col: c, i, v: i >= 0 ? x.fila[i] : null, cantidad: x.cols.includes('Cantidad'), maquina: x.cols.includes('Máquina')}; });
      return out;
    });
    ok(Object.values(r).every(x => x.i >= 0 && !x.cantidad && x.maquina), 'cada pestaña lleva la cantidad con el nombre de su área (sin «Cantidad»): ' + Object.values(r).map(x => x.col + '=' + x.v).join(', '));
    ok(r['REPORTE REFILADO'].v === 1000 && r['REPORTE PEGADO'].v === 2000 && r['REPORTE REVISADO'].v === 3000 && r['REPORTE CORTE'].v === 400 && r['REPORTE IMPRESIÓN'].v === 9000, 'con el dato que se capturó');
    ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
    await p.close();
  }

  await b.close();
  console.log(`\nacondicionado: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
