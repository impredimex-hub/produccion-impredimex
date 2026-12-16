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
const fila = (p, fecha, maq, turno) => p.$eval(`.mt-maq[onclick*="'${fecha}','${maq}',${turno}"]`, e => e.className + '|' + e.textContent.replace(/\s+/g, ' ')).catch(() => null);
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

  // ── 1. Mis turnos ──
  {
    const p = await abrir(b, '1237', {fecha: HOY, db: base()});
    await espera(p, 600);
    ok(await p.$eval('#nav button.on', e => e.textContent) === 'Captura' && /Turnos por capturar/.test(await txt(p, '#cap-turnos')), 'el supervisor entra a Mis turnos');
    const grupos = await p.$$eval('#cap-turnos .mt-gt b', x => x.map(e => e.textContent));
    ok(grupos[0] === 'Turno 2 · Miércoles 16/12/2026, 14:00 a 21:30' && grupos.length === 5 && grupos[4] === 'Turno 1 · Martes 15/12/2026, 06:00 a 14:00',
      'turnos de hoy y de ayer, el más nuevo primero, con la fecha escrita: ' + grupos.join(' | '));
    ok(!grupos.some(g => /14\/12/.test(g)), 'el antier ya pasó su plazo: no aparece');
    ok(/borr\|.*Borrador de LOPEZ RUIZ SAMUEL/.test(await fila(p, '2026-12-16', 'FL2', 1)), 'el borrador de otro supervisor dice de quién es');
    ok(/ok\|.*Cerrado · debajo del objetivo, explicado/.test(await fila(p, '2026-12-16', 'RT6', 1)) && /ok\|.*Cerrado · en objetivo/.test(await fila(p, '2026-12-16', 'FL1', 1)), 'cerrados: en objetivo o explicado');
    ok(/nt\|.*No se trabajó · falta de personal/.test(await fila(p, '2026-12-16', 'RT7', 1)), 'no trabajado con su causa');
    ok((await p.$$eval('.mt-grupo .mt-gt span', x => x.map(e => e.textContent)))[1] === '5 de 6 listos', 'cuenta cuántas máquinas están listas en el turno');
    ok(!(await p.$('details.mt-listo')), 'un turno con algo pendiente no se pliega');
    // El borrador de FL2 se cierra (lo hace su supervisor): el turno 1 queda listo y se pliega
    await p.evaluate(() => { MT.resumen['2026-12-16_FL2_1'].estado = 'cerrado'; pintarMisTurnos(); });
    ok(/las 6 máquinas están listas/.test(await txt(p, 'details.mt-listo summary') || '') && !(await p.$eval('details.mt-listo', e => e.open)), 'un turno con todo listo se pliega');
    // Una máquina en no trabajado abre su registro
    await p.click('details.mt-listo summary'); await espera(p, 100);
    await p.evaluate(() => pintarMisTurnos());
    ok(await p.$eval('details.mt-listo', e => e.open), 'un turno listo que se abrió sigue abierto aunque la lista se actualice');
    await p.click(`.mt-maq[onclick*="'2026-12-16','RT7',1"]`); await espera(p, 300);
    ok(/Turno no trabajado/.test(await txt(p, '#modal-box')) && await p.inputValue('#nt-causa') === 'falta_personal', 'tocar un no trabajado abre su registro');
    await p.click('#modal-box .btn-2:has-text("Cancelar")'); await espera(p, 100);
    // Al volver con ‹ se guarda el borrador
    await p.click(`.mt-maq[onclick*="'2026-12-16','FL4',2"]`); await espera(p, 700);
    const [t] = await tramos(p);
    await llenarOP(p, t, {operadorNomina: 489, op: 55100});
    await p.click('[data-c="volver"]'); await espera(p, 700);
    ok(repDe(await arbol(p), '2026-12-16_FL4_2') && /borr\|.*Borrador · vence el 17\/12/.test(await fila(p, '2026-12-16', 'FL4', 2)), '‹ guarda el borrador y la lista lo muestra');
    ok(p.errores.length === 0, 'Mis turnos sin errores ' + p.errores);
    await p.close();
  }
  {
    // El administrador no tiene plazo: también ve el antier
    const p = await abrir(b, '2058', {fecha: new Date(2026, 11, 17, 9, 0).getTime(), db: base()});
    await p.click('#nav button:has-text("Captura")'); await espera(p, 600);
    const grupos = await p.$$eval('#cap-turnos .mt-gt b, #cap-turnos details.mt-listo summary', x => x.map(e => e.textContent));
    ok(grupos.some(g => /Turno 1 · Miércoles 16\/12/.test(g)) && grupos.some(g => /Turno 3 · Miércoles 16\/12/.test(g)), 'el administrador ve los turnos de ayer: ' + grupos.length);
    await p.close();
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
    ok(borr.estado === 'borrador' && borr.analisis && Object.values(borr.analisis.sucesos)[0].tipo === 'grabados', 'el análisis a medias se guarda en el borrador');
    await p.close();
    // Al volver a abrir, sigue el análisis
    const p2 = await abrir(b, '1237', {fecha: HOY, db: a});
    await abrirSelector(p2, 'FLEXO', 'FL3', '2026-12-16', 2);
    ok(await pasoActual(p2) === 'analisis' && await p2.inputValue('#suc-tipo-0') === 'grabados' && (await p2.$$eval('#suc-0 .suc-ind input:checked', x => x.length)) === fuera.length,
      'al volver a abrir sigue en el análisis con lo que llevaba');
    // Mientras se envía se sigue capturando: lo nuevo no se pierde
    const sigue = await p2.evaluate(async () => { const s = REP.data.analisis.sucesos[0]; REP.sucio = true; const pr = guardar('borrador', {silencioso: true});
      s.comentario += ' y se reportó a Mantenimiento'; await pr; return {com: REP.data.analisis.sucesos[0].comentario, sucio: REP.sucio}; });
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

  await b.close();
  console.log(`\ncaptura: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
