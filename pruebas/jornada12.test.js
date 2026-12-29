// Jornadas de 12 h (SPEC-022, v1.20.0): tiempo del turno sin OP, «Mi jornada» en
// Turnos por capturar, el turno que continúa otro supervisor y «¿Dónde se pierde
// la productividad?», con Firebase simulado y las reglas reales.
//   NODE_PATH=$(npm root -g) node pruebas/jornada12.test.js
const {abrir, espera, txt, arbol, chromium, baseConCatalogos, abrirSelector, llenarOP, aAnalisis, cerrarTurnoCon, pasoActual} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const LUNES_17 = new Date(2026, 11, 21, 17, 0).getTime();       // lunes 21 dic 2026, 17:00 (turno 2)
const LUNES_20 = new Date(2026, 11, 21, 20, 0).getTime();       // 20:00: jornada de noche
const LIM = new Date(2026, 11, 23).getTime();                   // plazo del lunes: fin del martes
const repDe = (a, id) => ((a.prod.reportes || {})[id.slice(0, 7)] || {})[id];
const resDe = (a, id) => ((a.prod.resumen || {})[id.slice(0, 7)] || {})[id];
const primera = p => p.evaluate(() => tramosOrdenados(REP.data)[0][0]);
const DATOS = {operadorNomina: 489, op: 56702, etiqueta: 30120, cantidad: 30000};

(async () => {
  const b = await chromium.launch();

  // ── 1. Tiempo del turno sin OP ──
  {
    const p = await abrir(b, '1237', {fecha: LUNES_17, db: baseConCatalogos()});
    await espera(p, 500);
    await abrirSelector(p, 'ROTO', 'RT7', '2026-12-21', 1);
    const tid = await primera(p);
    await llenarOP(p, tid, Object.assign({inicio: '08:00', fin: '14:00'}, DATOS));
    await espera(p, 300);
    // v1.23.0: mientras se captura no sale nada del rato sin OP
    ok(!(await p.$('#hu-0600')) && !(await p.$('#cap-cobertura')) && (await txt(p, '#barra-falta')) === '', 'mientras captura no salen la barra ni la pregunta del rato sin OP');
    // Al dar «Siguiente: paros y merma» se pregunta y no deja avanzar
    await p.click('#b-paso'); await espera(p, 400);
    ok(await pasoActual(p) === 'prod' && /La máquina no tiene OP de 06:00 a 08:00 \(120 min\)\. ¿Lo captura otro supervisor o por qué no trabajó\?/.test(await txt(p, '#hu-0600') || ''),
      '«Siguiente» pregunta por el rato sin OP y no deja avanzar');
    ok(/Falta decir por qué no trabajó la máquina de 06:00 a 08:00 \(o si lo captura otro supervisor\)/.test(await txt(p, '#barra-falta')) && await p.$eval('#b-paso', e => e.classList.contains('apagado')),
      'la barra dice qué falta: ' + await txt(p, '#barra-falta'));
    ok(/Cómo se cubrió el turno/.test(await txt(p, '#cap-cobertura') || '') && /con OP 360 min · sin OP 120 min · turno 480 min/.test(await txt(p, '#cap-cobertura')),
      'ahora sí se ve cómo se cubrió el turno');
    ok(await p.$$eval('#cap-cobertura .cob-seg.sin', x => x.length) === 1 && await p.$$eval('#cap-cobertura .cob-seg.op', x => x.length) === 1, 'una OP y un rato sin OP en la barra');
    ok(/Lo captura otro supervisor \(turno de 12 horas\)/.test(await txt(p, '#hu-0600 [data-causa="_otro"]') || ''), 'al inicio del turno ofrece «Lo captura otro supervisor (turno de 12 horas)»');
    await p.click('#cap-pasos [data-p="paros"]'); await espera(p, 300);
    ok(await pasoActual(p) === 'prod', 'tampoco deja pasar con los pasos de arriba');
    // Mantenimiento: baja la disponibilidad
    await p.click('[data-c="hcausa"][data-h="0600"][data-causa="mantenimiento"]'); await espera(p, 200);
    const dispMtto = await p.evaluate(() => REP.calc.turno.disp);
    ok(Math.abs(dispMtto - 360 / 480) < 1e-9 && /Tiempo muerto por fallas/.test(await txt(p, '#hu-0600 .hueco-cuenta')), 'mantenimiento: tiempo muerto por fallas, baja la disponibilidad (75%)');
    ok(await p.$('#hu-ot-0600') && await p.$eval('#hu-0600', e => e.classList.contains('listo')), 'pide el folio de OT (opcional) y queda explicado');
    // Falta de personal: no baja la disponibilidad y pide qué pasó
    await p.click('[data-c="hcausa"][data-h="0600"][data-causa="personal"]'); await espera(p, 200);
    ok(!(await p.$eval('#hu-0600', e => e.classList.contains('listo'))) && await p.$$eval('#hu-0600 [data-c="hmotivo"]', x => x.map(e => e.textContent).join()) === 'Llegó tarde,Falta,Permiso,Incapacidad,Apoyo en otra máquina,Vacante sin cubrir,Otro',
      'falta de personal pregunta qué pasó, con «Llegó tarde»');
    ok(/Falta decir por qué no trabajó/.test(await txt(p, '#barra-falta')), 'sin el motivo todavía falta');
    await p.click('[data-c="hmotivo"][data-h="0600"][data-v="Llegó tarde"]'); await espera(p, 150);
    await p.fill('#hu-persona-0600', '841a'); await espera(p, 150);
    ok(await p.inputValue('#hu-persona-0600') === '841' && await p.$eval('#hu-0600', e => e.classList.contains('listo')), 'con el motivo queda explicado; la nómina lleva solo números');
    ok(await p.evaluate(() => REP.calc.turno.disp) === 1 && /Falta de personal/.test(await txt(p, '#hu-0600 .hueco-cuenta')), 'falta de personal: no baja la disponibilidad (100%)');
    ok(await txt(p, '#barra-falta') === '' && !(await p.$eval('#b-paso', e => e.classList.contains('apagado'))), 'explicado, ya deja avanzar');
    await p.click('#b-paso'); await espera(p, 400);
    ok(await pasoActual(p) === 'paros', 'pasa a paros y merma');
    ok(await cerrarTurnoCon(p), 'se cierra sin preguntar nada más');
    a = await arbol(p);
    const r = repDe(a, '2026-12-21_RT7_1'), rs = resDe(a, '2026-12-21_RT7_1');
    const h = (r.sinOP || {})['0600'] || {};
    ok(r.estado === 'cerrado' && Object.keys(r.sinOP).length === 1 && h.causa === 'personal' && h.ini === '06:00' && h.fin === '08:00' && h.min === 120
      && h.det.motivo_ausencia === 'Llegó tarde' && h.det.persona === '841',
      'el reporte guarda el rato sin OP con su causa: ' + JSON.stringify(r.sinOP));
    ok(rs.M === 480 && rs.P === 120 && rs.noImp === 120 && rs.ind.disp === 1 && JSON.stringify(rs.sinOP) === '{"personal":120}' && JSON.stringify(rs.ausencias) === '{"Llegó tarde":120}',
      'el resumen: el turno completo, el rato no se le cuenta y queda para la estadística: ' + JSON.stringify({M: rs.M, P: rs.P, noImp: rs.noImp, sinOP: rs.sinOP, aus: rs.ausencias}));
    ok(r.cerradoPor && r.cerradoPor.nomina === '1237' && r.tramos[tid].porNomina === '1237' && r.supervisores.n1237.nomina === '1237', 'guarda quién capturó la OP y quién cerró');
    // El detalle de solo lectura lo muestra
    await p.evaluate(() => abrirReporte('2026-12-21', 'RT7', 1)); await espera(p, 500);
    ok(/06:00 a 08:00 · 120 min · Falta de personal · Llegó tarde · nómina 841/.test(await txt(p, '#det-sinop') || ''), 'el detalle muestra el tiempo sin OP');
    ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
    await p.close();
  }

  // ── 2. Mi jornada de 12 horas ──
  {
    const p = await abrir(b, '1237', {fecha: LUNES_17, db: baseConCatalogos()});
    await espera(p, 500);
    ok(await p.inputValue('#mt-jornada') === 'normal' && await p.$('#mt-turno'), 'empieza con turno normal: un turno a la vez');
    await p.selectOption('#mt-jornada', 'dia'); await espera(p, 400);
    const grupos = await p.$$eval('#cap-turnos .mt-grupo', x => x.map(e => e.dataset.turno + ':' + e.querySelector('.mt-gt').textContent.replace(/\s+/g, ' ').trim()));
    ok(grupos.length === 2 && /^1:Turno 1 · Lunes 21\/12\/2026 06:00 a 14:00 Completo/.test(grupos[0]) && /^2:Turno 2 · Lunes 21\/12\/2026 14:00 a 21:30 Tu parte: 14:00 a 18:00/.test(grupos[1]),
      'con jornada de día ve su turno completo y su parte del otro: ' + grupos.join(' | '));
    ok(!(await p.$('#mt-turno')) && /lo sigue el supervisor de noche/.test(await txt(p, '.mt-grupo[data-turno="2"] .mt-nota')), 'sin elegir turno; dice quién sigue');
    ok(await p.evaluate(() => localStorage.getItem('prod:jornada:1237')) === 'dia', 'la app recuerda la jornada');
    await p.reload(); await p.waitForSelector('#nav button'); await espera(p, 500);
    ok(await p.inputValue('#mt-jornada') === 'dia' && await p.$$eval('#cap-turnos .mt-grupo', x => x.length) === 2, 'al volver a entrar sigue en su jornada');
    await p.click('#mt-cuerpo-2 button.mt-maq[data-k="FL1"]'); await espera(p, 600);
    const tid = await primera(p);
    ok(await p.inputValue(`[data-t="${tid}"][data-f="inicio"]`) === '14:00' && await p.inputValue(`[data-t="${tid}"][data-f="fin"]`) === '18:00', 'su OP del turno 2 trae su parte: 14:00 a 18:00');
    ok(/Tu parte de este turno es de 14:00 a 18:00/.test(await txt(p, '#cap-parte') || ''), 'avisa que lo deja abierto para el de noche');
    await llenarOP(p, tid, Object.assign({op: 56658}, DATOS, {op: 56658}));
    ok(!(await p.$('#hu-1800')), 'mientras captura no pregunta por lo de después de su parte');
    // v1.23.0: «Siguiente» pregunta; «Lo captura otro supervisor» deja avanzar y al final se le deja el turno
    ok(!(await aAnalisis(p)) && await pasoActual(p) === 'prod' && /¿Lo captura otro supervisor o por qué no trabajó\?/.test(await txt(p, '#hu-1800') || ''),
      '«Siguiente» se detiene en lo de 18:00 a 21:30 y pregunta si lo captura otro supervisor');
    await p.click('[data-c="hcausa"][data-h="1800"][data-causa="_otro"]'); await espera(p, 200);
    ok(await p.$eval('#hu-1800', e => e.classList.contains('listo')) && /Lo captura otro supervisor/.test(await txt(p, '#hu-otro-1800') || '') && /De 18:00 a 21:30 lo captura otro supervisor/.test(await txt(p, '#barra-falta')),
      '«Lo captura otro supervisor»: queda contestado');
    ok(await p.evaluate(() => REP.calc.turno.M) === 240, 'ese rato no se cuenta en los indicadores');
    ok(await aAnalisis(p), 'ya deja avanzar hasta el análisis');
    ok(await txt(p, '#b-paso') === 'Dejar el turno al otro supervisor' && /Lo cierra el otro supervisor/.test(await txt(p, '#an-otro') || '') && !(await p.$('.an-why'))
      && /se evalúa cuando lo cierre el otro supervisor/.test(await txt(p, '.an-banner')), 'el análisis no pide explicación: «Dejar el turno al otro supervisor»');
    await p.click('#b-paso'); await espera(p, 900);
    ok(!(await p.$('#modal:not(.hide)')), 'no vuelve a preguntar');
    let a = await arbol(p);
    const fl = repDe(a, '2026-12-21_FL1_2');
    ok(fl.estado === 'borrador' && fl.tramos[tid].guardada && fl.continua && fl.continua.porNomina === '1237', 'queda en borrador, marcado para que otro supervisor lo continúe');
    ok(resDe(a, '2026-12-21_FL1_2').hasta === '18:00' && resDe(a, '2026-12-21_FL1_2').continua.falta === '18:00 a 21:30', 'el resumen dice hasta qué hora va y qué falta');
    ok(await p.$('#cap-turnos:not(.hide)') && /Esperando a otro supervisor: falta de 18:00 a 21:30/.test(await txt(p, '#mt-cuerpo-2 .mt-maq[data-k="FL1"]') || ''), 'regresa a la lista: «Esperando a otro supervisor»');
    const db2 = await arbol(p);
    // La de noche: de 18:00 a 06:00 (a las 17:00 todavía es la del día anterior)
    await p.evaluate(() => volverATurnos()); await espera(p, 300);
    await p.selectOption('#mt-jornada', 'noche'); await espera(p, 400);
    ok(await p.$$eval('#cap-turnos .mt-grupo', x => x.map(e => e.dataset.turno).join()) === '2,3' && /Domingo 20\/12\/2026/.test(await txt(p, '.mt-fecha')),
      'con jornada de noche: turno 2 (su parte) y turno 3; a las 17:00 es la jornada de anoche');
    ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
    await p.close();
    // El de noche (con «Turno normal») lo encuentra, lo continúa con su información y lo cierra
    const q = await abrir(b, '2432', {fecha: LUNES_20, db: db2});
    await espera(q, 500);
    const tj = (await txt(q, '#mt-cuerpo .mt-maq[data-k="FL1"]') || '').replace(/\s+/g, ' ');
    ok(/Falta de 18:00 a 21:30 · lo dejó CABRERA MARTINEZ RICARDO/.test(tj) && /Continuar/.test(tj), 'el de noche ve qué falta y quién lo dejó: ' + tj);
    await q.click('#mt-cuerpo .mt-maq[data-k="FL1"]'); await espera(q, 800);
    const suya = await q.evaluate(() => tramosOrdenados(REP.data)[1] && tramosOrdenados(REP.data)[1][0]);
    ok(suya && await q.inputValue(`[data-t="${suya}"][data-f="inicio"]`) === '18:00' && await q.inputValue(`[data-t="${suya}"][data-f="fin"]`) === '21:30', 'su OP ya viene de 18:00 a 21:30');
    await q.click(`[data-c="copiarPrev"][data-t="${suya}"]`); await espera(q, 300);
    await llenarOP(q, suya, {operadorNomina: 1502, cantidad: 15000});
    ok(!(await q.$('.hueco')), 'ya no queda nada sin OP');
    ok(await cerrarTurnoCon(q), 'lo cierra sin que le pregunte nada');
    const f2 = repDe(await arbol(q), '2026-12-21_FL1_2');
    ok(f2.estado === 'cerrado' && !f2.continua && f2.tramos[suya].porNomina === '2432' && f2.cerradoPor.nomina === '2432', 'cerrado por el de noche; ya no espera a nadie');
    ok(!resDe(await arbol(q), '2026-12-21_FL1_2').continua, 'su resumen tampoco');
    ok(q.errores.length === 0, 'sin errores (noche): ' + q.errores.join(' | '));
    await q.close();
  }

  // ── 3. El supervisor de noche continúa el turno ──
  {
    const db = baseConCatalogos();
    const RIC = 'CABRERA MARTINEZ RICARDO';
    db.prod.reportes = {'2026-12': {'2026-12-21_FL1_2': {area: 'FLEXO', maquina: 'FL1', fecha: '2026-12-21', turno: 2, estado: 'borrador', origen: 'app',
      supervisorNomina: '1237', supervisorNombre: RIC, limite: LIM, creado: 1, supervisores: {n1237: {nomina: '1237', nombre: RIC, en: 1}},
      tramos: {a: {creado: 1, porNomina: '1237', porNombre: RIC, operadorNomina: '489', operadorNombre: 'ADRIAN GUADALUPE SOSA BAUTISTA', inicio: '14:00', fin: '18:00',
        op: '56658', etiqueta: '30120', etiquetaNombre: 'ETQ PEPINO 1 L', tipoEtiqueta: 'M', tipoAuto: true, cantidad: 17000, guardada: true}}}}};
    db.prod.resumen = {'2026-12': {'2026-12-21_FL1_2': {area: 'FLEXO', maquina: 'FL1', fecha: '2026-12-21', turno: 2, estado: 'borrador', origen: 'app',
      supervisorNomina: '1237', supervisorNombre: RIC, limite: LIM, hasta: '18:00', tramos: 1, L: 17000, M: 240, P: 0, ind: {}, fuera: []}}};
    const p = await abrir(b, '2432', {fecha: LUNES_20, db});
    await espera(p, 500);
    await p.selectOption('#mt-jornada', 'noche'); await espera(p, 400);
    const tarjeta = await p.$eval('#mt-cuerpo-2 .mt-maq[data-k="FL1"]', e => e.textContent.replace(/\s+/g, ' ')).catch(() => '');
    ok(/Borrador de CABRERA MARTINEZ RICARDO · capturó hasta las 18:00/.test(tarjeta) && /Continuar/.test(tarjeta), 'la tarjeta dice hasta dónde capturó el de día y se continúa: ' + tarjeta);
    await p.click('#mt-cuerpo-2 .mt-maq[data-k="FL1"]'); await espera(p, 700);
    ok(await p.evaluate(() => REP.editable) && !(await p.$('#cap-solo-lectura')), 'quien continúa lo puede capturar');
    ok(/CABRERA MARTINEZ RICARDO capturó de 14:00 a 18:00 y te dejó el turno\. Agrega tus OP desde las 18:00/.test((await txt(p, '#cap-compartido') || '').replace(/\s+/g, ' ')), 'avisa quién capturó y desde dónde sigue');
    ok(/capturan CABRERA MARTINEZ RICARDO y tú/.test(await txt(p, '#cap-turno-txt')) && !(await p.$('[data-c="cambiarTurno"]')), 'el encabezado dice que lo capturan los dos; no lo cambia de turno');
    ok(await p.$eval('#tr-a', e => e.classList.contains('plegado') && /Capturó CABRERA MARTINEZ RICARDO/.test(e.textContent)), 'la OP del otro se ve cerrada, con quién la capturó');
    const mia = await p.evaluate(() => tramosOrdenados(REP.data)[1][0]);
    ok(await p.inputValue(`[data-t="${mia}"][data-f="inicio"]`) === '18:00' && await p.inputValue(`[data-t="${mia}"][data-f="fin"]`) === '21:30', 'ya tiene su OP, de 18:00 a 21:30');
    ok(/Sigue la OP de CABRERA MARTINEZ RICARDO/.test(await txt(p, `[data-c="copiarPrev"][data-t="${mia}"]`) || ''), 'ofrece seguir la OP del de día');
    await p.click(`[data-c="copiarPrev"][data-t="${mia}"]`); await espera(p, 400);
    ok(await p.evaluate(t => REP.data.tramos[t].op === '56658' && REP.data.tramos[t].etiqueta === '30120', mia), 'trae la OP y la etiqueta');
    await llenarOP(p, mia, {operadorNomina: 1502, cantidad: 16000});
    ok(!(await p.$('.hueco')), 'el turno queda cubierto: nada sin OP');
    // Ver o corregir la OP del otro
    await p.click('#tr-a'); await espera(p, 200);
    ok(await p.$(`[data-t="a"][data-f="cantidad"]`) && /capturó CABRERA MARTINEZ RICARDO/i.test(await txt(p, '#tr-a .tramo-num')), 'se abre para verla o corregirla');
    ok(await cerrarTurnoCon(p), 'cierra el turno');
    const a = await arbol(p), r = repDe(a, '2026-12-21_FL1_2');
    ok(r.estado === 'cerrado' && r.supervisorNomina === '1237' && r.supervisores.n2432 && r.supervisores.n2432.nomina === '2432' && r.supervisores.n1237,
      'queda de quien lo abrió, con los dos supervisores anotados');
    ok(r.tramos[mia].porNomina === '2432' && r.tramos.a.porNomina === '1237' && r.cerradoPor.nomina === '2432', 'cada OP dice quién la capturó; lo cerró el de noche');
    ok(resDe(a, '2026-12-21_FL1_2').estado === 'cerrado' && resDe(a, '2026-12-21_FL1_2').M === 450, 'su resumen también');
    ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
    await p.close();
  }

  // ── 4. Uno reabierto sigue siendo de su supervisor ──
  {
    const db = baseConCatalogos();
    db.prod.reportes = {'2026-12': {'2026-12-21_FL3_1': {area: 'FLEXO', maquina: 'FL3', fecha: '2026-12-21', turno: 1, estado: 'borrador', origen: 'app',
      supervisorNomina: '1237', supervisorNombre: 'CABRERA MARTINEZ RICARDO', limite: LIM, reabierto: {en: 1, porNombre: 'X', motivo: 'corregir metros'},
      tramos: {a: {creado: 1, inicio: '06:00', fin: '14:00', op: '1', etiqueta: '30120', cantidad: 1, guardada: true}}}}};
    const p = await abrir(b, '2432', {fecha: LUNES_17, db});
    await espera(p, 400);
    await p.evaluate(() => abrirReporte('2026-12-21', 'FL3', 1)); await espera(p, 500);
    ok(await p.$('#cap-solo-lectura') && !(await p.evaluate(() => REP.editable)), 'otro supervisor no toca uno reabierto');
    await p.close();
  }

  // ── 5. Tablero: ¿Dónde se pierde la productividad? ──
  {
    const db = baseConCatalogos();
    const res = (maq, o) => Object.assign({area: maq.startsWith('RT') ? 'ROTO' : 'FLEXO', maquina: maq, fecha: '2026-12-14', turno: 1, estado: 'cerrado', origen: 'app',
      tramos: 1, ind: {objVel: 80, objDisp: .8}, fuera: []}, o);
    db.prod.resumen = {'2026-12': {
      '2026-12-14_FL2_1': res('FL2', {M: 480, P: 150, noImp: 110, L: 18000, paros: {p_falta_operador: 50, p_comedor: 30, p_cambio_trabajo: 40, p_falla_mecanica: 30},
        ausencias: {Falta: 50}, sucesosVel: {velocidad_ideal: 1}, fuera: ['velocidad']}),
      '2026-12-14_RT6_1': res('RT6', {M: 480, P: 180, noImp: 120, L: 27000, ind: {objVel: 100, objDisp: .8}, paros: {}, sinOP: {personal: 120, mantenimiento: 60}, ausencias: {'Llegó tarde': 120}})}};
    db.prod.noTrabajados = {'2026-12': {'2026-12-15_RT6_3': {area: 'ROTO', maquina: 'RT6', fecha: '2026-12-15', turno: 3, causa: 'falta_personal', porNomina: '1237', limite: LIM}}};
    const p = await abrir(b, '2058', {fecha: LUNES_17, db});
    await p.click('#nav button:has-text("Tablero")'); await p.waitForSelector('#tb-perd-cuerpo .pp-barra', {timeout: 8000}).catch(() => {}); await espera(p, 400);
    const ley = await p.$$eval('#tb-perd .pp-ley > div', x => x.map(e => e.dataset.grupo + ':' + e.textContent.replace(/\s+/g, ' ').trim()));
    ok(ley.length === 5 && /^personal:Falta de personal/.test(ley[3]) && /170\.0 h|680/.test(JSON.stringify(ley)) === false, 'la leyenda de los cinco grupos: ' + ley.join(' | '));
    const pers = (await txt(p, '#tb-perd .pp-card[data-grupo="personal"]')).replace(/\s+/g, '');
    ok(/^Faltadepersonal11\.3h/.test(pers), 'falta de personal: 50 + 120 + 510 min = 11.3 h: ' + pers.slice(0, 40));
    ok(/Turnosnotrabajados\(1\)8\.5h/.test(pers) && /Paros«Faltadeoperador»0\.8h/.test(pers) && /Tiempodelturnosin OP|TiempodelturnosinOP2h/.test(pers), 'cuenta el turno no trabajado, el tiempo sin OP y los paros');
    ok(/Mantenimiento/.test(await txt(p, '#tb-perd .pp-card[data-grupo="fallas"]')) && /RT6/.test(await txt(p, '#tb-perd-maq')), 'fallas por categoría y las máquinas que más pierden');
    ok(/Sin OP · Mantenimiento/.test(await p.evaluate(() => JSON.stringify(TB.graf.par ? TB.graf.par.data.labels : []))), 'el pareto de tiempo incluye el tiempo sin OP');
    await p.locator('#tb-perd').screenshot({path: '/tmp/tb-perdidas.png'});
    ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
    await p.close();
  }

  await b.close();
  console.log(`\njornada12: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
