// Captura v1.23.0: el tiempo sin OP se pregunta al dar «Siguiente», la ventana de
// paros y merma no pierde lo capturado si se guarda mientras está abierta, Comedor
// con 15/30/45, la pregunta de merma en 0, los indicadores por OP (pestañas) y
// «¿Por qué no se cumplió?» por OP. Con Firebase simulado y las reglas reales.
//   NODE_PATH=$(npm root -g) node pruebas/analisis-op.test.js
const {abrir, espera, txt, arbol, chromium, baseConCatalogos, abrirSelector, llenarOP, verOP, concepto, aAnalisis, suceso, pasoActual} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const HOY = new Date(2026, 11, 16, 15, 0).getTime();          // miércoles 16 dic 2026, 15:00
const repDe = (a, id) => ((a.prod.reportes || {})[id.slice(0, 7)] || {})[id];
const resDe = (a, id) => ((a.prod.resumen || {})[id.slice(0, 7)] || {})[id];
const tramos = p => p.$$eval('.tramo', x => x.map(e => e.id.replace('tr-', '')));
const COM = 'Se registró con detalle lo que pasó en esta OP durante el turno';
// Paros para que la OP quede en `fd` veces su disponibilidad objetivo, y metros para `fv` veces su velocidad objetivo
const parosPara = (p, t, fd) => p.evaluate(([t, fd]) => { const c = calcularReporte(REP.data, REP.id).porTramo[t]; return Math.floor(c.M * (1 - Math.min(1, c.objDisp * fd))); }, [t, fd]);
const metrosPara = (p, t, fv) => p.evaluate(([t, fv]) => { const c = calcularReporte(REP.data, REP.id).porTramo[t]; return Math.ceil(c.objVel * fv * (c.M - c.P)); }, [t, fv]);
/** Dos OP en el turno 1 (06:00 a 14:00): horas, paros y la velocidad de cada una. */
async function dosOP(p, maq, a, b){
  await abrirSelector(p, 'FLEXO', maq, '2026-12-15', 1);
  const [t1] = await tramos(p);
  await llenarOP(p, t1, {operadorNomina: 489, inicio: a.ini, fin: a.fin, op: a.op, etiqueta: 30120});
  await p.click('[data-c="agregarOP"]'); await espera(p, 300);
  const t2 = (await tramos(p)).find(x => x !== t1);
  await llenarOP(p, t2, {operadorNomina: 489, inicio: b.ini, fin: b.fin, op: b.op, etiqueta: 30120});
  for(const [t, x] of [[t1, a], [t2, b]]){
    const P = x.paros != null ? x.paros : await parosPara(p, t, 1.25);
    if(P > 0) await concepto(p, t, 'paros', x.concepto || 'p_reajustes', P, x.det);
    await llenarOP(p, t, {cantidad: await metrosPara(p, t, x.vel)});
  }
  return [t1, t2];
}

(async () => {
  const b = await chromium.launch();

  // ── 1. Indicadores por OP y «¿Por qué no se cumplió?» por OP ──
  {
    const p = await abrir(b, '1237', {fecha: HOY, db: baseConCatalogos()});
    const [t1, t2] = await dosOP(p, 'FL1', {ini: '06:00', fin: '10:00', op: 55001, vel: 0.9},
      {ini: '10:00', fin: '14:00', op: 55002, vel: 0.5, concepto: 'p_falla_mecanica', paros: 100, det: {que_fallo: 'Rodillo de impresión'}});
    ok(await aAnalisis(p), 'llega al análisis');
    const est = await p.evaluate(() => ({turno: REP.calc.fuera.map(f => f.id), ops: Object.fromEntries(Object.entries(REP.calc.porOP).map(([k, o]) => [k, o.fuera.map(f => f.id)])),
      P: Object.fromEntries(Object.entries(REP.calc.porOP).map(([k, o]) => [k, o.turno.P]))}));
    ok(est.turno.length && est.ops[t1].join() === 'velocidad' && est.ops[t2].length >= 2, 'el turno y las dos OP quedan debajo: ' + JSON.stringify(est));
    // Pestañas en la tarjeta de indicadores
    const tabs = await p.$$eval('#an-ver button', x => x.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    ok(tabs.join('|') === 'Turno completo ✗|OP 1 · 55001 ✗|OP 2 · 55002 ✗' && await p.$eval('#an-ver button.on', e => e.dataset.k) === 'turno',
      'pestañas: Turno completo (abierta) y una por OP, con ✗ si quedó debajo: ' + tabs.join('|'));
    await p.click(`[data-c="anVer"][data-k="${t1}"]`); await espera(p, 200);
    const vel1 = await p.evaluate(t => REP.calc.porOP[t].turno.vel, t1);
    ok(/1 indicador debajo del objetivo en OP 1 · 55001/.test(await txt(p, '#an-banner')) && /06:00 a 10:00 · Solo para ver esta OP: el turno se evalúa completo/.test(await txt(p, '#an-nota-op'))
      && (await txt(p, '#an-res')).includes(vel1.toLocaleString('es-MX', {minimumFractionDigits: 1, maximumFractionDigits: 1})), 'la OP 1 se ve por separado, con su velocidad (' + vel1.toFixed(1) + ')');
    ok(/¿Dónde se perdió el tiempo\? · OP 1 · 55001/.test(await txt(p, '#an-perd')) && /Reajustes/.test(await txt(p, '#an-perd')) && !/Falla mecánica/.test(await txt(p, '#an-perd')),
      '«¿Dónde se perdió el tiempo?» muestra solo lo de la OP 1');
    ok(/OP 1 · 55001/.test(await txt(p, '#an-sec-t')), 'el «¿Por qué no se cumplió?» se va a la OP 1');
    await p.click('[data-c="anVer"][data-k="turno"]'); await espera(p, 200);
    ok(/indicadores? debajo del objetivo$/.test((await txt(p, '.an-banner')).trim()) && /Falla mecánica/.test(await txt(p, '#an-perd')) && /Reajustes/.test(await txt(p, '#an-perd')),
      '«Turno completo» regresa al turno y sus pérdidas');
    // Un apartado por OP debajo, en pestañas
    const sec = await p.$$eval('#an-secs [data-c="anSec"]', x => x.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
    ok(sec.join('|') === 'OP 1 · 55001 •|OP 2 · 55002 •' && /Explica cada OP que quedó debajo del objetivo/.test(await txt(p, '#an-secs')), 'el análisis tiene una pestaña por OP debajo: ' + sec.join('|'));
    await p.click('#b-paso'); await espera(p, 400);
    ok(/Para cerrar falta: OP 1 · 55001: registrar al menos un suceso, OP 2 · 55002: registrar al menos un suceso/.test(await txt(p, '#toast'))
      && repDe(await arbol(p), '2026-12-15_FL1_1').estado === 'borrador', 'sin explicar las dos OP no cierra: ' + await txt(p, '#toast'));
    await p.click(`[data-c="anSec"][data-k="${t1}"]`); await espera(p, 200);
    ok(await p.$$eval('#suc-0 .suc-ind input', x => x.map(e => e.dataset.ind).join()) === 'velocidad', 'en la OP 1 solo se marca su indicador debajo (velocidad)');
    await suceso(p, 0, 'velocidad_ideal', COM + ' 1', ['velocidad']);
    ok(/OP 1 · 55001 ✓/.test(await txt(p, '#an-secs')), 'la OP 1 queda explicada (✓)');
    await p.click('#b-paso'); await espera(p, 500);
    ok(/Para cerrar falta: OP 2 · 55002: registrar al menos un suceso/.test(await txt(p, '#toast')) && !/OP 1/.test(await txt(p, '#toast')) && /OP 2 · 55002/.test(await txt(p, '#an-sec-t')),
      'al intentar cerrar abre la OP que falta');
    const f2 = await p.evaluate(t => REP.calc.porOP[t].fuera.map(f => f.id), t2);
    ok(/mantenimiento\*/.test((await p.$$eval('#an-causas .causa', x => x.map(e => e.dataset.causa + (e.classList.contains('on') ? '*' : '')))).join()) && /en esta OP/.test(await txt(p, '#an-sec')),
      'la causa que sugiere es la de la OP 2 (falla mecánica)');
    await suceso(p, 0, 'herramental', COM + ' 2', f2);
    // Se guarda en el borrador por OP
    await espera(p, 4600);
    const borr = repDe(await arbol(p), '2026-12-15_FL1_1');
    ok(borr.analisis && borr.analisis.sec && Object.keys(borr.analisis.sec).sort().join() === [t1, t2].sort().join(), 'el borrador guarda el análisis de cada OP');
    await p.click('#b-paso'); await espera(p, 900);
    const a = await arbol(p), r = repDe(a, '2026-12-15_FL1_1'), nc = r.noCumplimiento || {}, s = nc.secciones || {};
    const mayor = est.P[t2] > est.P[t1] ? t2 : t1;
    ok(r.estado === 'cerrado' && Object.keys(s).sort().join() === [t1, t2].sort().join() && s[t1].titulo === 'OP 1 · 55001' && s[t1].op === '55001' && s[t1].orden === 1
      && Object.values(s[t1].indicadores).map(f => f.id).join() === 'velocidad' && s[t2].causaPrincipal === 'mantenimiento', 'se cierra con la explicación de cada OP');
    ok(nc.causaPrincipal === s[mayor].causaPrincipal && resDe(a, '2026-12-15_FL1_1').causa === nc.causaPrincipal, 'la causa del turno es la de la OP con más paros: ' + nc.causaPrincipal);
    const suc = Object.values(nc.sucesos || {});
    ok(suc.length === 2 && suc[0].seccion === t1 && suc[0].de === 'OP 1 · 55001' && suc[1].seccion === t2 && /^OP 1 · 55001: .* \| OP 2 · 55002: /.test(nc.explicacion), 'cada suceso dice de qué OP es: ' + nc.explicacion);
    const fin = (await txt(p, '#cap-cerrado')).replace(/\s+/g, ' ');
    ok(/OP 1 · 55001: \S+/.test(fin) && /OP 2 · 55002: Mantenimiento/.test(fin), 'al cerrar dice la causa de cada OP: ' + fin);
    // Detalle de solo lectura y Excel
    await p.evaluate(() => abrirReporte('2026-12-15', 'FL1', 1)); await espera(p, 600);
    const det = (await txt(p, '#det-explicacion') || '').replace(/\s+/g, ' ');
    ok(/OP 1 · 55001 · debajo: Velocidad/.test(det) && /OP 2 · 55002/.test(det) && /causa del turno/.test(det), 'el detalle muestra la explicación por OP');
    const hojas = await p.evaluate(async () => {
      await cargarXLSX(); let libro = null; const w = XLSX.writeFile; XLSX.writeFile = l => { libro = l; };
      try{ await exportar('2026-12', '2026-12', false, () => {}); } finally { XLSX.writeFile = w; }
      const imp = XLSX.utils.sheet_to_json(libro.Sheets['REPORTE IMPRESIÓN'], {header: 1}), ci = imp[0].indexOf('Cliente');
      return {nc: XLSX.utils.sheet_to_json(libro.Sheets['NO CUMPLIMIENTO'], {header: 1}), suc: XLSX.utils.sheet_to_json(libro.Sheets.SUCESOS, {header: 1}),
        cli: ci < 0 ? null : imp.slice(1).map(f => f[ci])};
    });
    ok(hojas.nc.length === 3 && hojas.nc[0][9] === 'OP' && hojas.nc[1][9] === 'OP 1 · 55001' && hojas.nc[2][9] === 'OP 2 · 55002' && hojas.nc[2][5] === 'Mantenimiento',
      'NO CUMPLIMIENTO: un renglón por OP, con la OP al final: ' + JSON.stringify(hojas.nc[1]));
    ok(hojas.suc.length === 3 && hojas.suc[0][8] === 'OP' && hojas.suc[1][8] === 'OP 1 · 55001', 'SUCESOS también dice la OP');
    ok(hojas.cli && hojas.cli.length >= 2 && hojas.cli.every(c => c === 'ALEN DEL NORTE'), 'v1.24.5: la columna Cliente lleva el de la galería que quedó en cada OP: ' + JSON.stringify(hojas.cli));
    ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
    await p.close();
  }

  // ── 2. El turno cumple aunque una OP no: no se pide explicación ──
  {
    const p = await abrir(b, '1237', {fecha: HOY, db: baseConCatalogos()});
    const [, t2] = await dosOP(p, 'FL2', {ini: '06:00', fin: '10:00', op: 55011, vel: 1.15}, {ini: '10:00', fin: '14:00', op: 55012, vel: 0.95});
    ok(await aAnalisis(p), 'llega al análisis');
    ok(await p.evaluate(() => REP.calc.fuera.length) === 0 && await p.evaluate(t => REP.calc.porOP[t].fuera.map(f => f.id).join(), t2) === 'velocidad', 'el turno cumple; la OP 2 quedó debajo en velocidad');
    ok(/Turno en objetivo/.test(await txt(p, '.an-banner')) && /Todo en objetivo/.test(await txt(p, '.an-ok')) && !(await p.$('.an-why')), 'no pide «¿Por qué no se cumplió?»');
    ok(/OP 2 · 55012 ✗/.test(await txt(p, '#an-ver')), 'la pestaña de la OP 2 dice que quedó debajo');
    await p.click(`[data-c="anVer"][data-k="${t2}"]`); await espera(p, 200);
    ok(/1 indicador debajo del objetivo en OP 2 · 55012/.test(await txt(p, '#an-banner')) && !(await p.$('.an-why')), 'se puede ver, solo como información');
    await p.click('#b-paso'); await espera(p, 900);
    const r = repDe(await arbol(p), '2026-12-15_FL2_1');
    ok(r.estado === 'cerrado' && !r.noCumplimiento, 'cierra sin explicación');
    ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
    await p.close();
  }

  // ── 3. Lo bajó el tiempo sin OP (en medio del turno): «Turno completo» ──
  {
    const p = await abrir(b, '1237', {fecha: HOY, db: baseConCatalogos()});
    await dosOP(p, 'FL3', {ini: '06:00', fin: '08:30', op: 55021, vel: 1.05}, {ini: '11:30', fin: '14:00', op: 55022, vel: 1.05});
    await p.click('[data-c="paso"][data-p="prod"]').catch(() => {}); await espera(p, 200);
    ok(!(await p.$('#hu-0830')), 'mientras captura no pregunta por el rato de en medio');
    await p.click('#b-paso'); await espera(p, 400);
    ok(await pasoActual(p) === 'prod' && /La máquina no tiene OP de 08:30 a 11:30 \(180 min\)\. ¿Por qué no trabajó\?/.test(await txt(p, '#hu-0830') || '')
      && !(await p.$('#hu-0830 [data-causa="_otro"]')), '«Siguiente» pregunta por el rato de en medio, sin la opción de otro supervisor');
    ok(/Falta decir por qué no trabajó la máquina de 08:30 a 11:30\.$/.test(await txt(p, '#barra-falta')), 'la barra lo pide: ' + await txt(p, '#barra-falta'));
    await p.click('[data-c="hcausa"][data-h="0830"][data-causa="mantenimiento"]'); await espera(p, 200);
    ok(await aAnalisis(p), 'explicado, llega al análisis');
    const secs = await p.evaluate(() => seccionesAnalisis(REP.calc).map(s => s.k + ':' + s.fuera.map(f => f.id).join('+')));
    ok(secs.length === 1 && /^turno:/.test(secs[0]) && /productividad/.test(secs[0]) && await p.evaluate(() => Object.values(REP.calc.porOP).every(o => !o.fuera.length)),
      'las OP cumplen; lo que el turno tiene debajo va en «Turno completo»: ' + secs);
    ok(/Turno completo/.test(await txt(p, '#an-sec-t')) && /lo bajó el tiempo del turno sin OP/.test(await txt(p, '#an-sec-t')), 'dice que lo bajó el tiempo sin OP');
    const fu = await p.evaluate(() => seccionesAnalisis(REP.calc)[0].fuera.map(f => f.id));
    await suceso(p, 0, 'falla_mp', COM, fu);
    await p.click('#b-paso'); await espera(p, 900);
    const r = repDe(await arbol(p), '2026-12-15_FL3_1');
    ok(r.estado === 'cerrado' && r.noCumplimiento && Object.keys(r.noCumplimiento.secciones).join() === 'turno' && r.noCumplimiento.secciones.turno.titulo === 'Turno completo'
      && r.sinOP['0830'].causa === 'mantenimiento', 'se cierra con el apartado del turno completo');
    ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
    await p.close();
  }

  // ── 4. La ventana de paros y merma no pierde lo capturado; Comedor con 15, 30 y 45 ──
  {
    const p = await abrir(b, '1237', {fecha: HOY, db: baseConCatalogos()});
    await abrirSelector(p, 'FLEXO', 'FL4', '2026-12-15', 1);
    const [t] = await tramos(p);
    await llenarOP(p, t, {operadorNomina: 489, op: 55031, etiqueta: 30120, cantidad: 20000});
    await verOP(p, t, 'paros');
    await p.click(`.tile[data-c="add"][data-t="${t}"][data-id="p_comedor"]`); await espera(p, 150);
    ok(await p.$$eval('.mc-rapidos button', x => x.map(e => e.textContent).join()) === '15,30,45' && !!(await p.$('#mc-val')), 'Comedor: solo 15, 30 y 45, y la caja para otro tiempo');
    await p.click('.mc-rapidos [data-v="30"]'); await espera(p, 80);
    // El guardado automático llega con la ventana abierta y cambia los datos del reporte
    const cambio = await p.evaluate(async () => { const antes = REP.data; REP.sucio = true; await guardar('borrador', {silencioso: true}); return REP.data !== antes; });
    await p.click('#mc-ok'); await espera(p, 200);
    ok(cambio && await p.evaluate(t => (((REP.data.tramos[t].paros || {}).p_comedor) || {}).min, t) === 30 && !!(await p.$('.reg[data-id="p_comedor"]')),
      'si se guarda con la ventana abierta, «Agregar» sí agrega el paro');
    await espera(p, 4600);
    ok(((repDe(await arbol(p), '2026-12-15_FL4_1').tramos[t].paros || {}).p_comedor || {}).min === 30, 'y se envía');
    await p.click('.reg[data-id="p_comedor"]'); await espera(p, 150);
    await p.evaluate(async () => { REP.sucio = true; await guardar('borrador', {silencioso: true}); });
    await p.click('#mc-quitar'); await espera(p, 200);
    ok(!(await p.evaluate(t => (REP.data.tramos[t].paros || {}).p_comedor, t)) && !(await p.$('.reg[data-id="p_comedor"]')), '«Quitar de la lista» también');
    await p.click(`.tile[data-c="add"][data-t="${t}"][data-id="p_reajustes"]`); await espera(p, 150);
    ok(await p.$$eval('.mc-rapidos button', x => x.map(e => e.textContent).join()) === '5,10,15,20,30,45,60,90', 'los demás paros siguen con 5 a 90');
    await p.fill('#mc-val', '20'); await p.click('#mc-ok'); await espera(p, 150);
    // Merma en 0: se pregunta una vez
    await p.click('#b-paso'); await espera(p, 400);
    ok(!!(await p.$('#m0-si')), 'sin merma pregunta si es correcto');
    await p.click('#m0-si'); await espera(p, 500);
    ok(await p.evaluate(t => REP.data.tramos[t].guardada && REP.data.tramos[t].mermaCero, t), '«Sí»: guarda la OP');
    await concepto(p, t, 'paros', 'p_reajustes', 25);
    ok(await p.evaluate(t => !REP.data.tramos[t].guardada, t), 'cambiar un paro la deja sin guardar');
    await p.click('#b-paso'); await espera(p, 500);
    ok(!(await p.$('#modal:not(.hide)')) && await pasoActual(p) === 'analisis', 'al guardarla otra vez ya no pregunta');
    await concepto(p, t, 'merma', 'm_rayas', 15);
    ok(await p.evaluate(t => !REP.data.tramos[t].mermaCero, t), 'con merma se quita la marca');
    await verOP(p, t, 'merma');
    await p.click('.reg[data-id="m_rayas"]'); await espera(p, 150); await p.click('#mc-quitar'); await espera(p, 150);
    await p.click('#b-paso'); await espera(p, 400);
    ok(!!(await p.$('#m0-si')), 'si después se quita toda la merma, vuelve a preguntar');
    await p.click('#m0-si'); await espera(p, 300);
    ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
    await p.close();
  }

  // ── 5. Un borrador con el análisis de antes (uno para el turno) ──
  {
    const db = baseConCatalogos();
    db.prod.reportes = {'2026-12': {'2026-12-15_FL1_2': {area: 'FLEXO', maquina: 'FL1', fecha: '2026-12-15', turno: 2, estado: 'borrador', origen: 'app', supervisorNomina: '1237',
      supervisorNombre: 'X', limite: new Date(2026, 11, 17).getTime(), creado: 1,
      tramos: {a: {creado: 1, operadorNomina: '489', inicio: '14:00', fin: '21:30', op: '50100', etiqueta: '30120', tipoEtiqueta: 'M', cantidad: 4000, guardada: true, mermaCero: true,
        paros: {p_falla_mecanica: {min: 200, n: 1, det: {que_fallo: 'Motor principal'}}}}},
      analisis: {causa: 'mantenimiento', sucesos: [{tipo: 'grabados', comentario: 'El motor principal se quemó y se cambió a media OP', indicadores: ['velocidad']}]}}}};
    const p = await abrir(b, '1237', {fecha: HOY, db});
    await abrirSelector(p, 'FLEXO', 'FL1', '2026-12-15', 2);
    ok(await pasoActual(p) === 'analisis' && await p.inputValue('#suc-tipo-0') === 'grabados' && /motor principal/.test(await p.inputValue('#suc-com-0'))
      && /mantenimiento\*/.test((await p.$$eval('#an-causas .causa', x => x.map(e => e.dataset.causa + (e.classList.contains('on') ? '*' : '')))).join()),
      'lo que llevaba queda en el apartado de la OP');
    ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
    await p.close();
  }

  await b.close();
  console.log(`\nanalisis-op: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
