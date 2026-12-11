// Rechazos de Calidad en el tablero (SPEC-014, v1.9.0): lo que Calidad captura en
// Merma → «Rechazos registrados» (cal/merma2) se ve en el tablero y en los reportes.
//   NODE_PATH=$(npm root -g) node pruebas/calidad.test.js
// Requiere chart.js@4.4.7 instalado (npm i chart.js@4.4.7) para las gráficas.
const {abrir, txt, chromium, baseConCatalogos, CALIDAD} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const HOY = new Date(2026, 11, 9, 10).getTime();   // miércoles 9 de diciembre, 10:00
const solo = s => String(s).replace(/\s+/g, ' ').trim();

/* ── Producción: tres turnos de diciembre y uno del año pasado ── */
const NOMBRES = {489: 'ADRIAN GUADALUPE SOSA BAUTISTA', 490: 'BERTA LUNA'};
const rs = (fecha, maquina, turno, L, op, sup) => {
  const area = /^FL/.test(maquina) ? 'FLEXO' : 'ROTO', M = 480, P = 120, objProd = L;
  return {area, maquina, fecha, turno, estado: 'cerrado', origen: 'app', L, M, P, merma: L * .03, objProd, arrDesc: 0, cambios: [60],
    supervisorNomina: sup, supervisorNombre: sup === '1237' ? 'CABRERA MARTINEZ RICARDO' : 'LOPEZ RUIZ SAMUEL',
    paros: {p_cambio_trabajo: 60}, ind: {vel: L / (M - P), disp: (M - P) / M, prod: 1, mermaPct: .03, objVel: 95, objDisp: .55, objMerma: .05, cambioMax: 60, objCambio: 90},
    fuera: [], causa: null,
    operadores: {[op]: {nomina: op, nombre: NOMBRES[op], tramos: 1, L, M, P, objProd, merma: L * .03, arrDesc: 0, cambios: [60], paros: {p_cambio_trabajo: 60}, ops: ['52' + turno]}}};
};
function base(){
  const resumen = {'2026-12': {}, '2025-12': {}};
  const pon = r => { resumen[r.fecha.slice(0, 7)][`${r.fecha}_${r.maquina}_${r.turno}`] = r; };
  pon(rs('2026-12-07', 'FL1', 1, 20000, '489', '1237'));
  pon(rs('2026-12-07', 'FL1', 2, 30000, '490', '1237'));
  pon(rs('2026-12-07', 'RT7', 1, 27200, '489', '2432'));
  pon(rs('2025-12-08', 'FL1', 1, 10000, '489', '1237'));
  return baseConCatalogos({resumen});
}

/* ── Calidad: Merma → «Rechazos registrados» ── */
const merma2 = {
  // Se cuenta en la máquina que genera (FL1), no en la de inspección; lo condicionado no cuenta
  '2026-12-07_a1': {folio: 'R-001', ordenProduccion: '52001', maquina: 'REV1', maquinaGenera: 'FL1', fecha: '2026-12-07', turno: 'Matutino',
    operadorNomina: '489', operadorNombre: 'ADRIAN SOSA', supervisorNomina: '1237', supervisorNombre: 'CABRERA MARTINEZ RICARDO',
    defectos: [{defecto: 'Registro', metros: 300, bobinas: 2, condicion: 'rechazo'}, {defecto: 'Manchas', metros: 100, condicion: 'condicionado'}],
    metrosTotal: 300, metrosCondicionados: 100, origen: 'formulario'},
  // Sin máquina que genera: la de inspección. Defectos como objeto y nómina con espacio
  '2026-12-08_a2': {folio: 'R-002', ordenProduccion: '52002', maquina: 'RT7', fecha: '2026-12-08', turno: 'Vespertino',
    operadorNomina: '489 ', supervisorNomina: '2432', defectos: {0: {defecto: 'Registro', metros: 200}}, metrosTotal: 200},
  // En una máquina que no captura Producción: no se suma, se avisa
  '2026-12-08_a3': {folio: 'R-003', ordenProduccion: '52003', maquina: 'PEG1', maquinaGenera: 'PEG1', fecha: '2026-12-08', turno: 'Matutino',
    operadorNomina: '777', operadorNombre: 'PEREZ JUAN', supervisorNomina: '1237', defectos: [{defecto: 'Pegado', metros: 600}], metrosTotal: 600},
  // Fuera del periodo
  '2026-09-30_x': {folio: 'R-000', maquina: 'FL1', fecha: '2026-09-30', operadorNomina: '489', defectos: [{defecto: 'Registro', metros: 9999}]},
  // Solo condicionado: no es rechazo, pero sí se dice cuánto fue
  '2026-12-08_c1': {folio: 'R-C1', maquina: 'FL1', fecha: '2026-12-08', operadorNomina: '490', supervisorNomina: '1237', defectos: [{defecto: 'Tono', metros: 40, condicion: 'condicionado'}]},
  // Año anterior (comparación)
  '2025-12-08_y': {folio: 'R-900', maquina: 'FL1', fecha: '2025-12-08', operadorNomina: '489', defectos: [{defecto: 'Registro', metros: 100}]},
  // De antes de la v1.8.0 de Calidad: clave de push y un solo defecto
  '-Nviejo1': {folio: 'R-V1', maquina: 'FL1', fecha: '2026-12-07', operadorNomina: '490', supervisorNomina: '1237', defecto: 'Arrugas', metros: 150, bobinas: 1},
  '-Nviejo2': {folio: 'R-V2', maquina: 'FL1', fecha: '2025-06-10', operadorNomina: '490', defecto: 'Arrugas', metros: 777}
};
const calidad = {cal: Object.assign({}, CALIDAD.cal, {merma2})};

const kpi = (p, k) => txt(p, `[data-kpi="${k}"]`);
const listo = p => p.waitForFunction(() => /Actualizado/.test(document.getElementById('tb-estado').textContent) && !document.getElementById('pg-tablero').classList.contains('cargando'));
const grafica = (p, c) => p.evaluate(c => { const g = window.Chart && Chart.getChart(document.getElementById(c)); return g ? {etiquetas: g.data.labels, datos: g.data.datasets.map(d => d.data)} : null; }, c);
const tabla = (p, sel) => p.$$eval(sel + ' tr', trs => trs.slice(1).map(tr => [...tr.cells].map(td => td.textContent.replace(/\s+/g, ' ').trim())));
const filtra = async (p, sel, v) => { await p.selectOption(sel, v); await listo(p); };

(async () => {
  const b = await chromium.launch();
  {
    const p = await abrir(b, '2058', {fecha: HOY, db: base(), calidad});
    // Cómo se lee un rechazo
    const r = await p.evaluate(() => [rechazoDe('k', {fecha: '2026-12-07', maquina: 'REV1', maquinaGenera: 'fl1', operadorNomina: '489|', defectos: [{defecto: 'A', metros: 10}, {defecto: 'B', metros: 5, condicion: 'condicionado'}]}),
      rechazoDe('k', {fecha: '2026-12-07', maquina: 'LAM', defecto: 'C', metros: 7}), rechazoDe('k', {maquina: 'FL1'})]);
    ok(r[0].maquina === 'FL1' && r[0].operador === '489' && r[0].metros === 10 && r[0].condicionados === 5 && r[0].defectos.length === 1,
      'un rechazo: máquina que genera, nómina limpia, solo lo rechazado (lo condicionado aparte)');
    ok(r[1].maquina === 'LAM1' && r[1].metros === 7 && r[1].defectos[0].defecto === 'C', 'los de un solo defecto (Calidad anterior) y las claves del Excel (LAM → LAM1)');
    ok(r[2] === null, 'sin fecha no se cuenta');

    await p.click('#nav button:has-text("Tablero")'); await listo(p);
    const lect = await p.evaluate(() => window.__lecturas.calidad);
    const t = solo(await kpi(p, 'rechazo'));
    ok(/Rechazo de calidad/.test(t) && /650 m/.test(t) && /0\.84% de lo producido/.test(t) && /3 folios/.test(t),
      'tarjeta: 650 m rechazados en máquinas de Producción contra 77,200 m producidos (0.84%), 3 folios del periodo: ' + t);
    ok(/año anterior 1%/.test(t), 'y el año anterior (100 m de 10,000): ' + t);
    ok(!/9,999|777 m|1,250/.test(t), 'no entra lo de fuera del periodo, lo viejo de otro mes ni lo de pegado');
    ok(/3 folios · 650 m rechazados · 0\.84% de lo producido/.test(await txt(p, '#tb-cal-nota')), 'la tarjeta grande dice lo mismo');
    const ops = await tabla(p, '#tb-cal-tabla');
    ok(ops.length === 2 && /ADRIAN GUADALUPE SOSA BAUTISTA · 489/.test(ops[0][0]) && ops[0][1] === '2' && ops[0][2] === '500' && ops[0][3] === '47,200' && ops[0][4] === '1.06%' && ops[0][5] === 'Registro',
      'por operador: su nómina junta sus folios (con espacio o sin él), con lo que produjo y su defecto principal: ' + JSON.stringify(ops[0]));
    ok(/BERTA LUNA · 490/.test(ops[1][0]) && ops[1][2] === '150' && ops[1][4] === '0.5%', 'el rechazo viejo (un solo defecto) cuenta: ' + JSON.stringify(ops[1]));
    const nota = solo(await txt(p, '#tb-cal-cuerpo .nota'));
    ok(/condicionado \(140 m\) no cuenta/.test(nota) && /1 folio \(600 m\) en máquinas que no captura Producción: PEG1/.test(nota) && /Claves del Excel y de Calidad/.test(nota),
      'aclara lo condicionado y avisa lo de otras máquinas (con dónde ligar una clave): ' + nota);
    const g1 = await grafica(p, 'tb-cal1'), g2 = await grafica(p, 'tb-cal2');
    ok(g1 && JSON.stringify(g1.datos[0]) === '[500,150]', 'gráfica por operador');
    ok(g2 && JSON.stringify(g2.etiquetas) === '["Registro","Arrugas"]' && JSON.stringify(g2.datos[0]) === '[500,150]', 'y por defecto, sin lo condicionado (Manchas)');
    const maqs = await tabla(p, '#tb-maq-tabla');
    const fl1 = maqs.find(x => x[0] === 'FL1'), rt7 = maqs.find(x => x[0] === 'RT7');
    ok(fl1 && /^0\.9% 450 m$/.test(fl1[9]) && rt7 && /^0\.74% 200 m$/.test(rt7[9]), 'por máquina, su rechazo de calidad: ' + (fl1 || [])[9] + ' / ' + (rt7 || [])[9]);

    // Tendencia del rechazo
    await p.click('#tb-inds [data-ind="rechazo"]');
    await p.waitForFunction(() => /Rechazo/.test(document.getElementById('tb-tend-nota').textContent + document.querySelector('#tb-inds .on').textContent));
    const gt = await grafica(p, 'tb-tend'), ult = gt ? gt.datos.map(d => d[d.length - 1]) : [];
    ok(gt && JSON.stringify(ult) === '[0.9,0.74]', 'tendencia: % de lo producido por área en la semana (Flexo 450/50,000; Roto 200/27,200): ' + JSON.stringify(ult));
    ok(!/Objetivo/.test(await p.$eval('#tb-tend-tabla', e => e.textContent)), 'sin objetivo inventado');
    const gm = await grafica(p, 'tb-maqs');
    ok(gm && JSON.stringify(gm.etiquetas) === '["FL1","RT7"]' && JSON.stringify(gm.datos[0]) === '[0.9,0.74]', 'gráfica por máquina con el rechazo');
    await p.click('#tb-inds [data-ind="metros"]');

    // Filtros
    await filtra(p, '#tb-maq', 'FL1');
    ok(/450 m/.test(await kpi(p, 'rechazo')) && /0\.9% de lo producido/.test(await kpi(p, 'rechazo')) && /2 folios/.test(await kpi(p, 'rechazo')), 'filtro de máquina: solo FL1 (la que genera)');
    ok(JSON.stringify((await tabla(p, '#tb-cal-tabla')).map(x => x[2])) === '["300","150"]', 'y sus operadores');
    await filtra(p, '#tb-maq', '');
    await filtra(p, '#tb-area', 'ROTO');
    ok(/200 m/.test(await kpi(p, 'rechazo')) && /1 folio\b/.test(await kpi(p, 'rechazo')) && !/año anterior/.test(await kpi(p, 'rechazo')),
      'filtro de área: lo de Roto (sin folios el año anterior no se compara)');
    await filtra(p, '#tb-area', '');
    await filtra(p, '#tb-op', '489');
    const o = solo(await kpi(p, 'rechazo'));
    ok(/500 m/.test(o) && /1\.06% de lo producido/.test(o) && /2 folios/.test(o), 'filtro de operador: sus rechazos contra lo que él produjo: ' + o);
    const om = await tabla(p, '#tb-cal-tabla');
    ok(/Máquina que genera/.test(await p.$eval('#tb-cal-tabla tr', e => e.textContent)) && JSON.stringify(om.map(x => x[0] + ':' + x[2] + ':' + x[4])) === '["FL1:300:1.5%","RT7:200:0.74%"]',
      'con un operador, la tabla va por máquina que genera: ' + JSON.stringify(om));

    // Reporte del operador
    await p.evaluate(() => { window.print = () => { window.__impreso = (window.__impreso || 0) + 1; }; });
    await p.click('#tb-rep'); await p.waitForFunction(() => window.__impreso === 1);
    const fila = solo(await p.$eval('#impresion .ri-t tbody', tb => [...tb.rows].find(r => /Rechazo de calidad/.test(r.textContent)).textContent));
    ok(/1\.06%/.test(fila) && /500 m en 2 folios/.test(fila) && /0\.84%/.test(fila), 'reporte: rechazo de calidad junto a los indicadores, con la planta en sus máquinas: ' + fila);
    const folios = await tabla(p, '#impresion .ri-rech');
    ok(folios.length === 2 && folios[0][1] === 'R-002' && folios[0][3] === 'RT7' && folios[1][1] === 'R-001' && folios[1][3] === 'FL1' && folios[1][4] === 'Registro' && folios[1][5] === '300',
      'y sus folios, del más reciente: ' + JSON.stringify(folios));
    ok(/Defectos principales: Registro 500 m/.test(solo(await txt(p, '#impresion .ri-rech + .ri-nota'))), 'con el defecto principal');
    await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    ok(lect >= 1 && await p.evaluate(() => window.__lecturas.calidad) === lect, 'Calidad se lee al abrir el tablero, no en cada filtro');
    ok(/Rechazo de calidad:.*÷ metros producidos/.test(solo(await txt(p, '[data-formula-rechazo]'))), '«Cómo se calcula» explica el rechazo de calidad');
    await p.close();
  }
  {
    // «Mi reporte» del supervisor: los rechazos con su nómina
    const s = await abrir(b, '1237', {fecha: HOY, db: base(), calidad});
    await s.click('#nav button:has-text("Tablero")'); await listo(s);
    ok(/650 m/.test(await kpi(s, 'rechazo')), 'el supervisor ve la tarjeta');
    await s.evaluate(() => { window.print = () => { window.__impreso = (window.__impreso || 0) + 1; }; });
    await s.click('#tb-mio'); await s.waitForFunction(() => window.__impreso === 1);
    const fila = solo(await s.$eval('#impresion .ri-t tbody', tb => [...tb.rows].find(r => /Rechazo de calidad/.test(r.textContent)).textContent));
    ok(/0\.9%/.test(fila) && /450 m en 2 folios/.test(fila), 'su rechazo: 450 m de FL1 contra 50,000 m (lo de pegado no): ' + fila);
    const folios = await tabla(s, '#impresion .ri-rech');
    ok(folios.length === 2 && /Operador/.test(await s.$eval('#impresion .ri-rech tr', e => e.textContent))
       && JSON.stringify(folios.map(x => x[1] + ':' + x[4])) === '["R-V1:BERTA LUNA","R-001:ADRIAN GUADALUPE SOSA BAUTISTA"]',
      'sus folios con el operador (mismo día: folio mayor primero): ' + JSON.stringify(folios.map(x => x[1] + ':' + x[4])));
    ok(!folios.some(x => x[1] === 'R-002'), 'no entra el de otro supervisor');
    const ops = await tabla(s, '#impresion .ri-ops');
    const a = ops.find(x => /ADRIAN/.test(x[0])), bl = ops.find(x => /BERTA/.test(x[0]));
    ok(a && a[8] === '300 m' && bl && bl[8] === '150 m', 'en «Sus operadores», el rechazo de cada uno: ' + JSON.stringify([a && a[8], bl && bl[8]]));
    await s.close();
  }
  {
    // Si Calidad no responde, el tablero sigue
    const p = await abrir(b, '2058', {fecha: HOY, db: base(), calidad, calidadCaida: true});
    await p.click('#nav button:has-text("Tablero")'); await listo(p);
    ok(/77,200 m/.test(await kpi(p, 'produccion')) && /no se pudo leer Calidad/.test(await kpi(p, 'rechazo')), 'sin Calidad: lo demás sí, y la tarjeta lo dice');
    ok(/No se pudieron leer los rechazos de Calidad/.test(await txt(p, '#tb-cal-cuerpo')), 'y la tarjeta grande avisa');
    const maqs = await tabla(p, '#tb-maq-tabla');
    ok(maqs.every(x => x[9] === '—'), 'por máquina: sin dato, no 0%');
    await p.close();
  }
  {
    // Consulta también lo ve
    const c = await abrir(b, '900', {fecha: HOY, db: base(), calidad});
    await c.click('#nav button:has-text("Tablero")'); await listo(c);
    ok(/650 m/.test(await kpi(c, 'rechazo')), 'consulta ve los rechazos de calidad');
    await c.close();
  }
  await b.close();
  console.log(`\ncalidad: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
