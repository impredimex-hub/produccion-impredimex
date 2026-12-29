// La lista de Reportes (SPEC-012, v1.12.0): columna Operador, filtros de lista
// en el encabezado (Fecha, Supervisor, Operador, Causa principal) y orden de
// mayor a menor en las columnas de números, con un segundo clic que regresa
// al orden original.
//   NODE_PATH=$(npm root -g) node pruebas/reportes.test.js
const {abrir, espera, txt, arbol, chromium, baseConCatalogos} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const HOY = new Date(2026, 11, 10, 10).getTime();   // jueves 10 de diciembre, 10:00

/* ── Seis turnos de diciembre y uno de noviembre ── */
const SUP = {'1237': 'CABRERA MARTINEZ RICARDO', '2432': 'LOPEZ RUIZ SAMUEL'};
const op = (nomina, nombre, L) => ({nomina, nombre, tramos: 1, L, M: 480, P: 60, objProd: L, merma: 0, arrDesc: 0});
const rs = (fecha, maquina, turno, x) => Object.assign({
  area: /^FL/.test(maquina) ? 'FLEXO' : 'ROTO', maquina, fecha, turno, estado: 'cerrado', origen: 'app', tramos: 1,
  M: 480, merma: 0, arrDesc: 0, objProd: x.L, cambios: null, paros: {}, mermas: {},
  supervisorNomina: x.sup || null, supervisorNombre: x.sup ? SUP[x.sup] : null, fuera: [], causa: null
}, x, {ind: Object.assign({objVel: 95, objDisp: .55, objMerma: .05}, x.ind)});
const R = {
  // 489 está en el padrón con otro nombre: manda el del padrón
  '2026-12-07_FL1_1': rs('2026-12-07', 'FL1', 1, {sup: '1237', L: 20000, P: 60, ind: {vel: 48, disp: .88, prod: 1, mermaPct: .03},
    operadores: {'489': op('489', 'ADRIAN SOSA', 20000)}}),
  // 490 no está en el padrón: el nombre capturado. Debajo por velocidad, con causa
  '2026-12-07_FL1_2': rs('2026-12-07', 'FL1', 2, {sup: '1237', L: 30000, P: 120, ind: {vel: 83, disp: .75, prod: .9, mermaPct: .01},
    fuera: ['velocidad'], causa: 'mantenimiento', operadores: {'490': op('490', 'BERTA LUNA', 30000)}}),
  // Dos operadores; debajo por merma sin causa: «Sin explicar»
  '2026-12-08_RT7_1': rs('2026-12-08', 'RT7', 1, {sup: '2432', L: 27200, P: 30, ind: {vel: 60, disp: .94, prod: 1.1, mermaPct: .07},
    fuera: ['merma'], operadores: {'489': op('489', 'ADRIAN SOSA', 15000), '1502': op('1502', '', 12200)}}),
  // Del Excel, sin supervisor ni operador, sin velocidad; con prueba (cuenta al ordenar)
  '2026-12-08_FL2_1': rs('2026-12-08', 'FL2', 1, {origen: 'excel', L: 5000, P: 200, prueba: {tramos: 1, L: 1000, P: 250, M: 60, merma: 0},
    ind: {vel: null, disp: .58, prod: .5, mermaPct: .02}, fuera: ['disp'], operadores: {'sin-operador': op(null, null, 5000)}}),
  // Guardado antes de la v1.7.0: sin desglose por operador; se arma del reporte
  '2026-12-09_FL1_1': rs('2026-12-09', 'FL1', 1, {sup: '2432', L: 10000, P: 90, ind: {vel: 25, disp: .81, prod: .6, mermaPct: .04}}),
  // Borrador
  '2026-12-09_RT7_2': rs('2026-12-09', 'RT7', 2, {sup: '2432', estado: 'borrador', L: 8000, P: 0, ind: {vel: 17, disp: 1, prod: .4, mermaPct: null},
    operadores: {'490': op('490', 'BERTA LUNA', 8000)}}),
  // Noviembre: para cambiar de mes
  '2026-11-30_FL1_1': rs('2026-11-30', 'FL1', 1, {sup: '1237', L: 21000, P: 60, ind: {vel: 50, disp: .88, prod: 1, mermaPct: .02},
    operadores: {'489': op('489', 'ADRIAN SOSA', 21000)}})
};
const reporteViejo = {area: 'FLEXO', maquina: 'FL1', fecha: '2026-12-09', turno: 1, estado: 'cerrado', origen: 'app', supervisorNomina: '2432',
  tramos: {t1: {creado: 1, operadorNomina: '1502', operadorNombre: 'ERICK SANTIAGO', inicio: '06:00', fin: '14:00', op: '53000', etiqueta: '29745',
    cantidad: 10000, paros: {p_comedor: {min: 30}}, merma: {}}}};
function base(){
  const resumen = {};
  Object.entries(R).forEach(([id, r]) => { const m = id.slice(0, 7); (resumen[m] = resumen[m] || {})[id] = JSON.parse(JSON.stringify(r)); });
  return baseConCatalogos({resumen, reportes: {'2026-12': {'2026-12-09_FL1_1': reporteViejo}}});
}

const encabezado = p => p.$$eval('#rp-lista table tr:first-child th', ths => ths.map(th => (th.querySelector('button') || th).childNodes[0].textContent.trim()));
const filas = p => p.$$eval('#rp-lista tr.clic', trs => trs.map(tr => [...tr.cells].map(td => td.innerText.replace(/\s+/g, ' ').trim())));
const ids = p => p.$$eval('#rp-lista tr.clic', trs => trs.map(tr => /verDetalle\('([^']+)'/.exec(tr.getAttribute('onclick'))[1]));
const opciones = (p, c) => p.$$eval(`#rp-lista select[data-filtro="${c}"] option`, os => os.map(o => o.textContent.trim()));
const filtrar = async (p, c, etiqueta) => {
  const v = etiqueta == null ? '' : await p.$eval(`#rp-lista select[data-filtro="${c}"]`, (s, t) => ([...s.options].find(o => o.textContent.trim() === t) || {}).value, etiqueta);
  if(v === undefined) throw new Error(`No hay «${etiqueta}» en ${c}`);
  await p.selectOption(`#rp-lista select[data-filtro="${c}"]`, v); await espera(p, 150);
};
const ordenar = async (p, k) => { await p.click(`#rp-lista button[data-orden="${k}"]`); await espera(p, 150); };
// v1.24.0: el periodo de Inicio a Fin (lo último que se pidió es lo que se ve)
const periodo = async (p, desde, hasta) => {
  await p.fill('#rp-desde', desde); await p.fill('#rp-hasta', hasta); await p.dispatchEvent('#rp-hasta', 'change');
  await p.waitForFunction(([d, h]) => (RP.desde === d && RP.hasta === h && !/Cargando/.test(document.getElementById('rp-lista').textContent)) || !!document.getElementById('rp-aviso'), [desde, hasta]);
  await espera(p, 200);
};
const ORIGINAL = ['2026-12-09_RT7_2', '2026-12-09_FL1_1', '2026-12-08_RT7_1', '2026-12-08_FL2_1', '2026-12-07_FL1_2', '2026-12-07_FL1_1'];

(async () => {
  const b = await chromium.launch();
  {
    const p = await abrir(b, '2058', {fecha: HOY, db: base()});
    await p.click('#nav button:has-text("Reportes")');
    await p.waitForSelector('#rp-lista table');
    await p.waitForFunction(() => !/…/.test(document.getElementById('rp-lista').textContent));
    await espera(p, 300);

    // ── Columnas ──
    const enc = await encabezado(p);
    ok(JSON.stringify(enc) === JSON.stringify(['Fecha', 'T', 'Máquina', 'Supervisor', 'Operador', 'Producido', 'Paros', 'Velocidad', 'Disp.', 'Product.', 'Merma', 'Causa principal', 'Estado']),
      'Operador va a la derecha de Supervisor: ' + enc.join(' | '));
    ok(JSON.stringify(await ids(p)) === JSON.stringify(ORIGINAL), 'orden original: lo más reciente arriba');
    const f = Object.fromEntries((await filas(p)).map((x, i) => [ORIGINAL[i], x]));
    ok(f['2026-12-07_FL1_1'][4] === 'ADRIAN GUADALUPE SOSA BAUTISTA', 'el nombre del operador sale del padrón: ' + f['2026-12-07_FL1_1'][4]);
    ok(f['2026-12-07_FL1_2'][4] === 'BERTA LUNA', 'si no está en el padrón, el que se capturó');
    ok(f['2026-12-08_RT7_1'][4] === 'ADRIAN GUADALUPE SOSA BAUTISTA ERICK ROMAN SANTIAGO TICANTE'
      && (await p.$$eval('#rp-lista tr.clic:nth-of-type(4) .op-lin', x => x.length)) === 2, 'dos operadores, uno por renglón');
    ok(f['2026-12-08_FL2_1'][4] === '', 'sin operador: vacío');
    ok(f['2026-12-09_FL1_1'][4] === 'ERICK ROMAN SANTIAGO TICANTE', 'el turno sin desglose (antes de la v1.7.0) lo arma de su reporte');
    const a = await arbol(p);
    ok(a.prod.resumen['2026-12']['2026-12-09_FL1_1'].operadores['1502'].L === 10000, 'y el administrador lo deja guardado en el resumen');
    ok(f['2026-12-07_FL1_1'][3] === 'CABRERA MARTINEZ RICARDO' && f['2026-12-07_FL1_1'][5] === '20,000', 'Supervisor y Producido siguen en su lugar');
    ok(await p.inputValue('#rp-desde') === '2026-12-01' && await p.inputValue('#rp-hasta') === '2026-12-10' && !(await p.$('#rp-mes')),
      'v1.24.0: en lugar del mes, Inicio y Fin; al entrar, del primer día del mes a hoy');
    ok(/^6 reportes del 01\/12\/2026 al 10\/12\/2026$/.test(await txt(p, '#rp-cuenta')) && await p.$eval('#rp-quitar', e => e.classList.contains('hide')), 'cuenta sin filtros y sin «Quitar filtros»: ' + await txt(p, '#rp-cuenta'));

    // ── Listas del encabezado ──
    ok(JSON.stringify(await opciones(p, 'fecha')) === JSON.stringify(['Todas', 'Mié 9 dic', 'Mar 8 dic', 'Lun 7 dic']), 'Fecha: las del mes, la más reciente primero');
    ok(JSON.stringify(await opciones(p, 'sup')) === JSON.stringify(['Todos', 'CABRERA MARTINEZ RICARDO', 'LOPEZ RUIZ SAMUEL', '(vacías)']), 'Supervisor, con «(vacías)» al final');
    ok(JSON.stringify(await opciones(p, 'op')) === JSON.stringify(['Todos', 'ADRIAN GUADALUPE SOSA BAUTISTA', 'BERTA LUNA', 'ERICK ROMAN SANTIAGO TICANTE', '(vacías)']),
      'Operador: cada uno una vez, por nombre: ' + (await opciones(p, 'op')).join(' | '));
    ok(JSON.stringify(await opciones(p, 'causa')) === JSON.stringify(['Todas', 'Mantenimiento', 'Sin explicar', '(vacías)']),
      'Causa principal: las causas, «Sin explicar» y «(vacías)» (el del Excel no se cuenta como sin explicar)');
    ok(await p.$$eval('#rp-lista th button[data-orden]', bs => bs.map(b => b.dataset.orden).join()) === 'L,P,vel,disp,prod,merma', 'se ordenan Producido, Paros, Velocidad, Disp., Product. y Merma');

    // ── Filtrar ──
    await filtrar(p, 'op', 'ADRIAN GUADALUPE SOSA BAUTISTA');
    ok(JSON.stringify(await ids(p)) === JSON.stringify(['2026-12-08_RT7_1', '2026-12-07_FL1_1']), 'por operador: también el turno donde fue uno de dos');
    ok(/^2 de 6 reportes del /.test(await txt(p, '#rp-cuenta')) && !(await p.$eval('#rp-quitar', e => e.classList.contains('hide'))), '«2 de 6» y aparece «Quitar filtros»');
    ok(await p.$eval('#rp-lista select[data-filtro="op"]', e => e.classList.contains('activo')) && !(await p.$eval('#rp-lista select[data-filtro="sup"]', e => e.classList.contains('activo'))),
      'el filtro activo se marca');
    ok(JSON.stringify(await opciones(p, 'fecha')) === JSON.stringify(['Todas', 'Mar 8 dic', 'Lun 7 dic']) && JSON.stringify(await opciones(p, 'causa')) === JSON.stringify(['Todas', 'Sin explicar', '(vacías)']),
      'las otras listas solo traen lo de ese operador (como el autofiltro de Excel)');
    ok((await opciones(p, 'op')).length === 5, 'la lista del filtro activo no se recorta');
    await filtrar(p, 'causa', 'Sin explicar');
    ok(JSON.stringify(await ids(p)) === JSON.stringify(['2026-12-08_RT7_1']), 'operador y causa juntos');
    ok(JSON.stringify(await opciones(p, 'sup')) === JSON.stringify(['Todos', 'LOPEZ RUIZ SAMUEL']), 'cada lista se acota con los demás filtros');
    await p.selectOption('#rp-maq', 'FL1'); await espera(p, 150);
    ok((await ids(p)).length === 0 && /No hay reportes con esos filtros/.test(await txt(p, '#rp-lista')) && await p.$('#rp-lista select[data-filtro="op"].activo'),
      'sin resultados el encabezado se queda para poder quitar el filtro');
    await p.selectOption('#rp-maq', ''); await espera(p, 150);
    await p.click('#rp-quitar'); await espera(p, 150);
    ok((await ids(p)).length === 6 && await p.$eval('#rp-quitar', e => e.classList.contains('hide')), '«Quitar filtros» regresa todo');
    await filtrar(p, 'causa', '(vacías)');
    ok(JSON.stringify(await ids(p)) === JSON.stringify(['2026-12-09_RT7_2', '2026-12-09_FL1_1', '2026-12-08_FL2_1', '2026-12-07_FL1_1']), 'causa «(vacías)»: en objetivo y el del Excel');
    await filtrar(p, 'causa', null);
    await filtrar(p, 'fecha', 'Mar 8 dic');
    ok(JSON.stringify(await ids(p)) === JSON.stringify(['2026-12-08_RT7_1', '2026-12-08_FL2_1']), 'por fecha');
    await filtrar(p, 'fecha', null);
    await filtrar(p, 'sup', '(vacías)');
    ok(JSON.stringify(await ids(p)) === JSON.stringify(['2026-12-08_FL2_1']), 'supervisor «(vacías)»');
    await filtrar(p, 'sup', null);
    await p.selectOption('#rp-maq', 'RT7'); await espera(p, 150);
    ok(JSON.stringify(await opciones(p, 'op')) === JSON.stringify(['Todos', 'ADRIAN GUADALUPE SOSA BAUTISTA', 'BERTA LUNA', 'ERICK ROMAN SANTIAGO TICANTE']) && (await ids(p)).length === 2,
      'las listas obedecen también a Área, Máquina y Mostrar');
    await p.selectOption('#rp-maq', ''); await espera(p, 150);

    // ── Ordenar ──
    await ordenar(p, 'L');
    ok(JSON.stringify(await ids(p)) === JSON.stringify(['2026-12-07_FL1_2', '2026-12-08_RT7_1', '2026-12-07_FL1_1', '2026-12-09_FL1_1', '2026-12-09_RT7_2', '2026-12-08_FL2_1']),
      'un clic en Producido: el mayor arriba');
    ok(await p.$eval('#rp-lista button[data-orden="L"]', b => b.classList.contains('activo') && b.closest('th').getAttribute('aria-sort') === 'descending' && /▼/.test(b.textContent)),
      'la columna ordenada se marca');
    ok(!(await p.$('#modal-box .modal-pie')) || await p.$eval('#modal', e => e.classList.contains('hide')), 'el clic en el encabezado no abre un reporte');
    await ordenar(p, 'L');
    ok(JSON.stringify(await ids(p)) === JSON.stringify(ORIGINAL) && !(await p.$eval('#rp-lista button[data-orden="L"]', b => b.classList.contains('activo'))),
      'otro clic: regresa al orden original');
    await ordenar(p, 'P');
    ok((await ids(p))[0] === '2026-12-08_FL2_1', 'Paros cuenta la prueba, como se muestra (200 + 250)');
    await ordenar(p, 'vel');
    const v = await ids(p);
    ok(v[0] === '2026-12-07_FL1_2' && v[v.length - 1] === '2026-12-08_FL2_1', 'un clic en otra columna ordena por esa; sin velocidad va al final');
    await ordenar(p, 'disp');
    ok((await ids(p))[0] === '2026-12-09_RT7_2', 'Disp.');
    await ordenar(p, 'prod');
    ok((await ids(p))[0] === '2026-12-08_RT7_1', 'Product.');
    await ordenar(p, 'merma');
    const mm = await ids(p);
    ok(mm[0] === '2026-12-08_RT7_1' && mm[mm.length - 1] === '2026-12-09_RT7_2', 'Merma: la mayor arriba; sin merma al final');
    await filtrar(p, 'sup', 'CABRERA MARTINEZ RICARDO');
    ok(JSON.stringify(await ids(p)) === JSON.stringify(['2026-12-07_FL1_1', '2026-12-07_FL1_2']), 'el orden se queda al filtrar');
    await ordenar(p, 'merma');
    ok(JSON.stringify(await ids(p)) === JSON.stringify(['2026-12-07_FL1_2', '2026-12-07_FL1_1']), 'y el filtro al regresar al orden original');

    // ── El renglón sigue abriendo su reporte ──
    await filtrar(p, 'sup', null);
    await p.click('#rp-lista tr[onclick*="2026-12-09_FL1_1"]'); await espera(p, 500);
    ok(/ERICK/.test(await txt(p, '#modal-box') || ''), 'el renglón abre su reporte');
    await p.click('#modal-box button:has-text("Cerrar")'); await espera(p, 150);

    // ── Cambiar el periodo (v1.24.0): la fecha que ya no está se limpia, lo demás se queda ──
    await filtrar(p, 'sup', null);
    await filtrar(p, 'op', 'ADRIAN GUADALUPE SOSA BAUTISTA');
    await filtrar(p, 'fecha', 'Lun 7 dic');
    await periodo(p, '2026-11-01', '2026-11-30');
    ok(JSON.stringify(await ids(p)) === JSON.stringify(['2026-11-30_FL1_1']) && await p.$eval('#rp-lista select[data-filtro="fecha"]', s => s.value === '')
      && /^1 de 1 reporte del 01\/11\/2026 al 30\/11\/2026$/.test(await txt(p, '#rp-cuenta')), 'otro periodo: se quita el filtro de fecha y se queda el de operador: ' + await txt(p, '#rp-cuenta'));
    await filtrar(p, 'fecha', 'Lun 30 nov');
    await periodo(p, '2026-11-30', '2026-12-07');
    ok(await p.$eval('#rp-lista select[data-filtro="fecha"]', s => s.value) === '2026-11-30', 'una fecha que sigue en el periodo se queda');
    await filtrar(p, 'fecha', null);
    ok(JSON.stringify(await ids(p)) === JSON.stringify(['2026-12-07_FL1_1', '2026-11-30_FL1_1']) && JSON.stringify(await opciones(p, 'fecha')) === JSON.stringify(['Todas', 'Lun 7 dic', 'Lun 30 nov']),
      'un periodo de dos meses junta los dos, solo con los días del periodo');
    ok(/verDetalle\('2026-11-30_FL1_1','2026-11'\)/.test(await p.$eval('#rp-lista tr[onclick*="2026-11-30_FL1_1"]', e => e.getAttribute('onclick'))), 'cada renglón abre su reporte en su mes');
    await p.click('button:has-text("Exportar a Excel")'); await espera(p, 200);
    ok(await p.inputValue('#ex-desde') === '2026-11' && await p.inputValue('#ex-hasta') === '2026-12', 'exportar propone los meses del periodo');
    await p.click('#modal-box button:has-text("Cancelar")'); await espera(p, 150);
    await periodo(p, '2026-12-09', '2026-12-01');
    ok(/«Inicio» es después de «Fin»/.test(await txt(p, '#rp-aviso') || '') && !(await p.$('#rp-lista tr.clic')) && await txt(p, '#rp-cuenta') === '', 'si «Inicio» es después de «Fin», lo dice y no muestra nada');
    await periodo(p, '2025-01-01', '2026-12-10');
    ok(/Elige un periodo de 12 meses o menos \(son 24\)/.test(await txt(p, '#rp-aviso') || ''), 'más de 12 meses: lo dice');
    await periodo(p, '2026-12-01', '2026-12-10');

    // ── Anulados: sin filtros de columna ──
    await p.selectOption('#rp-estado', 'anulado'); await espera(p, 300);
    ok(await p.$eval('#rp-quitar', e => e.classList.contains('hide')) && !(await p.$('#rp-lista select.th-filtro')), 'Mostrar: Anulados no lleva los filtros de columna');
    await p.selectOption('#rp-estado', ''); await espera(p, 200);
    ok((await ids(p)).length === 2, 'al volver siguen puestos');

    // ── «Ver reportes» del tablero los limpia ──
    await ordenar(p, 'vel');
    await p.evaluate(() => irAReportes('FL1', '2026-12')); await espera(p, 400);
    ok(JSON.stringify(await ids(p)) === JSON.stringify(['2026-12-09_FL1_1', '2026-12-07_FL1_2', '2026-12-07_FL1_1'])
      && !(await p.$('#rp-lista select.th-filtro.activo')) && !(await p.$('#rp-lista button.th-orden.activo')), '«Ver reportes» del tablero: toda la máquina, en su orden');
    ok(await p.inputValue('#rp-desde') === '2026-12-01' && await p.inputValue('#rp-hasta') === '2026-12-31', 'y el periodo es el mes completo');
    ok(JSON.stringify(await p.evaluate(() => window.__rechazos)) === '[]', 'ninguna escritura rechazada por las reglas');
    ok(p.errores.length === 0, 'sin errores ' + p.errores);
    await p.close();
  }
  {
    // Supervisor: ve lo mismo; arma el desglose pero no lo guarda
    const p = await abrir(b, '1237', {fecha: HOY, db: base()});
    await p.click('#nav button:has-text("Reportes")');
    await p.waitForSelector('#rp-lista table');
    await p.waitForFunction(() => !/…/.test(document.getElementById('rp-lista').textContent));
    await espera(p, 300);
    const f = await filas(p);
    ok(f.length === 6 && f[1][4] === 'ERICK ROMAN SANTIAGO TICANTE', 'el supervisor ve la columna Operador');
    const a = await arbol(p);
    ok(!a.prod.resumen['2026-12']['2026-12-09_FL1_1'].operadores, 'el supervisor no escribe el desglose');
    await filtrar(p, 'op', 'BERTA LUNA');
    ok((await ids(p)).length === 2, 'y filtra');
    ok(JSON.stringify(await p.evaluate(() => window.__rechazos)) === '[]' && p.errores.length === 0, 'supervisor sin errores ni escrituras rechazadas ' + p.errores);
    await p.close();
  }
  {
    // En teléfono: la tabla se recorre de lado y los filtros caben
    const p = await abrir(b, '2058', {fecha: HOY, db: base(), viewport: {width: 390, height: 844}});
    await p.click('#nav button:has-text("Reportes")').catch(async () => { await p.click('#menu-btn'); await p.click('#nav button:has-text("Reportes")'); });
    await p.waitForSelector('#rp-lista table');
    const anchoPag = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(anchoPag <= 392, 'la página no se sale del ancho del teléfono: ' + anchoPag);
    await p.close();
  }
  await b.close();
  console.log(`\nreportes: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
