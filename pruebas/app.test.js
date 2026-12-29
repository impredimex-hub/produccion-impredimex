// Pruebas de la app en navegador, con Firebase simulado y las reglas reales.
//   NODE_PATH=$(npm root -g) node pruebas/app.test.js
const {abrir, espera, txt, arbol, chromium, baseConCatalogos, abrirSelector, irAPaso, llenarOP, verOP, concepto, aAnalisis, suceso, cerrarTurnoCon, pasoActual} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const HOY = new Date(2026, 11, 8, 15, 0).getTime();          // martes 8 dic 2026, 15:00, turno 2
const LIM = new Date(2026, 11, 10).getTime();

// SPEC-021: paso 1 los datos de la OP; paso 2 sus paros y merma, uno por ventana
async function llenarTramo(p, tid, d){
  await llenarOP(p, tid, d);
  for(const [tipo, id, v, det] of (d.conceptos || [])) await concepto(p, tid, tipo, id, v, det);
  await espera(p, 150);
}
const tramos = p => p.$$eval('.tramo', x => x.map(e => e.id.replace('tr-', '')));
const abrirReporte = (p, area, maq, fecha, turno) => abrirSelector(p, area, maq, fecha, turno);
const repDe = (a, id) => a.prod.reportes && a.prod.reportes[id.slice(0, 7)] && a.prod.reportes[id.slice(0, 7)][id];

(async () => {
  const b = await chromium.launch();

  // ── 1. Acceso (SPEC-001) ──
  {
    const p = await abrir(b, null, {sinSesion: true, fecha: HOY});
    await espera(p, 300);
    ok(!(await p.$('#login.hide')), 'sin sesión se ve la pantalla de entrada');
    await p.fill('#in-nom', '1237'); await p.fill('#in-pwd', 'mala'); await p.click('#btn-entrar'); await espera(p, 300);
    ok((await txt(p, '#login-err')) === 'Nómina o clave incorrecta.', 'clave equivocada: ' + await txt(p, '#login-err'));
    await p.fill('#in-nom', '777'); await p.fill('#in-pwd', 'clave777'); await p.click('#btn-entrar'); await espera(p, 500);
    ok((await txt(p, '#login-err')) === 'Tu cuenta no tiene acceso a Producción.', 'sin produccion en apps: ' + await txt(p, '#login-err'));
    await p.fill('#in-nom', '555'); await p.fill('#in-pwd', 'clave555'); await p.click('#btn-entrar'); await espera(p, 500);
    ok((await txt(p, '#login-err')) === 'Esta cuenta está dada de baja.', 'dado de baja: ' + await txt(p, '#login-err'));
    await p.fill('#in-nom', '900'); await p.fill('#in-pwd', 'clave900'); await p.click('#btn-entrar'); await espera(p, 800);
    const nav = await p.$$eval('#nav button', x => x.map(e => e.textContent));
    ok(JSON.stringify(nav) === JSON.stringify(['Tablero','Pendientes','Reportes','Acciones']), 'sin papel entra como Consulta: ' + nav);
    ok((await txt(p, '#b-rol')) === 'Consulta', 'papel en el panel');
    ok(p.errores.length === 0, 'sin errores de JavaScript ' + p.errores);
    await p.close();
  }
  {
    const p = await abrir(b, '1237', {fecha: HOY, workerCaido: true, noEsperar: true});
    await espera(p, 800);
    ok(/No se pudo abrir la base de Producción/.test(await txt(p, '#login-err') || ''), 'worker caído y sin credencial previa: avisa');
    await p.close();
  }

  // ── 2. Captura completa en tres pasos (SPEC-006 a 009, SPEC-021) ──
  const sup = await abrir(b, '1237', {fecha: HOY});
  {
    const p = sup;
    ok((await p.inputValue('#mt-fecha')) === '2026-12-08' && (await p.inputValue('#mt-turno')) === '2', 'muestra el día y el turno que van por la hora');
    // Turnos por capturar (v1.17.0): solo las máquinas de ese turno; el turno y la fecha se cambian tocándolos
    const claves = await p.$$eval('#cap-turnos .mt-maq[data-k]', x => x.map(e => e.dataset.k));
    ok(claves.join() === 'FL1,FL2,FL3,FL4,RT6,RT7,LAM1,DEP1' && /Turno 2/.test(await p.$eval('#mt-turno', e => e.selectedOptions[0].textContent)) && /Martes 08\/12\/2026/.test(await txt(p, '.mt-fecha')),
      'las máquinas del turno, con Laminadora 1 y Depuradora 1 y sin RT5, que no lo tiene: ' + claves);
    await p.fill('#mt-fecha', '2026-12-07'); await espera(p, 400);
    ok(/Atrasado/.test(await p.$eval(`.mt-maq[onclick*="'2026-12-07','FL1',2"]`, e => e.textContent)), 'tocando la fecha, otro día: el turno que ya venció en Pendientes sale atrasado');
    await p.fill('#mt-fecha', '2026-12-08'); await p.selectOption('#mt-turno', '1'); await espera(p, 400);
    ok(/Por capturar · vence el 09\/12 a las 23:59/.test(await p.$eval(`.mt-maq[onclick*="'2026-12-08','FL1',1"]`, e => e.textContent)), 'tocando el turno, otro turno: cada máquina dice en qué va y cuándo vence');
    await p.click(`.mt-maq[onclick*="'2026-12-08','FL1',1"]`); await espera(p, 700);
    ok(/Turno 1 · Martes 08\/12\/2026, 06:00 a 14:00/.test(await txt(p, '#cap-turno-txt')) && await p.$eval('#cap-turnos', e => e.classList.contains('hide')), 'abre el reporte en lugar de la lista');
    let [t1] = await tramos(p);
    ok(await p.inputValue(`[data-t="${t1}"][data-f="inicio"]`) === '06:00' && await p.inputValue(`[data-t="${t1}"][data-f="fin"]`) === '14:00' && /480 min/.test(await txt(p, '#min-' + t1)),
      'la primera OP trae el horario del turno');
    ok(await p.$eval('#b-paso', e => e.classList.contains('apagado')) && /Falta la nómina del operador/.test(await txt(p, '#barra-falta')), 'la barra dice lo que falta');
    await p.click('#cap-pasos [data-p="paros"]'); await espera(p, 300);
    ok(await pasoActual(p) === 'prod' && /Falta la nómina del operador/.test(await txt(p, '#err-' + t1)), 'sin la producción completa no pasa a paros');
    await llenarOP(p, t1, {operadorNomina: 489, op: 52001, etiqueta: 30120, cantidad: 15000});
    ok((await txt(p, '#pn-' + t1)) === 'ADRIAN GUADALUPE SOSA BAUTISTA', 'nombre del operador desde el padrón');
    ok(/ETQ PEPINO/.test(await txt(p, '#etq-' + t1)) && await p.$eval('#tipo-' + t1, e => e.classList.contains('hide')), 'etiqueta desde la galería; el tipo se pone solo y no se pide');
    // Segunda OP: hereda el operador y termina con el turno; al escribir su inicio, la primera termina ahí
    await p.click('text=+ Corrió otra OP en este turno'); await espera(p, 200);
    const t2 = (await tramos(p)).find(x => x !== t1);
    ok((await p.inputValue(`[data-t="${t2}"][data-f="operadorNomina"]`)) === '489' && (await p.inputValue(`[data-t="${t2}"][data-f="inicio"]`)) === '' && (await p.inputValue(`[data-t="${t2}"][data-f="fin"]`)) === '14:00',
      'la nueva OP hereda el operador y termina con el turno');
    await llenarOP(p, t2, {inicio: '10:00', op: 52002, etiqueta: 29745, cantidad: 9000});
    ok(await p.inputValue(`[data-t="${t1}"][data-f="fin"]`) === '10:00', 'la OP 1 termina donde empieza la OP 2');
    await p.click('#b-paso'); await espera(p, 300);
    ok(await pasoActual(p) === 'paros' && (await p.$$eval('.op-sel button', x => x.length)) === 2, 'paso 2: elige de qué OP registra');
    // Botones: los 8 más usados; «Otro» no es botón
    const botones = await p.$$eval(`.tile[data-c="add"][data-t="${t1}"][data-tipo="paros"]`, x => x.map(e => e.dataset.id));
    ok(botones.length === 8 && botones[0] === 'p_reajustes' && !botones.includes('p_otro'), 'ocho conceptos como botón, sin «Otro»: ' + botones.join(','));
    // «Otro» desde «Otro concepto…»: no se agrega sin su descripción
    await p.click(`.tile[data-c="masConc"][data-t="${t1}"][data-tipo="paros"]`); await espera(p, 150);
    await p.click('.mc-lista [data-mid="p_otro"]'); await espera(p, 150);
    await p.fill('#mc-val', '20'); await espera(p, 80);
    ok(/Falta: describe la causa/.test(await txt(p, '#mc-ok')), '«Otro» sin descripción no se agrega');
    await p.fill('[data-mcd="descripcion"]', 'corto'); await espera(p, 80);
    await p.click('#mc-ok'); await espera(p, 100);
    ok(/al menos 15 caracteres/.test(await txt(p, '#mc-err')) && !!(await p.$('#mc-val')), '«Otro» con menos de 15 caracteres tampoco');
    await p.fill('[data-mcd="descripcion"]', 'Se esperó al montacargas para bajar la bobina'); await espera(p, 80);
    ok(await txt(p, '#mc-ok') === 'Agregar 20 min', 'con la descripción, el botón dice cuánto agrega');
    await p.click('#mc-ok'); await espera(p, 150);
    for(const [tipo, id, v] of [['paros','p_cambio_trabajo',40], ['paros','p_entonacion',30], ['merma','m_arranque',200], ['merma','m_tonalidad',50]]) await concepto(p, t1, tipo, id, v);
    // Falla mecánica pide «¿Qué falló?» en su ventana
    await concepto(p, t2, 'paros', 'p_comedor', 30);
    await p.click(`.tile[data-c="add"][data-t="${t2}"][data-tipo="paros"][data-id="p_falla_mecanica"]`); await espera(p, 150);
    await p.fill('#mc-val', '45'); await espera(p, 80);
    ok(/Falta: qué falló/.test(await txt(p, '#mc-ok')), 'falla mecánica: pide «¿Qué falló?» antes de agregarla');
    await p.fill('[data-mcd="que_fallo"]', 'Bomba de tinta'); await p.click('#mc-ok'); await espera(p, 150);
    await concepto(p, t2, 'merma', 'm_registro', 1500);   // la merma también queda debajo del objetivo
    await verOP(p, t1, 'paros');
    const regs = await p.$$eval('.reg', x => x.map(e => e.dataset.id));
    ok(regs.join() === 'p_otro,p_cambio_trabajo,p_entonacion' && /Parada 90 min/.test(await txt(p, '.tleyenda')), 'la OP 1 lista sus paros en el orden en que se escogieron y su tiempo parado');
    // No se llega al análisis sin guardar las dos OP
    await p.click('#cap-pasos [data-p="analisis"]'); await espera(p, 300);
    ok(await pasoActual(p) === 'paros' && /Primero guarda/.test(await txt(p, '#toast')), 'sin guardar las OP no pasa al análisis');
    ok(await txt(p, '#b-paso') === 'Guardar OP 1', 'el botón guarda la OP que se ve');
    await p.click('#b-paso'); await espera(p, 400);
    ok(await p.evaluate(t => REP.data.tramos[t].guardada === true && REP.opSel !== t, t1) && /Guardada/.test(await p.$eval(`.op-sel [data-t="${t1}"]`, e => e.textContent)), 'OP 1 guardada; pasa a la OP 2');
    ok(await txt(p, '#b-paso') === 'Guardar OP 2 y pasar al análisis', 'la última OP guarda y pasa al análisis');
    // Cambiar algo en una OP guardada la deja sin guardar
    await concepto(p, t1, 'paros', 'p_entonacion', 30);
    ok(await p.evaluate(t => !REP.data.tramos[t].guardada, t1), 'si cambia algo de la OP, hay que volver a guardarla');
    await p.click('#b-paso'); await espera(p, 400);
    // Borrador automático
    await espera(p, 4600);
    let a = await arbol(p);
    ok(repDe(a, '2026-12-08_FL1_1') && repDe(a, '2026-12-08_FL1_1').estado === 'borrador', 'se guarda solo como borrador');
    ok(a.prod.resumen['2026-12']['2026-12-08_FL1_1'].estado === 'borrador', 'resumen del borrador');
    ok(await aAnalisis(p), 'con las dos OP guardadas llega al análisis');
    // Indicadores del turno contra el cálculo propio
    const calc = await p.evaluate(() => { const c = calcularReporte(REP.data, REP.id); return {tramos: c.porTramo, turno: c.turno, fuera: c.fuera.map(f => f.id)}; });
    const c1 = calc.tramos[t1];
    // Reglas de la empresa (10 dic 2026): el cambio hasta su objetivo (70 de 90 min) no se le cuenta a la máquina
    ok(c1.M === 240 && c1.P === 90 && c1.X === 70 && Math.abs(c1.vel - 100) < 1e-9 && Math.abs(c1.disp - 150 / 170) < 1e-9, 'velocidad y disponibilidad del tramo (sin el cambio hasta su objetivo): ' + c1.disp);
    const c2 = calc.tramos[t2];
    ok(c2.X === 30 && Math.abs(c2.disp - 165 / 210) < 1e-9, 'el comedor no resta disponibilidad: ' + c2.disp);
    ok(calc.turno.X === 100 && Math.abs(calc.turno.disp - 315 / 380) < 1e-9 && Math.abs(calc.turno.objProd - (c1.objVel * 170 * c1.objDisp + c2.objVel * 210 * c2.objDisp)) < 1e-6,
      'turno: disponibilidad y producción esperada sobre el tiempo disponible');
    ok(c1.cambio === 70, 'tiempo de cambio = cambio de trabajo + entonación (como el Excel): ' + c1.cambio);
    ok(c1.arrDesc === 160 && Math.abs(c1.mermaPct - (250 - 160) / 15000) < 1e-9, 'arranque + tonalidad, tope 160 m: ' + c1.arrDesc);
    ok(calc.turno.L === 24000 && calc.turno.M === 480 && calc.turno.P === 165, 'el turno suma los tramos');
    ok(calc.fuera.includes('disponibilidad') === (calc.turno.disp < 0.5482), 'evaluación contra objetivo');
    // Sin el cambio, la OP 1 da 169% de productividad: la app pregunta si es real
    ok(/La productividad de OP 1 salió en 1[67]\d/.test(await txt(p, '#pa-' + t1) || ''), 'productividad de 169% en la OP 1: pregunta si es real');
    await p.click('#b-paso'); await espera(p, 300);
    ok(/Confirma si la productividad de OP 1 es real/.test(await txt(p, '#toast')) && repDe(await arbol(p), '2026-12-08_FL1_1').estado === 'borrador', 'sin confirmarla no cierra');
    await p.click(`[data-c="prodSi"][data-t="${t1}"]`); await espera(p, 300);
    ok(!(await p.$('#pa-' + t1)), 'confirmada, el aviso se quita');
    const fuera = await p.evaluate(() => REP.calc.fuera.map(f => f.id));
    ok(fuera.length >= 2 && !!(await p.$('.an-why')), 'debajo del objetivo: pide el análisis (' + fuera.join(', ') + ')');
    // v1.23.0: se explica por OP. La OP 1 cumple todo; la OP 2 quedó debajo en productividad, velocidad y merma
    const secs = await p.evaluate(() => seccionesAnalisis(REP.calc).map(s => ({k: s.k, titulo: s.titulo, fuera: s.fuera.map(f => f.id)})));
    ok(secs.length === 1 && secs[0].k === t2 && secs[0].titulo === 'OP 2 · 52002' && secs[0].fuera.join() === 'productividad,velocidad,merma' && !(await p.$('[data-c="anSec"]')),
      'un solo apartado: la OP 2 con sus tres indicadores debajo, sin pestañas: ' + JSON.stringify(secs));
    ok(/OP 2 · 52002/.test(await txt(p, '#an-sec-t')) && /Debajo del objetivo: Productividad .*Velocidad .*Merma/.test(await txt(p, '#an-sec-t')), 'dice qué OP y qué quedó debajo');
    const fs = secs[0].fuera;
    const chips = await p.$$eval('#an-causas .causa', x => x.map(e => e.dataset.causa + (e.classList.contains('on') ? '*' : '')));
    ok(chips[0] === 'mantenimiento*' && !chips.includes('cambios'), 'sugiere la categoría con más tiempo de la OP 2 (falla mecánica 45; el cambio de trabajo es de la OP 1): ' + chips.join(','));
    const perd = await txt(p, '.an-izq');
    ok(/Falla mecánica \(Bomba de tinta\) 45 min en OP 2/.test(perd) && /Comedor/.test(perd), 'dónde se perdió el tiempo, con el detalle y la OP');
    await p.click('#b-paso'); await espera(p, 300);
    ok(/Para cerrar falta: registrar al menos un suceso/.test(await txt(p, '#toast')), 'sin sucesos no cierra: ' + await txt(p, '#toast'));
    // Sucesos: tipo, comentario de 35 o más y a qué indicador le pegó
    const tipos = await p.$$eval('#suc-tipo-0 option', x => x.map(e => e.textContent).filter((t, i) => i));
    ok(tipos.length === 9 && tipos[0] === 'Falla de materia prima' && tipos[8] === 'Falla de condiciones de tintas', 'los nueve tipos de suceso: ' + tipos.join(' | '));
    await suceso(p, 0, 'falla_mp', 'Bomba de tinta falló', [fs[0]]);
    ok(/al menos 35 caracteres \(20 de 35\)/.test(await txt(p, '#suc-nota-0')), 'el comentario pide 35 caracteres y dice cuántos lleva');
    await suceso(p, 0, 'herramental', 'La bomba de tinta falló a media OP y se corrió más lento', []);
    ok(await txt(p, '#suc-nota-0') === '✓ Listo', 'suceso completo');
    ok(/Ningún suceso explica velocidad ni merma/.test(await txt(p, '#an-nocub')), 'dice qué indicador no explica ningún suceso: ' + await txt(p, '#an-nocub'));
    await p.click('#b-paso'); await espera(p, 300);
    ok(/explicar .*con algún suceso/.test(await txt(p, '#toast')) && repDe(await arbol(p), '2026-12-08_FL1_1').estado === 'borrador', 'con un indicador sin explicar no cierra');
    await suceso(p, 1, 'velocidad_ideal', 'El cambio de la OP 52001 tardó más de lo normal por ajustes', fs.slice(1));
    ok(await txt(p, '#an-nocub') === '', 'todos los indicadores quedan explicados');
    await p.click('[data-c="causa"][data-causa="proceso"]'); await espera(p, 100);
    // Acciones: responsable por nómina, con su nombre del padrón; varias a la vez (SPEC-011)
    await p.check('#an-acc'); await espera(p, 100);
    await p.fill('#an-acc-campos .accion-fila:nth-child(1) .ac-que', 'Revisar la bomba de tinta de FL1');
    await p.fill('#an-acc-campos .accion-fila:nth-child(1) .ac-nom', '1502'); await espera(p, 400);
    ok(await txt(p, '#an-acc-campos .accion-fila:nth-child(1) .ac-nombre') === 'ERICK ROMAN SANTIAGO TICANTE', 'la nómina del responsable trae su nombre');
    await p.click('#an-acc-campos .ac-otra'); await espera(p, 100);
    await p.fill('#an-acc-campos .accion-fila:nth-child(2) .ac-que', 'Capacitar al operador en cambio de OP');
    await p.fill('#an-acc-campos .accion-fila:nth-child(2) .ac-nom', '99999'); await espera(p, 400);
    ok(/no encontrada/.test(await txt(p, '#an-acc-campos .accion-fila:nth-child(2) .ac-nombre')), 'nómina que no existe: lo dice');
    await p.click('#b-paso'); await espera(p, 400);
    ok(/Acción 2: la nómina 99999 no está en el padrón/.test(await txt(p, '#an-err')), 'no cierra con un responsable que no existe');
    await p.fill('#an-acc-campos .accion-fila:nth-child(2) .ac-nom', '555'); await espera(p, 400);
    await p.click('#b-paso'); await espera(p, 400);
    ok(/Acción 2: DADO DE BAJA está dado de baja/.test(await txt(p, '#an-err')), 'ni con uno dado de baja');
    await p.fill('#an-acc-campos .accion-fila:nth-child(2) .ac-nom', '489'); await espera(p, 400);
    await p.click('#b-paso'); await espera(p, 900);
    a = await arbol(p);
    const r = repDe(a, '2026-12-08_FL1_1'), nc = r.noCumplimiento || {}, suc = Object.values(nc.sucesos || {});
    ok(r.estado === 'cerrado' && nc.causaPrincipal === 'proceso' && nc.causaSugerida === 'mantenimiento' && !nc.secundarias, 'se guardan la causa elegida y la sugerida');
    const sc = (nc.secciones || {})[t2] || {};
    ok(Object.keys(nc.secciones || {}).join() === t2 && sc.titulo === 'OP 2 · 52002' && sc.op === '52002' && sc.causaPrincipal === 'proceso' && sc.causaSugerida === 'mantenimiento'
      && Object.values(sc.indicadores).map(f => f.id).join() === fs.join(), 'v1.23.0: la explicación guarda el apartado de la OP 2: ' + JSON.stringify(sc).slice(0, 200));
    ok(suc.length === 2 && suc[0].tipo === 'herramental' && suc[0].tipoNombre === 'Falta o fallo de herramental' && Object.values(suc[0].indicadores).join() === fs[0]
      && suc[1].tipo === 'velocidad_ideal' && Object.values(suc[1].indicadores).join() === fs.slice(1).join() && suc.every(x => x.seccion === t2 && x.de === 'OP 2 · 52002'),
      'se guardan los sucesos con su tipo, sus indicadores y su OP');
    ok(nc.explicacion === 'Falta o fallo de herramental: La bomba de tinta falló a media OP y se corrió más lento · Fallo no permite correr a velocidad ideal: El cambio de la OP 52001 tardó más de lo normal por ajustes',
      'la explicación de texto se arma con los sucesos: ' + nc.explicacion);
    ok(!('analisis' in r) && Object.values(r.tramos).every(t => t.guardada === true), 'el borrador del análisis no queda en el reporte cerrado; las OP quedan guardadas');
    const acc = Object.values(a.prod.acciones || {}).sort((x, y) => x.que.localeCompare(y.que));
    ok(acc.length === 2 && acc.every(x => x.reportes['2026-12-08_FL1_1'] === '2026-12' && x.causa === 'proceso') && Object.keys(nc.acciones).length === 2, 'las dos acciones quedan ligadas al reporte');
    ok(acc[1].responsableNomina === '1502' && acc[1].responsable === 'ERICK ROMAN SANTIAGO TICANTE' && acc[0].responsableNomina === '489', 'cada acción guarda nómina y nombre del responsable');
    ok(a.prod.resumen['2026-12']['2026-12-08_FL1_1'].causa === 'proceso', 'el resumen lleva la causa');
    const opr = (a.prod.resumen['2026-12']['2026-12-08_FL1_1'].operadores || {})['489'] || {};
    ok(opr.tramos === 2 && opr.L === 24000 && opr.M === 480 && opr.P === 165 && opr.X === 100 && JSON.stringify(Object.values(opr.ops || {})) === '["52001","52002"]' && /ADRIAN/.test(opr.nombre || ''),
      'el resumen lleva lo de cada operador (para el tablero y su reporte): ' + JSON.stringify(opr).slice(0, 160));
    ok(Object.keys(a.prod.ops['52001_FL1'].t).length === 1 && Object.keys(a.prod.ops['52002_FL1'].t).length === 1, 'acumulados por OP');
    ok(a.prod.componentes.FL1 && Object.values(a.prod.componentes.FL1)[0].nombre === 'Bomba de tinta', '«¿Qué falló?» alimenta los componentes');
    ok(!(await p.evaluate(() => localStorage.getItem('prod:rep:2026-12-08_FL1_1'))), 'sin copia local después de enviar');
    // Turno cerrado: dice cuál sigue
    const fin = await txt(p, '#cap-cerrado');
    ok(/Turno cerrado/.test(fin) && /Causa: Proceso/.test(fin) && /Siguiente: FL2 · Flexográfica 2/.test(fin), 'al cerrar dice la causa y la siguiente máquina: ' + fin.replace(/\s+/g, ' '));
    await p.click('#cap-cerrado .btn-link'); await espera(p, 400);
    ok(/Cerrado · debajo del objetivo, explicado/.test(await p.$eval(`.mt-maq[onclick*="'2026-12-08','FL1',1"]`, e => e.textContent)), 'en Mis turnos queda cerrado y explicado');

    // SPEC-012 (v1.5.2): cerrado, el supervisor ya no modifica nada, ni dentro del plazo
    const bloqueado = async (pg, m) => ok(/El turno está cerrado y ya no se puede modificar/.test(await txt(pg, '#cap-solo-lectura') || '')
      && await pg.$eval('#barra', e => e.classList.contains('hide')) && !(await pg.$('#cap-reporte input, #cap-reporte select, #cap-reporte textarea')), m);
    await p.click(`.mt-maq[onclick*="'2026-12-08','FL1',1"]`); await espera(p, 600);
    await bloqueado(p, 'al volver a abrirlo, el supervisor lo ve de solo lectura y sin campos, aunque siga en su plazo');
    ok(/Herramental|herramental/.test(await txt(p, '#cap-reporte')) && /Fallo no permite correr a velocidad ideal/.test(await txt(p, '#cap-reporte')), 'el detalle muestra los sucesos');
    const intento = await p.evaluate(async t => { try{ await R(`reportes/2026-12/2026-12-08_FL1_1/tramos/${t}/cantidad`).set(9500); return 'escribió'; }catch(e){ return e.code || e.message; } }, t2);
    ok(/PERMISSION_DENIED/i.test(intento), 'las reglas tampoco lo dejan por fuera de la pantalla: ' + intento);
    await p.evaluate(() => { window.__rechazos = window.__rechazos.filter(x => !(x.escritura && /2026-12-08_FL1_1\/tramos/.test(x.escritura.join()))); });
    ok(repDe(await arbol(p), '2026-12-08_FL1_1').tramos[t2].cantidad === 9000, 'el dato no cambió');
    ok(p.errores.length === 0, 'captura sin errores de JavaScript ' + p.errores);
    // Corrección del administrador, con motivo (SPEC-012)
    {
      const adm = await abrir(b, '2058', {fecha: HOY, db: a});
      await abrirSelector(adm, 'FLEXO', 'FL1', '2026-12-08', 1);
      ok(/Como administrador puedes corregirlo/.test(await txt(adm, '#cap-reporte')) && await pasoActual(adm) === 'analisis', 'el administrador sí lo puede corregir; abre en el análisis');
      ok(await adm.inputValue('#suc-tipo-0') === 'herramental' && /bomba de tinta/.test(await adm.inputValue('#suc-com-0')), 'el análisis abre con lo que se explicó');
      ok((await txt(adm, '#b-paso')) === 'Guardar corrección' && await adm.$eval('#b-paso', e => e.classList.contains('apagado')) && /Sin cambios/.test(await txt(adm, '#barra-falta')), 'cerrado: el botón es «Guardar corrección», apagado sin cambios');
      await llenarOP(adm, t2, {cantidad: 9500});
      ok(await adm.evaluate(t => !REP.data.tramos[t].guardada, t2), 'cambiar la OP 2 la deja sin guardar');
      ok(await aAnalisis(adm), 'y se guarda de nuevo para volver al análisis');
      await adm.click('#b-paso'); await espera(adm, 300);
      ok(!!(await adm.$('#pt-txt')), 'la corrección pide motivo');
      await adm.fill('#pt-txt', 'El operador corrigió los metros del contador'); await adm.click('#pt-si'); await espera(adm, 600);
      const h = Object.values(repDe(await arbol(adm), '2026-12-08_FL1_1').historial || {});
      ok(h.length === 1 && h[0].motivo === 'El operador corrigió los metros del contador' && h[0].porNomina === '2058' && Object.values(h[0].cambios).some(c => /OP 2 · cantidad/.test(c.campo) && c.antes === 9000 && c.despues === 9500)
        && !Object.values(h[0].cambios).some(c => /guardada|analisis/.test(c.campo)), 'la corrección del administrador queda en el historial, sin las marcas de la captura: ' + JSON.stringify(h[0] && h[0].cambios));
      ok(adm.errores.length === 0, 'corrección sin errores de JavaScript ' + adm.errores);
      await adm.close();
    }
    await p.setViewportSize({width: 390, height: 844}); await espera(p, 200);
    await p.screenshot({path: '/tmp/p-telefono.png'});
    await p.setViewportSize({width: 1366, height: 900});
    await p.click('#cap-reporte .btn-link'); await espera(p, 300);
  }

  // ── 3. Otro supervisor y plazos (SPEC-012, reglas) ──
  {
    const db = baseConCatalogos();
    const p0 = sup; const a = await arbol(p0);
    const p = await abrir(b, '2432', {fecha: HOY, db: a});
    await abrirReporte(p, 'FLEXO', 'FL1', '2026-12-08', 1);
    ok(/solo lectura/.test(await txt(p, '#cap-reporte') || '') && await p.$eval('#barra', e => e.classList.contains('hide')), 'reporte de otro supervisor: solo lectura');
    await p.close();
    // Un borrador cuyo plazo ya pasó
    const borr = JSON.parse(JSON.stringify(a.prod.reportes['2026-12']['2026-12-08_FL1_1']));
    Object.assign(borr, {maquina: 'FL2', estado: 'borrador'}); delete borr.noCumplimiento; delete borr.cerradoEn;
    a.prod.reportes['2026-12']['2026-12-08_FL2_1'] = borr;
    const tarde = await abrir(b, '1237', {fecha: new Date(2026, 11, 10, 7, 0).getTime(), db: a});
    await abrirReporte(tarde, 'FLEXO', 'FL2', '2026-12-08', 1);
    ok(/Ya pasó el plazo/.test(await txt(tarde, '#cap-reporte') || ''), 'pasado el plazo el supervisor ya no termina su borrador');
    await tarde.close();
  }

  // ── 4. Pendientes y no trabajados (SPEC-010) ──
  {
    const p = sup;
    await p.click('#nav button:has-text("Pendientes")'); await espera(p, 500);
    const celda = (m, t) => p.$eval(`.celda[onclick="clicCelda('2026-12-08','${m}',${t})"]`, e => e.className + '|' + e.textContent).catch(() => null);
    ok(/debajo/.test(await celda('FL1', 1)), 'FL1 turno 1: debajo del objetivo');
    ok(/espera\|por capturar/.test(await celda('FL2', 2)), 'turno en curso: por capturar');
    ok(/espera\|por venir/.test(await celda('FL2', 3)), 'turno que no empieza: por venir');
    ok(/falta/.test(await p.$eval(`.celda[onclick="clicCelda('2026-12-07','FL2',1)"]`, e => e.className)), 'turno vencido sin registro: rojo');
    ok(/na/.test(await celda('RT5', 1)), 'RT5 no tiene turnos esperados');
    await p.click(`.celda[onclick="clicCelda('2026-12-07','FL2',1)"]`); await espera(p, 200);
    await p.click('text=No se trabajó'); await espera(p, 200);
    await p.selectOption('#nt-causa', 'falta_personal'); await espera(p, 100);
    await p.fill('.nt-det[data-d="persona_cubrir"]', 'Prensista de FL2'); await p.click('#nt-ok'); await espera(p, 500);
    ok(/nt\|no trabajado/.test(await p.$eval(`.celda[onclick="clicCelda('2026-12-07','FL2',1)"]`, e => e.className + '|' + e.textContent)), 'se marca no trabajado y la cuadrícula se actualiza');
    const res = await txt(p, '#pend-resumen');
    ok(/no trabajados/.test(res), 'resumen de pendientes: ' + res);
    // Capturar un turno marcado como no trabajado quita la marca
    await p.click(`.celda[onclick="clicCelda('2026-12-07','FL2',1)"]`); await espera(p, 200);
    await p.click('#modal .btn-2:has-text("Cancelar")'); await espera(p, 100);
    await p.click('#nav button:has-text("Captura")'); await espera(p, 200);
    await p.fill('#mt-fecha', '2026-12-07'); await p.selectOption('#mt-turno', '1'); await espera(p, 400);
    await p.click(`.mt-maq[onclick*="'2026-12-07','FL2',1"]`); await espera(p, 200);
    ok(/No se trabajó · falta de personal/.test(await p.$eval('.mt-maq[data-k="FL2"]', e => e.textContent)) && !!(await p.$('#nt-capturar')), 'en la lista abre su registro, con «Sí se trabajó: capturar el reporte»');
    await p.click('#nt-capturar'); await espera(p, 500);
    ok(!!(await p.$('#cf-si')), 'avisa que el turno estaba marcado como no trabajado');
    await p.click('#cf-si'); await espera(p, 400);
    const [t] = await tramos(p);
    await llenarTramo(p, t, {operadorNomina: 489, inicio: '06:00', fin: '14:00', op: 53000, etiqueta: 29745, cantidad: 40000,
      conceptos: [['paros','p_comedor',30]]});
    await p.click('#b-paso'); await espera(p, 400);
    if(await p.$('#m0-si')){ await p.click('#m0-si'); await espera(p, 700); }        // v1.23.0: «Sí, no hubo merma»
    const a = await arbol(p);
    ok(!(a.prod.noTrabajados && a.prod.noTrabajados['2026-12'] && a.prod.noTrabajados['2026-12']['2026-12-07_FL2_1']) && repDe(a, '2026-12-07_FL2_1'),
      'al guardar el reporte se quita la marca de no trabajado');
    ok(JSON.stringify(await p.evaluate(() => window.__rechazos)) === '[]', 'ninguna escritura rechazada por las reglas');
  }

  // ── 5. Consulta: solo lectura ──
  {
    const a = await arbol(sup);
    const p = await abrir(b, '900', {fecha: HOY, db: a});
    await p.click('#nav button:has-text("Reportes")'); await espera(p, 500);
    const filas = await p.$$eval('#rp-lista tr.clic', x => x.length);
    ok(filas === 2, 'consulta ve los reportes del mes: ' + filas);
    await p.click('#rp-lista tr.clic >> nth=0'); await espera(p, 500);
    ok(/Por qué no se cumplió/.test(await txt(p, '#modal-box') || '') && !(await p.$('#modal-box .btn-red')), 'detalle sin botón de anular');
    await p.click('#modal-box .btn-2'); await espera(p, 100);
    await p.click('#nav button:has-text("Acciones")'); await espera(p, 400);
    ok((await p.$$eval('#ac-lista .card', x => x.length)) === 2 && await p.$eval('#ac-nueva', e => e.classList.contains('hide')), 'consulta ve acciones pero no crea');
    ok(p.errores.length === 0, 'consulta sin errores ' + p.errores);
    await p.close();
  }

  // ── 6. Administrador: catálogos vacíos, semilla, objetivos, anular ──
  {
    const p = await abrir(b, '2058', {fecha: HOY, db: {prod: {}}});
    await espera(p, 400);
    ok(/carga los catálogos iniciales/.test(await txt(p, '#aviso-base') || ''), 'base vacía: avisa');
    ok(await p.$eval('#nav button.on', e => e.textContent) === 'Catálogos', 'el admin entra directo a Catálogos');
    await p.click('text=Cargar catálogos iniciales'); await espera(p, 200); await p.click('#cf-si'); await espera(p, 700);
    let a = await arbol(p);
    ok(Object.keys(a.prod.catalogos.conceptos).length === 63 && Object.keys(a.prod.catalogos.maquinas).join() === 'FL1,FL2,FL3,FL4,RT5,RT6,RT7,LAM1,DEP1,REF1,REF2,REF3,PEG1,PEG2,PEG3,REV1,REV2,REV3,REV4,REV6,REV8,COR1,COR2,COR3'
       && a.prod.catalogos.acondicionado && a.prod.catalogos.materiales.PETG, 'semilla cargada: objetivos por clave de Mantenimiento (con acondicionado, SPEC-020)');
    ok(a.prod.catalogos.areas.REFILADO.activa === false && a.prod.catalogos.areas.DIGITAL.activa === false, 'Refilado y Digital nacen inactivas');
    ok(a.prod.catalogos.familias.flexografia === 'FLEXO' && a.prod.catalogos.familias.digital === 'DIGITAL' && a.prod.catalogos.alias.LAM === 'LAM1', 'familias y claves del Excel en la semilla');
    ok(!a.prod.catalogos.maquinas.FL1.area && !a.prod.catalogos.maquinas.FL1.nombre, 'Producción no guarda nombre ni área de las máquinas');
    await p.click('text=Máquinas y objetivos'); await espera(p, 200);
    await p.click('#cat-cuerpo tr.clic >> nth=0'); await espera(p, 200);
    await p.fill('#eo-vel', '100'); await p.click('text=Calcular de metros y velocidad'); await p.fill('#eo-desde', '2026-12-09');
    await p.click('#em-ok'); await espera(p, 600);
    a = await arbol(p);
    const o = a.prod.catalogos.maquinas.FL1.objetivos;
    ok(o['2024-01-01'].velocidadMin === 95 && o['2026-12-09'].velocidadMin === 100 && Math.abs(o['2026-12-09'].disp[1] - 25000 / (100 * 480)) < 1e-6,
      'cambiar un objetivo crea una versión con fecha de inicio');
    await p.click('text=Turnos esperados'); await espera(p, 200);
    await p.click('button[onclick="alternarTurno(\'RT5\',1,1)"]'); await espera(p, 400);
    a = await arbol(p);
    ok(JSON.stringify(a.prod.catalogos.maquinas.RT5.esquema[1]) === JSON.stringify([1]) || JSON.stringify(a.prod.catalogos.maquinas.RT5.esquema[1]) === JSON.stringify({0: 1}), 'turnos esperados por máquina');
    await p.click('text=Conceptos'); await espera(p, 200);
    await p.click('text=Nuevo concepto'); await espera(p, 200);
    await p.fill('#ec-nom', 'Espera de montacargas'); await p.check('.ec-area[value="FLEXO"]'); await p.selectOption('#ec-cat', 'operacion');
    await p.click('#ec-ok'); await espera(p, 500);
    a = await arbol(p);
    ok(Object.values(a.prod.catalogos.conceptos).some(c => c.nombre === 'Espera de montacargas' && c.areas.FLEXO), 'concepto nuevo desde la app (SPEC-013)');
    ok(p.errores.length === 0, 'admin sin errores ' + p.errores);
    await p.close();
  }
  {
    const a = await arbol(sup);
    const p = await abrir(b, '2058', {fecha: HOY, db: a});
    await p.click('#nav button:has-text("Reportes")'); await espera(p, 500);
    await p.click('#rp-lista tr.clic >> nth=0'); await espera(p, 500);
    await p.click('#modal-box .btn-red'); await espera(p, 200);
    await p.fill('#pt-txt', 'Capturado dos veces por error'); await p.click('#pt-si'); await espera(p, 500);
    const a2 = await arbol(p);
    const an = Object.entries((a2.prod.anulados || {})['2026-12'] || {});
    ok(!repDe(a2, '2026-12-08_FL1_1') && !((a2.prod.resumen || {})['2026-12'] || {})['2026-12-08_FL1_1'], 'anular quita el reporte y su resumen');
    ok(an.length === 1 && /^2026-12-08_FL1_1_\d+$/.test(an[0][0]) && an[0][1].anulado.motivo === 'Capturado dos veces por error' && an[0][1].anulado.porNomina === '2058', 'queda la copia en anulados, con quién y por qué');
    ok(!Object.keys(a2.prod.ops || {}).some(k => Object.keys(a2.prod.ops[k].t || {}).some(e => e.startsWith('2026-12-08_FL1_1_'))), 'sus acumulados de OP se quitan');
    ok((await p.$$eval('#rp-lista tr.clic', x => x.length)) === 1, 'el anulado deja de aparecer en la lista');
    await p.selectOption('#rp-estado', 'anulado'); await espera(p, 400);
    ok(/Capturado dos veces por error/.test(await txt(p, '#rp-lista') || '') && /solo los ve el administrador/.test(await txt(p, '#rp-cuenta')), 'el administrador ve los anulados aparte');
    await p.click('#rp-lista tr.clic'); await espera(p, 500);
    ok(/Anulado por/.test(await txt(p, '#modal-box') || '') && !(await p.$('#modal-box .btn-red')) && !(await p.$('#modal-box button:has-text("Corregir")')), 'detalle del anulado, de solo lectura');
    await p.click('#modal-box button:has-text("Cerrar")'); await espera(p, 200);
    await p.selectOption('#rp-estado', ''); await espera(p, 200);
    // El turno queda libre: se abre en blanco
    await p.click('#nav button:has-text("Captura")'); await espera(p, 200);
    await abrirReporte(p, 'FLEXO', 'FL1', '2026-12-08', 1);
    ok(!/anulado/i.test(await txt(p, '#cap-reporte') || '') && (await tramos(p)).length === 1 && !(await p.$eval('[data-f="cantidad"]', e => e.value)), 'el turno anulado se captura de nuevo, en blanco');
    await p.click('#cap-reporte [data-c="volver"]'); await espera(p, 300);
    await p.click('#nav button:has-text("Reportes")'); await espera(p, 300);
    // Exportar
    await p.click('text=Exportar a Excel'); await espera(p, 200);
    await p.check('#ex-anul');
    const [descarga] = await Promise.all([p.waitForEvent('download', {timeout: 15000}), p.click('#ex-ok')]);
    await descarga.saveAs('/tmp/export-prueba.xlsx');
    ok(/Base_datos_produccion_2026-12\.xlsx/.test(descarga.suggestedFilename()), 'descarga el Excel: ' + descarga.suggestedFilename());
    try{
      const XLSX = require(require.resolve('xlsx-js-style', {paths: [process.env.NODE_PATH || '', '/home/claude/herr/node_modules']}));
      const wb = XLSX.readFile('/tmp/export-prueba.xlsx');
      const suc = XLSX.utils.sheet_to_json(wb.Sheets.SUCESOS || {}, {header: 1});
      ok(wb.SheetNames.includes('SUCESOS') && suc[0].join() === 'Fecha,Turno,Máquina,Supervisor,Causa principal,Tipo de suceso,Indicadores a los que pegó,Comentario,OP', 'el Excel trae la hoja de sucesos: ' + wb.SheetNames.join(','));
      const sin = XLSX.utils.sheet_to_json(wb.Sheets['TIEMPO SIN OP'] || {}, {header: 1});
      ok(sin.length && sin[0].join() === 'Fecha,Turno,Máquina,Supervisor,Desde,Hasta,Minutos,Causa,Cuenta como,Motivo,Nómina de quien debía trabajar,Detalle', 'y la del tiempo sin OP (SPEC-022)');
    }catch(e){ ok(false, 'no se pudo leer el Excel exportado: ' + e.message); }
    ok(p.errores.length === 0, 'anular y exportar sin errores ' + p.errores);
    await p.close();
  }

  // ── 6d. Tipo de etiqueta automático y conceptos en el orden en que se escogen (SPEC-006, SPEC-007, SPEC-021) ──
  {
    const p = await abrir(b, '1237', {fecha: HOY});
    await abrirReporte(p, 'FLEXO', 'FL1', '2026-12-08', 2);
    const [t] = await tramos(p);
    const sel = `[data-t="${t}"][data-f="tipoEtiqueta"]`, oculto = () => p.$eval('#tipo-' + t, e => e.classList.contains('hide'));
    ok(await oculto(), 'sin etiqueta no se pide el tipo');
    await llenarTramo(p, t, {operadorNomina: 489, inicio: '17:00', fin: '18:00', op: 50210, etiqueta: 30210, cantidad: 10000});
    ok(await p.inputValue(sel) === 'E' && await oculto() && /tipo E/.test(await txt(p, '#etq-' + t)), 'tipo «Envolvente» de la galería → E, sin pedirlo');
    await p.fill(`[data-t="${t}"][data-f="etiqueta"]`, '30211'); await p.press(`[data-t="${t}"][data-f="etiqueta"]`, 'Tab'); await espera(p, 400);
    ok(await p.inputValue(sel) === '' && !(await oculto()) && /no dice si es envolvente, manga o autoadherible \(dice «0»\)/.test(await txt(p, '#etq-' + t)),
      'la galería no dice el tipo: se pide a mano y se dice por qué');
    await p.fill(`[data-t="${t}"][data-f="etiqueta"]`, '30120'); await p.press(`[data-t="${t}"][data-f="etiqueta"]`, 'Tab'); await espera(p, 400);
    ok(await p.inputValue(sel) === 'M' && await oculto(), 'otra etiqueta cambia el tipo solo');
    // Paros y merma en el orden en que se escogen, no en el del catálogo
    const orden = [['paros', 'p_junta', 10], ['paros', 'p_reajustes', 12], ['paros', 'p_cambio_trabajo', 50], ['merma', 'm_rayas', 20], ['merma', 'm_cambio_cinta', 30]];
    for(const [tipo, id, v] of orden) await concepto(p, t, tipo, id, v);
    const vistos = async tipo => { await verOP(p, t, tipo); return p.$$eval('.reg', x => x.map(e => e.dataset.id)); };
    ok((await vistos('paros')).join() === 'p_junta,p_reajustes,p_cambio_trabajo' && (await vistos('merma')).join() === 'm_rayas,m_cambio_cinta', 'se apilan como se escogieron: ' + await vistos('paros'));
    // La ventana de un concepto registrado lo cambia o lo quita
    await verOP(p, t, 'paros');
    await p.click(`.reg[data-id="p_reajustes"]`); await espera(p, 150);
    ok(await p.inputValue('#mc-val') === '12' && await txt(p, '#mc-ok') === 'Guardar cambio' && !!(await p.$('#mc-quitar')), 'tocar un paro registrado abre su ventana para cambiarlo');
    await p.click('#mc-quitar'); await espera(p, 150);
    ok((await p.$$eval('.reg', x => x.map(e => e.dataset.id))).join() === 'p_junta,p_cambio_trabajo' && /Tiempo del turno/.test(await txt(p, '.tiempo')) && /Parada 60 min/.test(await txt(p, '.tleyenda')), '«Quitar de la lista» lo quita y el tiempo parado se ajusta');
    await concepto(p, t, 'paros', 'p_reajustes', 12);
    await espera(p, 4600);
    const a = await arbol(p), tr = Object.values(repDe(a, '2026-12-08_FL1_2').tramos)[0];
    ok(tr.tipoEtiqueta === 'M' && tr.tipoAuto === true && tr.paros.p_junta.n === 1 && tr.paros.p_cambio_trabajo.n === 3 && tr.paros.p_reajustes.n === 4, 'se guardan el tipo de la galería y el orden');
    await p.close();
    const p2 = await abrir(b, '1237', {fecha: HOY, db: a});
    await abrirReporte(p2, 'FLEXO', 'FL1', '2026-12-08', 2);
    ok(await pasoActual(p2) === 'paros', 'un borrador con la producción completa abre en paros y merma');
    ok((await p2.$$eval('.reg', x => x.map(e => e.dataset.id))).join() === 'p_junta,p_cambio_trabajo,p_reajustes', 'al volver a abrir conserva el orden');
    ok(p2.errores.length === 0 && p.errores.length === 0, 'tipo y orden sin errores ' + p.errores + p2.errores);
    await p2.close();
  }

  // ── 6f. Nómina del operador: solo números y que esté en el padrón ──
  {
    const p = await abrir(b, '1237', {fecha: HOY});
    await abrirReporte(p, 'FLEXO', 'FL4', '2026-12-08', 2);
    const [t] = await tramos(p);
    const sel = `[data-t="${t}"][data-f="operadorNomina"]`;
    await p.fill(sel, '489|'); await p.dispatchEvent(sel, 'change'); await espera(p, 400);
    ok(await p.inputValue(sel) === '489' && /ADRIAN GUADALUPE SOSA BAUTISTA/.test(await txt(p, '#pn-' + t)), 'la nómina se queda solo con números («489|» → 489) y trae el nombre');
    await p.fill(sel, '99999'); await p.dispatchEvent(sel, 'change'); await espera(p, 400);
    await llenarTramo(p, t, {inicio: '14:00', fin: '21:30', op: 50300, etiqueta: 30120, cantidad: 9000});
    ok(/La nómina 99999 no está en el padrón/.test(await txt(p, '#barra-falta') || ''), 'la barra dice que la nómina no está en el padrón: ' + await txt(p, '#barra-falta'));
    await p.click('#b-paso'); await espera(p, 500);
    ok(await pasoActual(p) === 'prod' && /La nómina 99999 no está en el padrón/.test(await txt(p, '#err-' + t) || ''), 'una nómina que no está en el padrón no deja avanzar: ' + await txt(p, '#err-' + t));
    ok(p.errores.length === 0, 'sin errores ' + p.errores);
    await p.close();
  }
  // ── 6e. Sigue la OP del turno anterior, «No se trabajó» desde la captura (SPEC-021) ──
  {
    const p = await abrir(b, '1237', {fecha: HOY});
    await abrirReporte(p, 'FLEXO', 'FL3', '2026-12-08', 1);
    let [t1] = await tramos(p);
    ok(!(await p.$('.copiar-ant')), 'sin turno anterior capturado no ofrece copiarlo');
    await llenarTramo(p, t1, {operadorNomina: 489, op: 50210, etiqueta: 30210, cantidad: 8000});
    await p.click('#b-paso'); await espera(p, 300);
    ok(await txt(p, '#b-paso') === 'Guardar la OP y pasar al análisis', 'con una sola OP el botón la guarda y pasa al análisis');
    ok(/Todavía no hay paros\. Si la máquina no paró, guarda la OP/.test(await txt(p, '.p2')), 'sin paros lo dice');
    // v1.23.0: sin merma pregunta si es correcto que quede en 0
    await p.click('#b-paso'); await espera(p, 400);
    ok(/La OP no tiene merma/.test(await txt(p, '#m0-tit') || '') && /¿Es correcto que la merma quede en 0\?/.test(await txt(p, '#modal-box'))
      && await txt(p, '#m0-si') === 'Sí, no hubo merma' && await txt(p, '#m0-no') === 'No, capturar merma', 'sin merma pregunta si es correcto que quede en 0');
    await p.click('#m0-no'); await espera(p, 300);
    ok(await pasoActual(p) === 'paros' && await p.evaluate(() => REP.tab) === 'merma' && await p.evaluate(t => !REP.data.tramos[t].guardada, t1), '«No, capturar merma»: no guarda y abre la pestaña Merma');
    await p.click('#b-paso'); await espera(p, 400);
    await p.click('#m0-si'); await espera(p, 700);
    ok(await pasoActual(p) === 'analisis' && /OP guardada/.test(await txt(p, '#toast')), 'guardada, pasa al análisis');
    ok(await p.evaluate(t => REP.data.tramos[t].mermaCero === true, t1), '«Sí, no hubo merma» queda anotado en la OP (no vuelve a preguntar)');
    ok(repDe(await arbol(p), '2026-12-08_FL3_1').tramos[t1].guardada === true, 'la OP guardada se envía en el borrador');
    // El turno siguiente ofrece seguir con la misma OP
    await p.click('[data-c="volver"]'); await espera(p, 600);
    await p.selectOption('#mt-turno', '2'); await espera(p, 300);
    await p.click(`.mt-maq[onclick*="'2026-12-08','FL3',2"]`); await espera(p, 900);
    const [t2] = await tramos(p);
    ok(/Sigue la OP del turno anterior/.test(await txt(p, '.copiar-ant') || '') && /OP 50210 · etiqueta 30210 · operador 489/.test(await txt(p, '.copiar-ant')), 'ofrece seguir con la OP del turno anterior');
    await p.click('.copiar-ant'); await espera(p, 500);
    ok(await p.inputValue(`[data-t="${t2}"][data-f="op"]`) === '50210' && await p.inputValue(`[data-t="${t2}"][data-f="etiqueta"]`) === '30210' && await p.inputValue(`[data-t="${t2}"][data-f="operadorNomina"]`) === '489'
      && await p.inputValue(`[data-t="${t2}"][data-f="cantidad"]`) === '' && !(await p.$('.copiar-ant')), 'copia OP, etiqueta y operador; la cantidad se escribe');
    await p.click('[data-c="volver"]'); await espera(p, 400);
    // «Este turno no se trabajó» desde un turno en blanco
    await p.selectOption('#mt-turno', '1'); await espera(p, 300);
    await p.click(`.mt-maq[onclick*="'2026-12-08','FL4',1"]`); await espera(p, 700);
    await p.click('[data-c="noTrabajado"]'); await espera(p, 200);
    await p.selectOption('#nt-causa', 'falta_personal'); await espera(p, 100);
    await p.click('#nt-ok'); await espera(p, 700);
    const a = await arbol(p);
    ok(a.prod.noTrabajados['2026-12']['2026-12-08_FL4_1'].causa === 'falta_personal' && !repDe(a, '2026-12-08_FL4_1'), '«Este turno no se trabajó» lo marca sin dejar reporte');
    ok(!(await p.$eval('#cap-turnos', e => e.classList.contains('hide'))) && /No se trabajó · falta de personal/.test(await p.$eval(`.mt-maq[onclick*="'2026-12-08','FL4',1"]`, e => e.textContent)), 'y regresa a Mis turnos con la máquina marcada');
    ok(p.errores.length === 0, 'turno anterior y no trabajado sin errores ' + p.errores);
    await p.close();
  }

  // ── 6f. Horario del turno y resultados imposibles (SPEC-006) ──
  {
    const p = await abrir(b, '1237', {fecha: HOY});
    await abrirReporte(p, 'FLEXO', 'FL4', '2026-12-08', 2);
    const [t] = await tramos(p);
    await llenarTramo(p, t, {operadorNomina: 489, inicio: '14:00', fin: '22:00', op: 54100, etiqueta: 30120, cantidad: 20000});
    ok(/La hora de fin \(22:00\) está fuera del turno 2, que es de 14:00 a 21:30/.test(await txt(p, '#err-' + t) || '') && await p.$eval(`[data-t="${t}"][data-f="fin"]`, e => e.classList.contains('inp-mal')),
      'fin después del turno: se avisa en cuanto se captura y la hora se marca');
    await p.click('#b-paso'); await espera(p, 300);
    ok(await pasoActual(p) === 'prod' && /Falta completar la producción/.test(await txt(p, '#toast') || ''), 'fuera de turno no avanza');
    await p.fill(`[data-t="${t}"][data-f="fin"]`, '21:30'); await p.press(`[data-t="${t}"][data-f="fin"]`, 'Tab'); await espera(p, 200);
    ok(!/fuera del turno/.test(await txt(p, '#err-' + t) || ''), 'dentro del turno, el aviso se quita');
    // Velocidad del doble o más del objetivo (100 m/min): no se captura
    await p.fill(`[data-t="${t}"][data-f="cantidad"]`, '100000'); await p.press(`[data-t="${t}"][data-f="cantidad"]`, 'Tab'); await espera(p, 200);
    ok(/el doble o más del objetivo \(100\)\. Es imposible/.test(await txt(p, '#err-' + t) || ''), 'velocidad de 222: imposible');
    // Productividad de más de 250% (con velocidad creíble): no se captura
    await p.fill(`[data-t="${t}"][data-f="cantidad"]`, '65000'); await p.press(`[data-t="${t}"][data-f="cantidad"]`, 'Tab'); await espera(p, 200);
    ok(/Productividad de 2[5-9]\d(\.\d)?%: más de 250%/.test(await txt(p, '#err-' + t) || '') && !/el doble/.test(await txt(p, '#err-' + t)), 'productividad de más de 250%: imposible: ' + await txt(p, '#err-' + t));
    await p.click('#b-paso'); await espera(p, 300);
    ok(await pasoActual(p) === 'prod', 'y no avanza');
    // De 150% a 250%: se pregunta en el análisis
    await p.fill(`[data-t="${t}"][data-f="cantidad"]`, '40000'); await p.press(`[data-t="${t}"][data-f="cantidad"]`, 'Tab'); await espera(p, 200);
    ok(/Productividad de 1[5-9]\d(\.\d)?%: en el análisis se te preguntará/.test(await txt(p, '#err-' + t) || ''), 'productividad de 150% a 250%: se avisa que se preguntará: ' + await txt(p, '#err-' + t));
    ok(await aAnalisis(p), 'llega al análisis');
    ok(/¿Es real\?/.test(await txt(p, '#pa-' + t) || '') && /confirmar la productividad/.test(await txt(p, '#barra-falta')), 'en el análisis pregunta si es real y no deja cerrar sin confirmarla');
    await p.click('#b-paso'); await espera(p, 300);
    ok(repDe(await arbol(p), '2026-12-08_FL4_2')?.estado !== 'cerrado', 'sin confirmar no cierra');
    await p.click(`[data-c="prodSi"][data-t="${t}"]`); await espera(p, 300);
    await cerrarTurnoCon(p);
    const r = repDe(await arbol(p), '2026-12-08_FL4_2'), tr = r && Object.values(r.tramos)[0];
    ok(r && r.estado === 'cerrado' && tr.prodConfirmada && tr.prodConfirmada.valor > 1.5 && tr.prodConfirmada.porNomina === '1237', 'confirmada, cierra y queda quién la confirmó');
    ok(p.errores.length === 0, 'límites sin errores ' + p.errores);
    await p.close();
  }

  // ── 6c. Anulados de la versión anterior (en su lugar con la marca) ──
  {
    const viejo = baseConCatalogos();
    const rv = {area: 'FLEXO', maquina: 'FL2', fecha: '2026-12-08', turno: 2, estado: 'cerrado', origen: 'app', supervisorNomina: '1237', supervisorNombre: 'X',
      limite: Date.now() + 86400000, tramos: {a: {op: '50127', cantidad: 5000, inicio: '14:00', fin: '15:10', operadorNomina: '20'}},
      anulado: {en: 1765230000000, porNomina: '2058', porNombre: 'MORENO GARCIA VICTOR', motivo: 'pruebas de trabajo'}};
    viejo.prod.reportes = {'2026-12': {'2026-12-08_FL2_2': rv}};
    viejo.prod.resumen = {'2026-12': {'2026-12-08_FL2_2': {area: 'FLEXO', maquina: 'FL2', fecha: '2026-12-08', turno: 2, estado: 'cerrado', anulado: true, L: 5000}}};
    const s1 = await abrir(b, '1237', {fecha: HOY, db: viejo});
    await s1.click('#nav button:has-text("Reportes")'); await espera(s1, 400);
    ok(!(await s1.$('#rp-estado option[value="anulado"]')) && !(await s1.$$eval('#rp-lista tr.clic', x => x.length)), 'el supervisor no ve anulados ni la opción');
    await s1.click('#nav button:has-text("Pendientes")'); await espera(s1, 300);
    ok(!/anulado/.test(await txt(s1, '#pg-pendientes') || ''), 'Pendientes no muestra el anulado');
    await s1.click('#nav button:has-text("Captura")'); await espera(s1, 200);
    await abrirReporte(s1, 'FLEXO', 'FL2', '2026-12-08', 2);
    ok(/reporte anulado con la versión anterior/.test(await txt(s1, '#cap-reporte') || ''), 'supervisor: el anulado viejo no se abre');
    await s1.close();
    const p = await abrir(b, '2058', {fecha: HOY, db: viejo});
    await p.click('#nav button:has-text("Reportes")'); await espera(p, 800);
    const a = await arbol(p);
    ok(!repDe(a, '2026-12-08_FL2_2') && !((a.prod.resumen || {})['2026-12'] || {})['2026-12-08_FL2_2'] && a.prod.anulados['2026-12']['2026-12-08_FL2_2_1765230000000'].anulado.motivo === 'pruebas de trabajo',
      'al abrir Reportes, el administrador mueve el anulado viejo con su mismo motivo');
    ok(p.errores.length === 0, 'anulados viejos sin errores ' + p.errores);
    await p.close();
  }
  {
    // Reglas de la 1.1 (sin anulados/) todavía publicadas: no se pisa nada y se dice qué falta
    const viejas = JSON.parse(JSON.stringify(require('../herramientas/reglas.js')));
    delete viejas.rules.prod.anulados;
    const viejo = baseConCatalogos();
    viejo.prod.reportes = {'2026-12': {'2026-12-08_FL2_2': {area: 'FLEXO', maquina: 'FL2', fecha: '2026-12-08', turno: 2, estado: 'cerrado', origen: 'app',
      supervisorNomina: '1237', supervisorNombre: 'X', limite: Date.now() + 86400000, tramos: {a: {op: '50127', cantidad: 5000}},
      anulado: {en: 1, porNomina: '2058', motivo: 'pruebas de trabajo'}}}};
    const p = await abrir(b, '2058', {fecha: HOY, db: viejo, reglas: viejas});
    await p.click('#nav button:has-text("Captura")'); await espera(p, 200);
    await abrirReporte(p, 'FLEXO', 'FL2', '2026-12-08', 2);
    ok(/no se pudo quitar.*faltan publicar sus reglas nuevas/.test(await txt(p, '#cap-reporte') || '') && !(await p.$('.tramo')), 'sin las reglas nuevas no abre en blanco encima del anulado');
    ok(repDe(await arbol(p), '2026-12-08_FL2_2').anulado.motivo === 'pruebas de trabajo', 'el anulado queda intacto');
    await p.close();
  }

  // ── 6a. Corrida de prueba: se ve en el turno, no cuenta en indicadores (SPEC-006) ──
  {
    const p = await abrir(b, '1237', {fecha: HOY});
    await abrirReporte(p, 'ROTO', 'RT6', '2026-12-08', 2);
    const [t] = await tramos(p);
    await llenarTramo(p, t, {operadorNomina: 489, inicio: '15:24', fin: '20:25', op: 52620, etiqueta: 30120, cantidad: 12000,
      conceptos: [['paros', 'p_comedor', 30]]});
    await irAPaso(p, 'prod');
    await p.click(`#tr-${t} details.extra summary`); await espera(p, 100);
    ok(/Corrida de prueba/.test(await p.$eval(`[data-t="${t}"][data-f="prueba"]`, e => e.closest('label').textContent)), 'la casilla dice «Corrida de prueba»');
    await p.check(`[data-t="${t}"][data-f="prueba"]`); await espera(p, 200);
    ok(await aAnalisis(p, {huecos: 'programa'}), 'llega al análisis (el resto del turno: sin programa)');
    const res = await txt(p, '.an-res');
    ok(/Solo hubo corrida de prueba: no se evalúa/.test(res) && /Producido 12,000 m · paros 179 min/.test(res) && !(await p.$('.an-why')), 'turno solo de prueba: muestra metros y paros (30 de la prueba y 149 sin programa), sin pedir explicación: ' + res);
    await espera(p, 4600);
    const r = (await arbol(p)).prod.resumen['2026-12']['2026-12-08_RT6_2'];
    ok(r && r.L === 0 && r.prueba && r.prueba.L === 12000 && r.prueba.P === 30, 'el resumen guarda la prueba aparte');
    await p.click('#nav button:has-text("Reportes")'); await espera(p, 400);
    ok(/12,000\s*incl\. prueba/.test(await p.$eval('#rp-lista tr:has-text("RT6")', e => e.textContent)), 'Reportes muestra los metros de la prueba');
    ok(p.errores.length === 0, 'corrida de prueba sin errores ' + p.errores);
    await p.close();
  }

  // ── 6b. Catálogos de la suite: máquinas de Mantenimiento y etiquetas de Calidad (SPEC-003, SPEC-006) ──
  {
    const p = await abrir(b, '2058', {fecha: HOY});
    await p.click('#nav button:has-text("Captura")'); await espera(p, 300);
    // Las máquinas de su lista y las de «Otra máquina», por área
    const capturables = async () => {
      const l = await p.$$eval('#cap-turnos .mt-maq[data-k]', x => x.map(e => [e.dataset.area, e.dataset.k, e.textContent.replace(/\s+/g, ' ')]));
      await p.click('#mt-otra'); await espera(p, 150);
      const o = await p.$$eval('.mo-area', x => [].concat(...x.map(a => [...a.querySelectorAll('[data-k]')].map(b => [a.dataset.area, b.dataset.k, b.textContent]))));
      await p.evaluate(() => cerrarModal());
      return l.concat(o);
    };
    let cap = await capturables();
    const areas = [...new Set(cap.map(x => x[0]))].sort();
    ok(areas.join() === 'DEPURADO,FLEXO,LAMINADO,ROTO', 'solo áreas activas: ' + areas);
    ok(cap.filter(x => x[0] === 'LAMINADO').map(x => x[1]).join() === 'LAM1', 'laminado: la LAM1 de Mantenimiento');
    const dep = cap.filter(x => x[0] === 'DEPURADO');
    ok(dep.length === 1 && dep[0][1] === 'DEP1' && /Depuradora de impresión/.test(dep[0][2]), 'depurado: la DEP1 con su descripción de Mantenimiento: ' + JSON.stringify(dep));
    const rech = await p.evaluate(() => window.__rechazos.filter(r => /^manto:/.test(r.lectura || '')).length);
    ok(rech === 0, 'la lectura de máquinas pasa las reglas de Mantenimiento');
    const otras = await p.evaluate(async () => { const r = []; for(const ruta of ['manto_db/ots', 'manto_db/personal', 'manto_db']){
      try{ await firebase.app('manto').database().ref(ruta).once('value'); r.push(ruta + ':leyó'); }catch(e){ r.push(ruta + ':negado'); } } return r.join(); });
    ok(otras === 'manto_db/ots:negado,manto_db/personal:negado,manto_db:negado', 'con su credencial no lee nada más de Mantenimiento: ' + otras);
    // Catálogos → Máquinas
    await p.click('#nav button:has-text("Catálogos")'); await espera(p, 200);
    await p.click('text=Máquinas y objetivos'); await espera(p, 300);
    const filas = await p.$$eval('#cat-cuerpo tr.clic td:first-child', x => x.map(e => e.textContent));
    ok(filas.join() === 'FL1,FL2,FL3,FL4,RT5,RT6,RT7,LAM1,DEP1,REF1,REV5,OME1', 'máquinas de Mantenimiento por área, sin infraestructura ni familias sin área: ' + filas);
    ok(!(await p.$('text=Agregar máquina')), 'las máquinas no se dan de alta en Producción');
    const rev5 = await p.$eval('#cat-cuerpo tr.clic:has-text("REV5")', e => e.textContent);
    ok(/inactiva en Mantenimiento/.test(rev5), 'una máquina inactiva en Mantenimiento se marca así');
    // Familia sin área → asignarla
    ok(/Serigrafía/.test(await txt(p, '#cat-cuerpo') || ''), 'muestra la familia que todavía no tiene área');
    await p.selectOption('#cat-cuerpo tr:has-text("Serigrafía") select', 'DIGITAL'); await espera(p, 500);
    let a = await arbol(p);
    ok(a.prod.catalogos.familias.serigrafia === 'DIGITAL' && (await p.$$eval('#cat-cuerpo tr.clic td:first-child', x => x.map(e => e.textContent))).includes('SER1'), 'asignar área a una familia trae sus máquinas');
    // Dejar de capturar una máquina
    await p.click('#cat-cuerpo tr.clic:has-text("DEP1")'); await espera(p, 200);
    await p.uncheck('#em-captura'); await p.click('#em-ok'); await espera(p, 600);
    a = await arbol(p);
    ok(a.prod.catalogos.maquinas.DEP1.captura === false && !a.prod.catalogos.maquinas.DEP1.objetivos, 'apagar la captura guarda solo eso');
    ok(/no se captura/.test(await p.$eval('#cat-cuerpo tr.clic:has-text("DEP1")', e => e.textContent)), 'la DEP1 queda como «no se captura»');
    await p.click('#nav button:has-text("Captura")'); await espera(p, 300);
    cap = await capturables();
    ok(!cap.some(x => x[1] === 'DEP1'), 'y ya no aparece para capturar');
    // Claves del Excel
    await p.click('#nav button:has-text("Catálogos")'); await espera(p, 200);
    await p.click('text=Máquinas y objetivos'); await espera(p, 300);
    const al = await p.$eval('#cat-cuerpo .card:has-text("Claves del Excel")', e => e.textContent.replace(/\s+/g, ' '));
    ok(/LAM\s*LAM1/.test(al) && /DEP\s*DEP1/.test(al), 'claves del Excel: LAM → LAM1, DEP → DEP1');
    // Mantenimiento deja de responder: se usa la copia de este equipo
    await p.evaluate(() => window.__caer('manto', true));
    await p.click('text=Volver a leer de Mantenimiento'); await espera(p, 500);
    ok(/copia de este equipo/.test(await txt(p, '#aviso-base') || '') && (await p.$$eval('#cat-cuerpo tr.clic', x => x.length)) >= 12, 'Mantenimiento caído: avisa y sigue con la copia guardada');
    // Etiquetas: consulta a la galería de Calidad
    await p.click('text=Etiquetas'); await espera(p, 200);
    ok(/galería de Control de Procesos/.test(await txt(p, '#cat-cuerpo') || '') && !(await p.$('input[type=file]')), 'etiquetas: ya no se cargan desde Excel');
    await p.fill('#et-buscar', '812'); await p.click('#et-ok'); await espera(p, 300);
    ok(/00812 · ETIQUETA CORTA/.test(await txt(p, '#et-res') || ''), 'consulta con la clave de Calidad (812 → 00812)');
    await p.fill('#et-buscar', '99999'); await p.press('#et-buscar', 'Enter'); await espera(p, 300);
    ok(/No está en la galería/.test(await txt(p, '#et-res') || ''), 'etiqueta que no existe');
    ok(p.errores.length === 0, 'catálogos de la suite sin errores ' + p.errores);
    await p.close();
  }
  {
    const p = await abrir(b, '1237', {fecha: HOY, mantoCaido: true});
    await espera(p, 300);
    ok(/No se pudo leer el catálogo de máquinas de Mantenimiento/.test(await txt(p, '#aviso-base') || ''), 'sin Mantenimiento ni copia: lo dice');
    ok(p.errores.length === 0, 'sin Mantenimiento no truena ' + p.errores);
    await p.close();
  }
  {
    const p = await abrir(b, '1237', {fecha: HOY, calidadCaida: true});
    await abrirReporte(p, 'FLEXO', 'FL2', '2026-12-08', 1);
    const [t] = await tramos(p);
    await llenarTramo(p, t, {operadorNomina: 489, inicio: '06:00', fin: '14:00', op: 54000, etiqueta: 30120, cantidad: 20000});
    ok(/No se pudo consultar la galería/.test(await txt(p, '#etq-' + t) || ''), 'Calidad caída: avisa y pide el tipo a mano');
    await p.selectOption(`[data-t="${t}"][data-f="tipoEtiqueta"]`, 'M'); await espera(p, 100);
    await espera(p, 4600);
    const a = await arbol(p);
    const r = repDe(a, '2026-12-08_FL2_1'), tr = r && Object.values(r.tramos)[0];
    ok(tr && tr.tipoEtiqueta === 'M' && !('etiquetaSinConsulta' in tr) && !tr.etiquetaNombre, 'el reporte se guarda con el tipo a mano y sin la marca interna');
    ok(p.errores.length === 0, 'sin Calidad no truena ' + p.errores);
    await p.close();
  }

  // ── 7. Teléfono ──
  {
    const a = await arbol(sup);
    const p = await abrir(b, '1237', {fecha: HOY, db: a, viewport: {width: 390, height: 844}});
    const anchoMT = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(anchoMT <= 392, 'Mis turnos en el teléfono, sin desplazamiento lateral: ' + anchoMT);
    await abrirReporte(p, 'ROTO', 'RT7', '2026-12-08', 2);
    const anchos = [];
    const [t] = await tramos(p);
    anchos.push(await p.evaluate(() => document.documentElement.scrollWidth));
    await llenarTramo(p, t, {operadorNomina: 489, op: 50999, etiqueta: 30120, cantidad: 9000, conceptos: [['paros', 'p_comedor', 30]]});
    anchos.push(await p.evaluate(() => document.documentElement.scrollWidth));
    await p.click(`.tile[data-c="add"][data-tipo="paros"] >> nth=0`); await espera(p, 200);
    ok(await p.$eval('#modal', e => e.classList.contains('hoja')), 'la ventana del concepto sale como hoja desde abajo');
    await p.screenshot({path: '/tmp/p-telefono-hoja.png'});
    await p.click('#mc-no'); await espera(p, 100);
    ok(await aAnalisis(p), 'llega al análisis en el teléfono');
    anchos.push(await p.evaluate(() => document.documentElement.scrollWidth));
    ok(anchos.every(x => x <= 392), 'en el teléfono no hay desplazamiento lateral en ningún paso: ' + anchos);
    await p.screenshot({path: '/tmp/p-telefono-nuevo.png', fullPage: true});
    await p.click('#nav button:has-text("Pendientes")'); await espera(p, 500);
    await p.screenshot({path: '/tmp/p-pendientes-tel.png', fullPage: true});
    ok(p.errores.length === 0, 'teléfono sin errores ' + p.errores);
    await p.close();
  }
  await sup.close();
  await b.close();
  console.log(`\napp: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
