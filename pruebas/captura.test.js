// Captura en tres pasos (SPEC-021): Mis turnos, OP guardadas, sucesos del
// análisis y su catálogo, con Firebase simulado y las reglas reales.
//   NODE_PATH=$(npm root -g) node pruebas/captura.test.js
const {abrir, espera, txt, arbol, chromium, baseConCatalogos, abrirSelector, irAPaso, llenarOP, verOP, concepto, aAnalisis, suceso, cerrarTurnoCon, pasoActual} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const HOY = new Date(2026, 11, 16, 15, 0).getTime();          // miércoles 16 dic 2026, 15:00, turno 2
const LIM = d => new Date(2026, 11, d + 2).getTime();
const repDe = (a, id) => ((a.prod.reportes || {})[id.slice(0, 7)] || {})[id];
const tramos = p => p.$$eval('.tramo', x => x.map(e => e.id.replace('tr-', '')));
// La tarjeta de una máquina en la lista del turno que se ve (comprueba que sea ese turno)
const fila = async (p, fecha, maq, turno) => { const s = await p.evaluate(() => turnoMT());
  if(s.fecha !== fecha || s.turno !== turno) return 'otro turno: ' + s.fecha + ' ' + s.turno;
  return p.$eval(`#cap-turnos .mt-maq[data-k="${maq}"]`, e => e.className + '|' + e.textContent.replace(/\s+/g, ' ')).catch(() => null); };
const DATOS = {operadorNomina: 489, op: 55001, etiqueta: 30120, cantidad: 30000};

function base(extra){
  const db = baseConCatalogos();
  const res = (maq, turno, o) => Object.assign({area: maq.startsWith('RT') ? 'ROTO' : 'FLEXO', maquina: maq, fecha: '2026-12-16', turno, estado: 'cerrado', origen: 'app',
    supervisorNomina: '1237', tramos: 1, L: 1, M: 480, P: 0, ind: {}, fuera: []}, o || {});
  // Turno 1 del 16: todas cerradas o no trabajadas, menos FL2 que es borrador de otro supervisor
  db.prod.resumen = {'2026-12': {
    '2026-12-16_FL1_1': res('FL1', 1), '2026-12-16_FL3_1': res('FL3', 1), '2026-12-16_FL4_1': res('FL4', 1),
    '2026-12-16_RT6_1': res('RT6', 1, {fuera: ['velocidad'], causa: 'mantenimiento', ind: {vel: 10, objVel: 100}}),
    '2026-12-16_FL2_1': res('FL2', 1, {estado: 'borrador', supervisorNomina: '2432', supervisorNombre: 'LOPEZ RUIZ SAMUEL'})}};
  db.prod.noTrabajados = {'2026-12': {'2026-12-16_RT7_1': {area: 'ROTO', maquina: 'RT7', fecha: '2026-12-16', turno: 1, causa: 'falta_personal', porNomina: '1237', limite: LIM(16)}}};
  if(extra) extra(db);
  return db;
}

(async () => {
  const b = await chromium.launch();

  // ── 1. Turnos por capturar: un turno a la vez; se cambian el turno y la fecha tocándolos (v1.17.0) ──
  {
    const p = await abrir(b, '1237', {fecha: HOY, db: base()});
    await espera(p, 600);
    ok(await p.$eval('#nav button.on', e => e.textContent) === 'Captura' && /Turnos por capturar/.test(await txt(p, '#cap-turnos')), 'el supervisor entra a Turnos por capturar');
    ok(await p.inputValue('#mt-turno') === '2' && await p.inputValue('#mt-fecha') === '2026-12-16' && /Miércoles 16\/12\/2026/.test(await txt(p, '.mt-fecha'))
      && /14:00 a 21:30/.test(await txt(p, '.mt-hor')), 'empieza en el turno y el día que van por la hora, con la fecha escrita');
    const claves = async () => p.$$eval('#cap-turnos .mt-maq[data-k]', x => x.map(e => e.dataset.k));
    ok((await claves()).join() === 'FL1,FL2,FL3,FL4,RT6,RT7,LAM1,DEP1', 'solo las máquinas de ese turno, con Laminadora 1 y Depuradora 1: ' + await claves());
    ok(!(await p.$('#cap-elegir')) && !(await p.$('details.mt-listo')), 'sin otros turnos ni el selector de antes');
    ok(await txt(p, '#mt-cuenta') === '0 de 8 listos', 'cuenta cuántas están listas');
    // Tocar el turno lo cambia
    await p.selectOption('#mt-turno', '1'); await espera(p, 400);
    ok(/borr\|.*Borrador de LOPEZ RUIZ SAMUEL/.test(await fila(p, '2026-12-16', 'FL2', 1)), 'el borrador de otro supervisor dice de quién es');
    ok(/ok\|.*Cerrado · debajo del objetivo, explicado/.test(await fila(p, '2026-12-16', 'RT6', 1)) && /ok\|.*Cerrado · en objetivo/.test(await fila(p, '2026-12-16', 'FL1', 1)), 'cerrados: en objetivo o explicado');
    ok(/nt\|.*No se trabajó · falta de personal/.test(await fila(p, '2026-12-16', 'RT7', 1)), 'no trabajado con su causa');
    ok(await txt(p, '#mt-cuenta') === '5 de 8 listos' && /06:00 a 14:00/.test(await txt(p, '.mt-hor')), 'el turno 1: cuántas listas y su horario');
    // Al llegar datos nuevos no se repinta lo que se está eligiendo
    const antes = await p.$('#mt-turno');
    await p.evaluate(() => { MT.resumen['2026-12-16_FL2_1'].estado = 'cerrado'; pintarMisTurnos(); });
    ok(await txt(p, '#mt-cuenta') === '6 de 8 listos' && await antes.evaluate(e => e.isConnected), 'los datos nuevos actualizan la lista sin repintar el turno y la fecha');
    // El turno 3 de hoy todavía no empieza
    await p.selectOption('#mt-turno', '3'); await espera(p, 300);
    ok(/El turno 3 del Miércoles 16\/12\/2026 todavía no empieza/.test(await txt(p, '#mt-cuerpo')) && !(await p.$('#mt-otra')), 'un turno que no empieza no se captura');
    // Tocar la fecha la cambia
    await p.fill('#mt-fecha', '2026-12-15'); await p.selectOption('#mt-turno', '2'); await espera(p, 500);
    ok(/Martes 15\/12\/2026/.test(await txt(p, '.mt-fecha')) && /atrasado\|.*Atrasado · vence el 16\/12/.test(await fila(p, '2026-12-15', 'FL1', 2)), 'otro día: su lista, con lo atrasado');
    await p.fill('#mt-fecha', '2026-12-14'); await espera(p, 500);
    ok(/vencido\|.*venció el plazo/.test(await fila(p, '2026-12-14', 'FL1', 2)) && !(await p.$('button.mt-maq[data-k="FL1"]')) && !(await p.$('#mt-otra'))
      && /Ya pasó el plazo/.test(await txt(p, '#mt-cuerpo')), 'pasado el plazo, el supervisor ya no captura');
    // Una máquina en no trabajado abre su registro
    await p.fill('#mt-fecha', '2026-12-16'); await p.selectOption('#mt-turno', '1'); await espera(p, 500);
    await p.click(`.mt-maq[onclick*="'2026-12-16','RT7',1"]`); await espera(p, 300);
    ok(/Turno no trabajado/.test(await txt(p, '#modal-box')) && await p.inputValue('#nt-causa') === 'falta_personal', 'tocar un no trabajado abre su registro');
    await p.click('#modal-box .btn-2:has-text("Cancelar")'); await espera(p, 100);
    // «Otra máquina»: las que no tienen ese turno programado
    await p.click('#mt-otra'); await espera(p, 200);
    const otras = await p.$$eval('.mo-maqs [data-k]', x => x.map(e => e.dataset.k));
    ok(otras.includes('RT5') && !otras.some(k => ['FL1', 'RT7', 'LAM1', 'DEP1'].includes(k)), '«Otra máquina» ofrece las que no tienen el turno: ' + otras);
    await p.click('.mo-maqs [data-k="RT5"]'); await espera(p, 700);
    ok(/RT5/.test(await txt(p, '.rp-cab')) && /Turno 1 · Miércoles 16\/12\/2026/.test(await txt(p, '#cap-turno-txt')), 'y abre su reporte en ese turno');
    await p.click('[data-c="volver"]'); await espera(p, 400);
    ok(await p.inputValue('#mt-turno') === '1' && await p.inputValue('#mt-fecha') === '2026-12-16', 'al volver sigue en el turno que estaba');
    // Al volver con ‹ se guarda el borrador
    await p.selectOption('#mt-turno', '2'); await espera(p, 300);
    await p.click(`.mt-maq[onclick*="'2026-12-16','FL4',2"]`); await espera(p, 700);
    const [t] = await tramos(p);
    await llenarOP(p, t, {operadorNomina: 489, op: 55100});
    await p.click('[data-c="volver"]'); await espera(p, 700);
    ok(repDe(await arbol(p), '2026-12-16_FL4_2') && /borr\|.*Borrador · vence el 17\/12/.test(await fila(p, '2026-12-16', 'FL4', 2)), '‹ guarda el borrador y la lista lo muestra');
    // Al salir de Captura y volver, se ve el turno que va por la hora
    await p.selectOption('#mt-turno', '1'); await espera(p, 200);
    await p.click('#nav button:has-text("Tablero")'); await espera(p, 300);
    await p.click('#nav button:has-text("Captura")'); await espera(p, 400);
    ok(await p.inputValue('#mt-turno') === '2', 'al volver a Captura, el turno que va por la hora');
    ok(p.errores.length === 0, 'Turnos por capturar sin errores ' + p.errores);
    await p.close();
  }
  {
    // El administrador no tiene plazo: captura un turno de hace días
    const p = await abrir(b, '2058', {fecha: HOY, db: base()});
    await p.click('#nav button:has-text("Captura")'); await espera(p, 600);
    await p.fill('#mt-fecha', '2026-12-10'); await p.selectOption('#mt-turno', '1'); await espera(p, 500);
    ok(!!(await p.$('button.mt-maq[data-k="FL1"]')) && !!(await p.$('#mt-otra')) && !(await p.$eval('#mt-fecha', e => e.min)), 'el administrador abre turnos de cualquier día');
    // La primera vez que entra, Laminadora 1 y Depuradora 1 quedan programadas como las flexos
    const cat = (await arbol(p)).prod.catalogos;
    ok(JSON.stringify(cat.maquinas.LAM1.esquema) === JSON.stringify(cat.maquinas.FL1.esquema) && cat.migraciones.esquemaLamDep > 0, 'LAM1 y DEP1 quedan programadas como las flexos');
    await p.close();
  }
  {
    // En una base de antes, sin turnos para LAM1 y DEP1, el administrador los programa una sola vez
    const db = base(d => { d.prod.catalogos.maquinas.LAM1.esquema = {0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: []}; delete (d.prod.catalogos.maquinas.DEP1 || {}).esquema;
      d.prod.catalogos.maquinas.RT5 = Object.assign({}, d.prod.catalogos.maquinas.RT5); });
    const p = await abrir(b, '2058', {fecha: HOY, db});
    await espera(p, 600);
    let cat = (await arbol(p)).prod.catalogos;
    const n = (e, d) => Object.keys((e || {})[d] || {}).length;
    ok(n(cat.maquinas.LAM1.esquema, 1) === 3 && n(cat.maquinas.LAM1.esquema, 0) === 0 && n(cat.maquinas.DEP1.esquema, 6) === 2 && [0, 1, 2, 3, 4, 5, 6].every(d => !n(cat.maquinas.RT5.esquema, d)),
      'una base de antes: programa LAM1 y DEP1 (lunes a viernes 3 turnos, sábado 2) y no toca RT5');
    // Si después se les quitan los turnos en Catálogos, no se vuelven a poner
    await p.evaluate(() => R('catalogos/maquinas/LAM1/esquema').set({0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: []}));
    const a = await arbol(p); await p.close();
    const q = await abrir(b, '2058', {fecha: HOY, db: a}); await espera(q, 600);
    cat = (await arbol(q)).prod.catalogos;
    ok([0, 1, 2, 3, 4, 5, 6].every(d => !n(cat.maquinas.LAM1.esquema, d)), 'solo una vez: lo que se ajuste en Catálogos se respeta');
    await q.close();
  }

  // ── 1b. Plazo: el domingo no cuenta; lo del sábado vence el lunes a las 23:59 (v1.18.0) ──
  {
    const LUNES = new Date(2026, 11, 21, 10, 0).getTime();
    const p = await abrir(b, '1237', {fecha: LUNES, db: base()});
    await espera(p, 500);
    const lim = await p.evaluate(() => ['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21'].map(f => new Date(limiteDe(f)).toString().slice(0, 24)));
    ok(lim.join('|') === 'Sun Dec 20 2026 00:00:00|Tue Dec 22 2026 00:00:00|Tue Dec 22 2026 00:00:00|Wed Dec 23 2026 00:00:00',
      'viernes vence el sábado; sábado y domingo, el lunes; lunes, el martes: ' + lim.join(' | '));
    ok(await p.$eval('#mt-fecha', e => e.min) === '2026-12-19', 'el lunes, el supervisor elige desde el sábado');
    await p.fill('#mt-fecha', '2026-12-19'); await p.selectOption('#mt-turno', '2'); await espera(p, 500);
    ok(/atrasado\|.*Atrasado · vence el 21\/12 a las 23:59/.test(await fila(p, '2026-12-19', 'FL1', 2)) && !!(await p.$('#mt-otra')), 'lo del sábado se captura el lunes');
    await p.click('button.mt-maq[data-k="FL1"]'); await espera(p, 700);
    const [t] = await tramos(p);
    await llenarOP(p, t, Object.assign({}, DATOS, {cantidad: 30000}));
    await p.click('[data-c="volver"]'); await espera(p, 700);
    const r = repDe(await arbol(p), '2026-12-19_FL1_2');
    ok(r && r.limite === new Date(2026, 11, 22).getTime() && r.estado === 'borrador', 'el reporte del sábado se guarda con su límite del lunes a las 23:59');
    await p.fill('#mt-fecha', '2026-12-18'); await espera(p, 500);
    ok(/vencido\|/.test(await fila(p, '2026-12-18', 'FL1', 2)), 'lo del viernes ya venció el sábado');
    ok(p.errores.length === 0, 'plazo sin errores ' + p.errores);
    await p.close();
    // El viernes se marca el sábado como no trabajado
    const q = await abrir(b, '1237', {fecha: new Date(2026, 11, 18, 10, 0).getTime(), db: base()});
    await espera(q, 400);
    await q.evaluate(() => modalNoTrabajado('2026-12-19', 'FL1', 1)); await espera(q, 200);
    await q.selectOption('#nt-causa', 'sin_programa').catch(async () => { const c = await q.$$eval('#nt-causa option', x => x.map(e => e.value).filter(Boolean)); await q.selectOption('#nt-causa', c[0]); });
    await espera(q, 100);
    for(const d of await q.$$('.nt-det')) await d.fill('Sin programa de producción').catch(() => {});
    await q.click('#nt-ok'); await espera(q, 500);
    const n = ((await arbol(q)).prod.noTrabajados['2026-12'] || {})['2026-12-19_FL1_1'];
    ok(n && n.limite === new Date(2026, 11, 22).getTime(), 'el viernes se marca el sábado como no trabajado, con su límite del lunes');
    await q.close();
  }

  // ── 2. Análisis: borrador, quitar sucesos, catálogo de tipos ──
  {
    const p = await abrir(b, '1237', {fecha: HOY, db: base()});
    await abrirSelector(p, 'FLEXO', 'FL3', '2026-12-16', 2);
    const [t] = await tramos(p);
    await llenarOP(p, t, Object.assign({}, DATOS, {fin: '21:30', cantidad: 6000}));
    await concepto(p, t, 'paros', 'p_falla_mecanica', 120, {que_fallo: 'Rodillo de impresión'});
    ok(await aAnalisis(p), 'llega al análisis');
    const fuera = await p.evaluate(() => REP.calc.fuera.map(f => f.id));
    ok(fuera.length > 0, 'el turno queda debajo del objetivo: ' + fuera);
    // Las casillas: discretas, una por indicador incumplido, con abreviaturas
    const casillas = await p.$$eval('#suc-0 .suc-ind label', x => x.map(e => e.textContent.trim()));
    const abrev = {productividad: 'Prod.', velocidad: 'Vel.', disponibilidad: 'Disp.', merma: 'Merma', cambio: 'Cambio'};
    ok(casillas.join() === fuera.map(f => abrev[f]).join(), 'una casilla por indicador incumplido, abreviada: ' + casillas);
    const estilo = await p.$eval('#suc-0 .suc-ind label', e => { const c = getComputedStyle(e), i = e.querySelector('input'), ci = getComputedStyle(i);
      return {letra: c.fontSize, caja: ci.width, borde: c.borderStyle, antes: i.compareDocumentPosition(e.lastChild) & Node.DOCUMENT_POSITION_FOLLOWING}; });
    ok(estilo.letra === '9px' && estilo.caja === '13.5px' && estilo.borde === 'none' && estilo.antes, 'casilla a la izquierda, sin marco, letra de 9 px y caja de 13.5 px: ' + JSON.stringify(estilo));
    await suceso(p, 0, 'grabados', 'El rodillo de impresión se rayó y se cambió a media OP', fuera);
    await suceso(p, 1, 'muestra', 'Se esperó la muestra del cliente para liberar el arranque', []);
    ok(/Marca a qué indicador le pegó/.test(await txt(p, '#suc-nota-1')), 'un suceso sin indicador lo pide');
    await p.click('#suc-1 [data-c="sucQuitar"]'); await espera(p, 150);
    ok(!(await p.$('#suc-1')) && await p.inputValue('#suc-com-0') === 'El rodillo de impresión se rayó y se cambió a media OP', '«Quitar» quita ese suceso y deja los demás');
    await espera(p, 4600);
    let a = await arbol(p);
    const borr = repDe(a, '2026-12-16_FL3_2');
    ok(borr.estado === 'borrador' && borr.analisis && borr.analisis.sec && Object.values(Object.values(borr.analisis.sec)[0].sucesos)[0].tipo === 'grabados', 'el análisis a medias se guarda en el borrador (por OP)');
    await p.close();
    // Al volver a abrir, sigue el análisis
    const p2 = await abrir(b, '1237', {fecha: HOY, db: a});
    await abrirSelector(p2, 'FLEXO', 'FL3', '2026-12-16', 2);
    ok(await pasoActual(p2) === 'analisis' && await p2.inputValue('#suc-tipo-0') === 'grabados' && (await p2.$$eval('#suc-0 .suc-ind input:checked', x => x.length)) === fuera.length,
      'al volver a abrir sigue en el análisis con lo que llevaba');
    // Mientras se envía se sigue capturando: lo nuevo no se pierde
    const sigue = await p2.evaluate(async () => { const k = Object.keys(REP.data.analisis.sec)[0], s = REP.data.analisis.sec[k].sucesos[0]; REP.sucio = true; const pr = guardar('borrador', {silencioso: true});
      s.comentario += ' y se reportó a Mantenimiento'; await pr; return {com: REP.data.analisis.sec[k].sucesos[0].comentario, sucio: REP.sucio}; });
    ok(/y se reportó a Mantenimiento$/.test(sigue.com) && sigue.sucio, 'lo que se escribe mientras se envía el borrador no se pierde y se vuelve a enviar');
    await p2.click('#b-paso'); await espera(p2, 900);
    a = await arbol(p2);
    const r = repDe(a, '2026-12-16_FL3_2');
    ok(r.estado === 'cerrado' && !r.analisis && /se reportó a Mantenimiento/.test(Object.values(r.noCumplimiento.sucesos)[0].comentario), 'cierra con el suceso completo');
    // Exportar: un renglón por suceso
    const filas = await p2.evaluate(async () => {
      await cargarXLSX(); let libro = null; const w = XLSX.writeFile; XLSX.writeFile = l => { libro = l; };
      try{ await exportar('2026-12', '2026-12', false, () => {}); } finally { XLSX.writeFile = w; }
      return XLSX.utils.sheet_to_json(libro.Sheets.SUCESOS, {header: 1});
    });
    ok(filas.length === 2 && filas[1][2] === 'FL3' && filas[1][5] === 'Falla de grabados / rodillos' && /se reportó a Mantenimiento/.test(filas[1][7]) && filas[1][6].length > 3,
      'la hoja SUCESOS trae un renglón por suceso con su tipo e indicadores: ' + JSON.stringify(filas[1]));
    ok(p2.errores.length === 0 && p.errores.length === 0, 'análisis sin errores ' + p.errores + p2.errores);
    await p2.close();
  }

  // ── 3. Turno en objetivo: no pide explicación ──
  {
    const p = await abrir(b, '1237', {fecha: HOY, db: base()});
    await abrirSelector(p, 'FLEXO', 'FL1', '2026-12-16', 2);
    const [t] = await tramos(p);
    // Velocidad 5% arriba y disponibilidad 25% arriba de su objetivo: productividad de 131%, sin pregunta
    const o = await p.evaluate(() => { const x = Calculo.objetivosEn(CAT.maquinas.FL1, '2026-12-16'); return {vel: x.velocidadMin, disp: x.disp[2]}; });
    const P = Math.floor(450 * (1 - Math.min(1, o.disp * 1.25))), L = Math.ceil(o.vel * 1.05 * (450 - P));
    await llenarOP(p, t, Object.assign({}, DATOS, {cantidad: L}));
    await concepto(p, t, 'paros', 'p_reajustes', P);
    ok(await aAnalisis(p), 'llega al análisis');
    const fuera = await p.evaluate(() => REP.calc.fuera.length);
    ok(fuera === 0 && /Turno en objetivo/.test(await txt(p, '.an-banner')) && /No hace falta explicar nada/.test(await txt(p, '.an-ok')) && !(await p.$('.an-why')), 'en objetivo: no pide causa ni sucesos');
    await p.click('#b-paso'); await espera(p, 800);
    const r = repDe(await arbol(p), '2026-12-16_FL1_2');
    ok(r.estado === 'cerrado' && !r.noCumplimiento && /Turno cerrado/.test(await txt(p, '#cap-cerrado')) && /en objetivo/.test(await txt(p, '#cap-cerrado')), 'cierra sin explicación');
    await p.close();
  }

  // ── 4. Un turno cerrado con la versión anterior: su explicación es el primer suceso ──
  {
    const db = base(d => {
      d.prod.reportes = {'2026-12': {'2026-12-15_FL1_1': {area: 'FLEXO', maquina: 'FL1', fecha: '2026-12-15', turno: 1, estado: 'cerrado', origen: 'app', supervisorNomina: '1237',
        supervisorNombre: 'X', limite: LIM(15), creado: 1, tramos: {a: {creado: 1, operadorNomina: '489', inicio: '06:00', fin: '14:00', op: '50100', etiqueta: '30120', tipoEtiqueta: 'M', cantidad: 4000,
          paros: {p_falla_mecanica: {min: 200, n: 1, det: {que_fallo: 'Motor principal'}}}}},
        noCumplimiento: {indicadores: [{id: 'velocidad', nombre: 'Velocidad'}], causaPrincipal: 'mantenimiento', secundarias: ['tintas'], explicacion: 'El motor principal se quemó y se cambió', porNombre: 'X'}}}};
    });
    const p = await abrir(b, '2058', {fecha: HOY, db});
    await p.click('#nav button:has-text("Captura")'); await espera(p, 300);
    await abrirSelector(p, 'FLEXO', 'FL1', '2026-12-15', 1);
    ok(await pasoActual(p) === 'analisis' && await p.inputValue('#suc-com-0') === 'El motor principal se quemó y se cambió' && await p.inputValue('#suc-tipo-0') === '',
      'la explicación de antes queda como primer suceso, sin tipo');
    ok(/mantenimiento\*/.test((await p.$$eval('#an-causas .causa', x => x.map(e => e.dataset.causa + (e.classList.contains('on') ? '*' : '')))).join()), 'conserva la causa principal');
    await p.click('#cap-pasos [data-p="prod"]'); await espera(p, 200);
    await p.close();
  }

  // ── 5. Catálogo de tipos de suceso (Catálogos → Causas) ──
  {
    const p = await abrir(b, '2058', {fecha: HOY, db: base()});
    await espera(p, 600);
    let a = await arbol(p);
    ok(a.prod.catalogos.tiposSuceso && Object.keys(a.prod.catalogos.tiposSuceso).length === 9 && a.prod.catalogos.tiposSuceso.grabados.nombre === 'Falla de grabados / rodillos',
      'la primera vez que entra el administrador, los nueve tipos quedan en la base');
    await p.click('#nav button:has-text("Catálogos")'); await espera(p, 200);
    await p.click('#cat-subnav button:has-text("Causas")'); await espera(p, 300);
    ok(/Tipos de suceso \(análisis del turno\)/.test(await txt(p, '#cat-cuerpo')), 'Catálogos → Causas muestra los tipos de suceso');
    await p.click('#cat-cuerpo .card:has-text("Tipos de suceso") button:has-text("Agregar")'); await espera(p, 200);
    ok(/Nuevo tipo de suceso/.test(await txt(p, '#modal-box')), 'agrega un tipo nuevo');
    await p.fill('#eca-nom', 'Falla de energía eléctrica'); await p.click('#eca-ok'); await espera(p, 500);
    await p.click('#cat-cuerpo tr.clic:has-text("Abastecimiento de tintas")'); await espera(p, 200);
    await p.selectOption('#eca-act', '0'); await p.click('#eca-ok'); await espera(p, 500);
    a = await arbol(p);
    ok(Object.values(a.prod.catalogos.tiposSuceso).some(x => x.nombre === 'Falla de energía eléctrica' && x.activa) && a.prod.catalogos.tiposSuceso.tintas_abasto.activa === false, 'se guarda el tipo nuevo y el inactivo');
    ok(p.errores.length === 0, 'catálogo sin errores ' + p.errores);
    await p.close();
    // El supervisor ve la lista nueva
    const s = await abrir(b, '1237', {fecha: HOY, db: a});
    await abrirSelector(s, 'FLEXO', 'FL3', '2026-12-16', 2);
    const [t] = await tramos(s);
    await llenarOP(s, t, Object.assign({}, DATOS, {cantidad: 6000}));
    await aAnalisis(s);
    const tipos = await s.$$eval('#suc-tipo-0 option', x => x.map(e => e.textContent));
    ok(tipos.includes('Falla de energía eléctrica') && !tipos.includes('Abastecimiento de tintas'), 'el supervisor ve el tipo nuevo y no el inactivo');
    await s.close();
  }
  {
    // Un supervisor sin el catálogo en la base usa los nueve de la app
    const p = await abrir(b, '1237', {fecha: HOY, db: base()});
    ok(await p.evaluate(() => tiposSucesoActivos().length) === 9 && !(await arbol(p)).prod.catalogos.tiposSuceso, 'sin catálogo en la base, el supervisor usa los nueve tipos y no escribe nada');
    await p.close();
  }

  // ── 6. Reabrir un turno cerrado para que su supervisor lo corrija (v1.19.0) ──
  {
    const viejo = d => {
      d.prod.reportes = {'2026-12': {'2026-12-10_FL2_1': {area: 'FLEXO', maquina: 'FL2', fecha: '2026-12-10', turno: 1, estado: 'cerrado', origen: 'app',
        supervisorNomina: '1237', supervisorNombre: 'CABRERA MARTINEZ RICARDO', limite: LIM(10), creado: 1, cerradoEn: 2,
        tramos: {a: {creado: 1, operadorNomina: '489', inicio: '06:00', fin: '14:00', op: '50100', etiqueta: '30120', tipoEtiqueta: 'M', cantidad: 4000, guardada: true,
          paros: {p_falla_mecanica: {min: 200, n: 1, det: {que_fallo: 'Motor principal'}}}}},
        noCumplimiento: {indicadores: [{id: 'velocidad', nombre: 'Velocidad'}], causaPrincipal: 'mantenimiento', explicacion: 'Falta o fallo de herramental: El motor principal se quemó',
          sucesos: [{tipo: 'herramental', tipoNombre: 'Falta o fallo de herramental', comentario: 'El motor principal se quemó y se cambió a media mañana', indicadores: ['velocidad']}]}}}};
      d.prod.resumen['2026-12']['2026-12-10_FL2_1'] = {area: 'FLEXO', maquina: 'FL2', fecha: '2026-12-10', turno: 1, estado: 'cerrado', origen: 'app', supervisorNomina: '1237',
        tramos: 1, L: 4000, M: 480, P: 200, ind: {}, fuera: ['velocidad'], causa: 'mantenimiento'};
    };
    const db = base(viejo), ID = '2026-12-10_FL2_1', MOTIVO = 'La cantidad de la OP 50100 se capturó mal';
    // Cerrado, el supervisor solo lo ve
    const s0 = await abrir(b, '1237', {fecha: HOY, db});
    await s0.evaluate(() => abrirReporte('2026-12-10', 'FL2', 1)); await espera(s0, 700);
    ok(/pide al administrador que lo reabra/.test(await txt(s0, '#cap-solo-lectura') || ''), 'cerrado, el supervisor solo lo ve y sabe que el administrador lo puede reabrir');
    await s0.close();
    // El administrador lo reabre
    const p = await abrir(b, '2058', {fecha: HOY, db});
    await p.click('#nav button:has-text("Captura")'); await espera(p, 300);
    await abrirSelector(p, 'FLEXO', 'FL2', '2026-12-10', 1);
    ok(/O reábrelo para que CABRERA MARTINEZ RICARDO corrija su captura/.test(await txt(p, '#cap-aviso-cerrado') || '') && !!(await p.$('[data-c="reabrir"]')), 'el administrador ve «Reabrir para el supervisor»');
    await p.click('[data-c="reabrir"]'); await espera(p, 200);
    ok(/Lo puede modificar hasta el 17\/12 a las 23:59/.test(await txt(p, '#modal-box')), 'dice hasta cuándo lo puede corregir el supervisor: ' + await txt(p, '#modal-box'));
    await p.click('#pt-si'); await espera(p, 200);
    ok(!!(await p.$('#pt-txt')) && repDe(await arbol(p), ID).estado === 'cerrado', 'sin motivo no se reabre');
    await p.fill('#pt-txt', MOTIVO); await p.click('#pt-si'); await espera(p, 1000);
    let a = await arbol(p);
    const r = repDe(a, ID), rs = a.prod.resumen['2026-12'][ID], h = Object.values(r.historial || {});
    ok(r.estado === 'borrador' && r.limite === new Date(2026, 11, 18).getTime() && r.reabierto && r.reabierto.motivo === MOTIVO && !r.cerradoEn,
      'vuelve a borrador, con plazo hasta el final de mañana');
    ok(h.length === 1 && h[0].reabierto && h[0].porNomina === '2058' && h[0].motivo === MOTIVO && /cerrado/.test(JSON.stringify(h[0].cambios)), 'queda en el historial con quién, cuándo y su motivo');
    ok(rs.estado === 'borrador' && rs.limite === r.limite && rs.reabierto && rs.reabierto.motivo === MOTIVO && rs.L === 4000 && rs.supervisorNomina === '1237', 'el resumen también, completo');
    ok(a.prod.catalogos.reabiertos[ID].supervisorNomina === '1237' && a.prod.catalogos.reabiertos[ID].motivo === MOTIVO, 'queda en la lista de reabiertos');
    ok(/Reabierto el 16\/12 para que CABRERA MARTINEZ RICARDO lo corrija/.test(await txt(p, '#cap-reabierto') || '') && !(await p.$('[data-c="reabrir"]')), 'el administrador ve que está reabierto');
    await p.click('[data-c="volver"]'); await espera(p, 500);
    ok(/esperando a que su supervisor los corrija/.test(await txt(p, '#mt-reab') || '') && /CABRERA/.test(await txt(p, '#mt-reab')), 'el administrador ve en su lista los reabiertos pendientes');
    ok(p.errores.length === 0, 'reabrir sin errores ' + p.errores);
    await p.close();
    // Al día siguiente el supervisor lo corrige y lo vuelve a cerrar
    const s = await abrir(b, '1237', {fecha: new Date(2026, 11, 17, 9, 0).getTime(), db: a});
    await espera(s, 800);
    const aviso = await txt(s, '#mt-reab') || '';
    ok(/Te reabrieron estos turnos para que los corrijas/.test(aviso) && /Turno 1 · Jueves 10\/12\/2026/.test(aviso) && aviso.includes(MOTIVO) && /vence el 17\/12 a las 23:59/.test(aviso),
      'el supervisor ve el turno reabierto en su lista, aunque sea de otro día: ' + aviso.replace(/\s+/g, ' '));
    await s.click(`#mt-reab [data-reab="${ID}"]`); await espera(s, 900);
    ok(await pasoActual(s) === 'prod' && new RegExp('Lo reabrió .* para que lo corrijas:.*' + MOTIVO).test(await txt(s, '#cap-reabierto') || ''), 'lo abre en Producción, con el motivo');
    await llenarOP(s, 'a', {cantidad: 4400});
    await cerrarTurnoCon(s);
    a = await arbol(s);
    const r2 = repDe(a, ID), rs2 = a.prod.resumen['2026-12'][ID];
    ok(r2.estado === 'cerrado' && r2.tramos.a.cantidad === 4400 && !r2.reabierto && !rs2.reabierto && rs2.estado === 'cerrado' && Object.keys(r2.historial).length === 1,
      'el supervisor corrige y lo vuelve a cerrar; deja de estar reabierto y el historial se conserva');
    ok(await s.evaluate(() => window.__rechazos.length) === 0, 'las reglas de la base lo dejan escribir mientras esté reabierto');
    await s.click('#cap-cerrado .btn-link'); await espera(s, 500);
    ok(!(await txt(s, '#mt-reab')), 'ya no se le ofrece para corregir');
    ok(s.errores.length === 0, 'corregir lo reabierto sin errores ' + s.errores);
    await s.close();
    // Al entrar el administrador, la lista de reabiertos se limpia
    const q = await abrir(b, '2058', {fecha: new Date(2026, 11, 17, 10, 0).getTime(), db: a}); await espera(q, 900);
    ok(!(((await arbol(q)).prod.catalogos.reabiertos) || {})[ID], 'al entrar el administrador, lo ya corregido sale de la lista de reabiertos');
    // Un reporte importado del Excel no se reabre: su supervisor no lo puede modificar
    ok(await q.evaluate(() => !puedeReabrir({estado: 'cerrado', origen: 'excel', supervisorNomina: '1237'}) && puedeReabrir({estado: 'cerrado', origen: 'app', supervisorNomina: '1237'})), 'lo importado del Excel no se reabre');
    await q.close();
  }

  await b.close();
  console.log(`\ncaptura: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
