// Tablero (SPEC-014): primero la suma de indicadores sin navegador, luego la
// pantalla con datos sembrados.   NODE_PATH=$(npm root -g) node pruebas/tablero.test.js
// Requiere chart.js@4.4.7 instalado (npm i chart.js@4.4.7) para las gráficas.
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const fuente = id => new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`).exec(html)[1];
const carga = (id, ...glob) => { const m = {exports: {}}; new Function('module', ...glob.map(g => g[0]), fuente(id))(m, ...glob.map(g => g[1])); return m.exports; };
const Calculo = carga('js-calculo'), {SEMILLA} = carga('js-semilla');
const Tablero = carga('js-tablero', ['Calculo', Calculo]);
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const cerca = (a, b, e) => a != null && b != null && Math.abs(a - b) < (e || 1e-9);

/* ── 1. Cuentas ── */
{
  const con = SEMILLA.conceptos, obj = Calculo.objetivosEn(SEMILLA.maquinas.FL1, '2026-06-01');
  const tramos = [
    {cantidad: 15000, minutos: 240, tipoEtiqueta: 'M', paros: {p_cambio_trabajo: {min: 40}, p_entonacion: {min: 30}, p_otro: {min: 20}}, merma: {m_arranque: {cant: 200}, m_tonalidad: {cant: 50}}},
    {cantidad: 9000, minutos: 240, tipoEtiqueta: 'E', paros: {p_cambio_trabajo: {min: 50}, p_comedor: {min: 30}}, merma: {m_arranque: {cant: 100}, m_manchas: {cant: 80}}}
  ];
  const cs = tramos.map(t => Calculo.tramo(t, {con, area: 'FLEXO', obj, turno: 1}));
  const r = Calculo.turno(cs, tramos);
  // Igual que resumenDe de la app
  const red = v => v == null || !isFinite(v) ? null : Math.round(v * 1e6) / 1e6;
  const paros = {}; tramos.forEach(t => Object.entries(t.paros).forEach(([k, v]) => paros[k] = (paros[k] || 0) + v.min));
  const res = {area: 'FLEXO', maquina: 'FL1', fecha: '2026-12-07', turno: 1, estado: 'cerrado', L: r.L, M: r.M, P: r.P, merma: r.merma,
    objProd: red(r.objProd), arrDesc: red(r.arrDesc), cambios: r.cambios, paros,
    ind: {vel: red(r.vel), disp: red(r.disp), prod: red(r.prod), mermaPct: red(r.mermaPct), objVel: r.objVel, objDisp: red(r.objDisp), objMerma: red(r.objMerma),
      cambioMax: Math.max(...r.cambios), objCambio: r.objCambio}, fuera: []};
  const t = Tablero.deResumen(res), a = Tablero.agregar([t]);
  ok(t.cerrado && t.Mef === r.M - r.P && t.mermaNeta === r.merma - r.arrDesc && t.cambios.length === 2, 'un resumen se vuelve turno para sumar');
  ok(cerca(a.ind.prod.v, r.prod, 1e-6) && cerca(a.ind.vel.v, r.vel, 1e-6) && cerca(a.ind.disp.v, r.disp, 1e-6) && cerca(a.ind.merma.v, r.mermaPct, 1e-6),
    'un solo turno da los mismos indicadores que el reporte');
  ok(cerca(a.ind.vel.obj, r.objVel) && cerca(a.ind.disp.obj, r.objDisp, 1e-6) && cerca(a.ind.merma.obj, r.objMerma, 1e-6) && a.ind.prod.obj === .95, 'y los mismos objetivos (productividad: 95%)');
  ok(cerca(a.ind.cumpl.v, r.cumplimiento, 1e-6), 'cumplimiento igual al del turno');
  ok(a.ind.cambio.n === 2 && cerca(a.ind.cambio.v, (r.cambios[0] + r.cambios[1]) / 2) && a.ind.cambio.dentro === r.cambios.filter(c => c <= r.objCambio).length / 2, 'tiempo de cambio: promedio de los cambios y cuántos a tiempo');
  // Resumen anterior a la v1.5.0: sin objProd, arrDesc ni cambios
  const viejo = JSON.parse(JSON.stringify(res)); delete viejo.objProd; delete viejo.arrDesc; delete viejo.cambios;
  const tv = Tablero.deResumen(viejo);
  ok(cerca(tv.objProd, r.objProd, .1) && cerca(tv.mermaNeta, r.merma - r.arrDesc, .05) && tv.cambios[0] === Math.max(...r.cambios), 'resúmenes viejos: se deducen de sus indicadores');
  ok(!Tablero.deResumen(Object.assign({}, res, {anulado: true})).cerrado && !Tablero.deResumen(Object.assign({}, res, {estado: 'borrador'})).cerrado, 'anulado o borrador no cuentan como cerrados');
}
{
  // Se suma, no se promedian porcentajes
  const T = (L, M, P, objProd, extra) => Object.assign({L, M, P, Mef: M - P, D: M, X: 0, objProd, objVel: 100, objDisp: .5, objMerma: .05, mermaNeta: L * .04, cambios: [], objCambio: null, debajo: false, paros: {}}, extra || {});
  const a = Tablero.agregar([T(10000, 480, 240, 20000), T(30000, 480, 80, 25000)]);
  ok(cerca(a.ind.prod.v, 40000 / 45000), 'productividad = metros entre lo esperado, no promedio de porcentajes');
  ok(cerca(a.ind.vel.v, 40000 / 640) && cerca(a.ind.disp.v, 640 / 960), 'velocidad y disponibilidad con los minutos de todos');
  // Con tiempo que no se le cuenta a la máquina (reglas del 10 de diciembre)
  const e = Tablero.agregar([T(10000, 480, 240, 20000, {X: 60, D: 420}), T(30000, 480, 80, 25000, {X: 0, D: 480, objDisp: .6})]);
  ok(cerca(e.ind.disp.v, 640 / 900) && cerca(e.ind.disp.obj, (.5 * 420 + .6 * 480) / 900) && cerca(e.ind.vel.v, 40000 / 640), 'disponibilidad sobre el tiempo disponible; la velocidad igual');
  const dr = Tablero.deResumen({estado: 'cerrado', L: 1000, M: 480, P: 200, noImp: 80, ind: {objVel: 100, objDisp: .5}});
  ok(dr.X === 80 && dr.D === 400 && cerca(dr.objProd, 100 * 400 * .5), 'el resumen trae los minutos que no se cuentan; sin objProd se deduce con el tiempo disponible');
  const b = Tablero.agregar([T(10000, 480, 240, 20000, {objVel: 100}), T(30000, 480, 80, 25000, {objVel: 200})]);
  ok(cerca(b.ind.vel.obj, (100 * 240 + 200 * 400) / 640), 'objetivo de velocidad ponderado por minutos efectivos');
  const c = Tablero.agregar([T(10000, 480, 240, 20000, {objMerma: .04}), T(30000, 480, 80, 25000, {objMerma: .06})]);
  ok(cerca(c.ind.merma.obj, (.04 * 10000 + .06 * 30000) / 40000) && cerca(c.ind.merma.v, .04), 'merma y su objetivo ponderados por metros');
  const d = Tablero.agregar([T(10000, 480, 240, null, {objVel: null, objDisp: null})]);
  ok(d.ind.prod.v == null && d.ind.vel.obj == null && Tablero.cumple('vel', d.ind.vel) === null && cerca(d.ind.vel.v, 10000 / 240), 'sin objetivos: valor sí, cumple no se dice');
  ok(Tablero.cumple('merma', {v: .05, obj: .052}) === true && Tablero.cumple('merma', {v: .06, obj: .052}) === false && Tablero.cumple('prod', {v: .99, obj: 1}) === false, 'cumple: en merma menos es mejor');
  ok(cerca(Tablero.contraObjetivo({v: .06, obj: .05}), 1.2) && Tablero.contraObjetivo({v: 1, obj: null}) === null, 'valor contra objetivo');
  const p = Tablero.pareto([{paros: {a: 30, b: 10}}, {paros: {a: 5, c: 0, b: 40}}], id => id);
  ok(JSON.stringify(p) === JSON.stringify([['b', 50], ['a', 35]]), 'pareto: suma, ordena y quita ceros');
  ok(JSON.stringify(Tablero.pareto([{paros: {a: 30, b: 10}}], () => 'x')) === JSON.stringify([['x', 40]]), 'pareto por categoría junta conceptos');
}

{
  // Objetivo de productividad: 95% (10 de diciembre de 2026)
  const ind = {productividad: true};
  ok(Calculo.OBJ_PROD === .95 && Calculo.incumplidos({tramos: 1, prod: .96, cambios: []}, ind).length === 0, 'productividad de 96% ya cumple');
  const f = Calculo.incumplidos({tramos: 1, prod: .94, cambios: []}, ind);
  ok(f.length === 1 && f[0].id === 'productividad' && f[0].objetivo === .95, 'la de 94% no, contra 95%');
  ok(Calculo.incumplidos({tramos: 1, prod: .95, cambios: []}, ind).length === 0, 'justo 95% cumple');
  // Lo cerrado antes, cuando el objetivo era 100%
  ok(Calculo.fueraVigente({fuera: ['productividad'], ind: {prod: .97}}).length === 0 && !Tablero.deResumen({estado: 'cerrado', fuera: ['productividad'], ind: {prod: .97}}).debajo,
    'un turno de 97% cerrado con el objetivo anterior ya no cuenta como debajo');
  ok(JSON.stringify(Calculo.fueraVigente({fuera: ['productividad', 'merma'], ind: {prod: .97}})) === '["merma"]', 'pero sigue debajo por lo demás');
  ok(JSON.stringify(Calculo.fueraVigente({fuera: ['productividad'], ind: {prod: .90}})) === '["productividad"]', 'y uno de 90% sigue debajo');
}

{
  // Lo de un operador en un turno (SPEC-014)
  const r = {estado: 'cerrado', area: 'FLEXO', maquina: 'FL1', fecha: '2026-12-07', turno: 1, L: 30000, M: 480, P: 100, noImp: 40, objProd: 32000,
    ind: {objVel: 95, objDisp: .55, objMerma: .05, objCambio: 90}, fuera: ['velocidad'], causa: 'cambios',
    operadores: {'489': {nomina: '489', nombre: 'ADRIAN', tramos: 2, L: 20000, M: 300, P: 60, X: 30, objProd: 21000, merma: 500, arrDesc: 100, objMerma: .048, cambios: {0: 50, 1: 70}, paros: {p_comedor: 30}, ops: {0: '52001', 1: '52002'}},
                 '490': {nomina: '490', nombre: 'BERTA', tramos: 1, L: 10000, M: 180, P: 40, X: 10, objProd: 11000, merma: 200, arrDesc: 0}}};
  const t = Tablero.deOperador(r, '489');
  ok(t.L === 20000 && t.M === 300 && t.Mef === 240 && t.D === 270 && t.objProd === 21000 && t.mermaNeta === 400 && t.objMerma === .048, 'lo de un operador: sus metros, minutos y esperado');
  ok(JSON.stringify(t.cambios) === '[50,70]' && JSON.stringify(t.ops) === '["52001","52002"]' && t.debajo && t.causa === 'cambios' && t.objVel === 95, 'sus cambios y OP; lo del turno (debajo, causa, objetivos) es del turno');
  ok(Tablero.deOperador(r, '999') === null, 'si no trabajó ese turno, nada');
  const a = Tablero.agregar([t, Tablero.deOperador(r, '490')]);
  ok(a.L === 30000 && cerca(a.ind.prod.v, 30000 / 32000) && cerca(a.ind.disp.v, (240 + 140) / (270 + 170)), 'dos operadores suman lo mismo que el turno');
}

/* ── 1b. ¿Dónde se pierde la productividad? (SPEC-022, v1.20.0) ── */
{
  const con = SEMILLA.conceptos;
  const ctx = {categoria: id => (con[id] || {}).categoria || 'otra', noResta: (id, a) => !!((con[id] || {}).noRestaDisp || {})[a],
    sinPrograma: id => id === 'p_falta_programa', minutosNT: n => { const h = Calculo.horarioDe(n.turno, 8); return h.fin - h.ini; },
    grupoNT: c => ({falta_personal: ['personal'], sin_programa: ['programa'], mantenimiento: ['fallas', 'mantenimiento']})[c] || null};
  // FL2: falta de operador 50 y comedor 30 no se le cuentan; cambio 40 (objetivo 30); falla mecánica 30
  const t1 = {area: 'FLEXO', maquina: 'FL2', M: 480, P: 150, X: 110, L: 18000, objVel: 80,
    paros: {p_falta_operador: 50, p_comedor: 30, p_cambio_trabajo: 40, p_falla_mecanica: 30}, ausencias: {Falta: 50}, sucesosVel: {velocidad_ideal: 1}};
  // RT6: 120 min sin OP por falta de personal (llegó tarde) y 60 por mantenimiento; corrió 300 min
  const t2 = {area: 'ROTO', maquina: 'RT6', M: 480, P: 180, X: 120, L: 27000, objVel: 100, paros: {},
    sinOP: {personal: 120, mantenimiento: 60}, ausencias: {'Llegó tarde': 120}};
  // Sin programa: 30 min de paro y 60 sin OP, aparte
  const t3 = {area: 'FLEXO', maquina: 'FL1', M: 480, P: 90, X: 90, L: 31200, objVel: 80, paros: {p_falta_programa: 30}, sinOP: {programa: 60}};
  const nts = [{causa: 'falta_personal', turno: 3, maquina: 'RT6'}, {causa: 'sin_programa', turno: 1, maquina: 'FL1'},
    {causa: 'paro_programado', turno: 1, maquina: 'FL1'}, {causa: 'mantenimiento', turno: 2, maquina: 'FL2'}];
  const r = Tablero.perdidas([t1, t2, t3], nts, ctx), G = r.grupos;
  ok(cerca(G.personal, 50 + 120 + 510) && r.personal.ntTurnos === 1 && r.personal.nt === 510 && r.personal.sinOP === 120 && r.personal.paros === 50,
    'falta de personal: paros de ausentismo + tiempo sin OP + turnos no trabajados: ' + JSON.stringify(r.personal));
  ok(cerca(r.fallas.cambios, 10) && cerca(r.fallas.mantenimiento, 30 + 60 + 450) && cerca(G.fallas, 10 + 30 + 60 + 450),
    'fallas: el cambio solo lo que pasó del objetivo; el tiempo sin OP y el turno por mantenimiento: ' + JSON.stringify(r.fallas));
  ok(cerca(G.normal, 30 + 30), 'operación normal: comedor y el cambio hasta su objetivo');
  ok(cerca(r.aparte.programa, 30 + 60 + 480), 'sin programa queda aparte (paros, tiempo sin OP y turnos)');
  ok(cerca(G.velocidad, (330 - 225) + (300 - 270) + (390 - 390)) && cerca(r.velocidad.velocidad_ideal, 105) && cerca(r.velocidad[''], 30) && cerca(r.metrosVel, 105 * 80 + 30 * 100),
    'velocidad: el tiempo de más por ir debajo de su objetivo, por tipo de suceso: ' + JSON.stringify(r.velocidad));
  ok(cerca(G.productivo, 225 + 270 + 390), 'productivo: los metros a la velocidad objetivo');
  ok(cerca(r.programado, 480 + 480 + (480 - 90) + 510 + 450), 'cada minuto cae en un solo grupo (sin programa no cuenta en lo programado)');
  ok(cerca(r.personal.motivos['Llegó tarde'], 120) && cerca(r.personal.motivos.Falta, 50), 'la falta de personal por motivo');
  ok(cerca(r.maquinas.RT6.personal, 120 + 510) && cerca(r.maquinas.FL2.fallas, 40 + 450) && cerca(r.maquinas.FL2.velocidad, 105), 'por máquina');
  // El tiempo sin OP entra al pareto como 'sinop_<causa>'
  const par = Tablero.pareto([Tablero.deResumen({area: 'ROTO', maquina: 'RT6', fecha: '2026-12-21', turno: 1, estado: 'cerrado', M: 480, P: 180, L: 1, paros: {p_comedor: 30}, sinOP: {mantenimiento: 60}})], id => id);
  ok(par.some(x => x[0] === 'sinop_mantenimiento' && x[1] === 60) && par.some(x => x[0] === 'p_comedor'), 'el pareto incluye el tiempo sin OP');
}

/* ── 1c. Capacidad (v1.21.0) ── */
{
  const d = Tablero.periodosCap('2026-12-21', 'dia', '2026-12-21');
  ok(d.length === 31 && d[0].k === '2026-11-21' && d[30].k === '2026-12-21' && !d[30].completo && d[29].completo, 'día: 31 días; hoy está en curso');
  const s = Tablero.periodosCap('2026-12-21', 'semana', '2026-12-21');
  ok(s.length === 52 && s[51].ini === '2026-12-21' && s[51].fin === '2026-12-27' && !s[51].completo && s[50].ini === '2026-12-14' && s[50].completo && s[0].ini === '2025-12-29',
    'semana: todas las del año (v1.21.3), de lunes a domingo, desde la que trae el 4 de enero; la de hoy en curso');
  ok(Tablero.periodosCap('2027-01-10', 'semana', '2027-01-10')[0].ini === '2027-01-04' && Tablero.periodosCap('2025-12-31', 'semana', '2026-12-21')[0].ini === '2024-12-30'
    && !Tablero.periodosCap('2025-12-31', 'semana', '2026-12-21').pop().completo, 'el año de «Hasta»; la última semana, si la corta «Hasta», no cuenta');
  const m = Tablero.periodosCap('2026-12-21', 'mes', '2026-12-21');
  ok(m.length === 12 && m[0].k === '2026-01' && m[11].k === '2026-12' && m[10].fin === '2026-11-30' && m[10].completo && !m[11].completo, 'mes: 12 meses; el de hoy en curso');
  const a = Tablero.periodosCap('2026-12-21', 'anio', '2026-12-21');
  ok(a.map(x => x.k).join() === '2024,2025,2026' && a[1].completo && !a[2].completo, 'año: desde 2024');
  // v1.21.1: por turno, en lugar de por día; un turno cuenta cuando ya salió
  const tu = Tablero.periodosCap('2026-12-21', 'turno', '2026-12-21', new Date(2026, 11, 21, 17, 0).getTime());
  ok(tu.length === 42 && tu[0].k === '2026-12-08_1' && tu[41].k === '2026-12-21_3' && tu[39].completo && !tu[40].completo && !tu[41].completo,
    'turno: 14 días × 3 turnos; a las 17:00 el turno 1 ya salió y el 2 está en curso');
  ok(Tablero.periodosCap('2026-12-20', 'turno', '2026-12-21', new Date(2026, 11, 21, 5, 0).getTime())[41].completo === false
    && Tablero.periodosCap('2026-12-20', 'turno', '2026-12-21', new Date(2026, 11, 21, 6, 0).getTime())[41].completo === true, 'el turno 3 sale a las 06:00 del día siguiente');
  const ct = Tablero.capacidad([{maquina: 'FL1', fecha: '2026-12-21', turno: 1, L: 90}, {maquina: 'FL1', fecha: '2026-12-21', turno: 2, L: 40}, {maquina: 'FL1', fecha: '2026-12-19', turno: 2, L: 110}], tu, 'turno').FL1;
  ok(ct.prom === 100 && ct.trabajados === 2 && ct.mejor.k === '2026-12-19_2' && ct.ultimo.k === '2026-12-21_1' && ct.serie[40].v === 40, 'turno: cada turno por su lado; el en curso no cuenta');
  // v1.21.4: con «Desde», del periodo donde cae; el que corta «Desde» no cuenta
  const sd = Tablero.periodosCap('2026-12-21', 'semana', '2026-12-21', null, '2026-03-04');
  ok(sd.length === 43 && sd[0].ini === '2026-03-02' && !sd[0].completo && sd[1].completo && !sd[42].completo, 'semana con «Desde»: desde su lunes; la primera la corta «Desde»');
  ok(Tablero.periodosCap('2026-12-21', 'semana', '2026-12-21', null, '2026-03-02')[0].completo, 'si «Desde» es lunes, la primera semana sí cuenta');
  const md = Tablero.periodosCap('2026-12-21', 'mes', '2026-12-21', null, '2025-06-15');
  ok(md.length === 19 && md[0].k === '2025-06' && !md[0].completo && md[1].completo, 'mes con «Desde»: puede ser más de 12 meses');
  ok(Tablero.periodosCap('2026-12-21', 'anio', '2026-12-21', null, '2023-05-01')[0].k === '2024' && Tablero.periodosCap('2026-12-21', 'anio', '2026-12-21', null, '2023-05-01')[0].completo,
    'antes de 2024 no hay datos: empieza en 2024');
  ok(Tablero.periodosCap('2026-06-30', 'mes', '2026-12-21', null, '2026-08-01').length === 12, '«Desde» después de «Hasta» no se usa');
  const atras = Tablero.periodosCap('2026-11-15', 'mes', '2026-12-21');
  ok(atras[11].k === '2026-11' && !atras[11].completo && atras[10].completo, 'con «Hasta» en el pasado, el último mes lo corta «Hasta»');
  ok(Tablero.periodosCap('2024-02-10', 'mes', '2026-12-21')[0].k === '2024-01', 'no antes de 2024');
  // Lo producido: domingo sin producción, hoy en curso
  const ts = [{maquina: 'FL1', fecha: '2026-12-19', L: 300}, {maquina: 'FL1', fecha: '2026-12-18', L: 100}, {maquina: 'FL1', fecha: '2026-12-18', L: 100},
    {maquina: 'FL1', fecha: '2026-12-21', L: 999}, {maquina: 'RT6', fecha: '2026-12-14', L: 50}, {maquina: 'FL1', fecha: '2025-05-01', L: 7}];
  const c = Tablero.capacidad(ts, d, 'dia'), f = c.FL1;
  ok(f.trabajados === 2 && f.prom === 250 && f.mejor.k === '2026-12-19' && f.mejor.v === 300 && f.ultimo.k === '2026-12-19',
    'día: promedio por día trabajado, sin el domingo ni el día en curso; mejor y último');
  ok(f.porTurno === 500 / 3 && f.turnosProm === 1.5 && f.total === 1499 && f.serie[30].v === 999 && f.serie[30].turnos === 1, 'por turno y turnos por día; la serie trae el día en curso');
  ok(!c.FL1.serie.some(p => p.v === 7) && c.RT6.prom === 50, 'fuera del periodo no cuenta; cada máquina por su lado');
  const cs = Tablero.capacidad(ts, s, 'semana');
  ok(cs.FL1.serie[50].v === 500 && cs.FL1.serie[51].v === 999 && cs.FL1.prom === 500 && cs.FL1.trabajados === 1 && cs.FL1.mejor.k === '2026-12-14', 'semana: se suma por semana de lunes');
  const sol = Tablero.capacidad([{maquina: 'X', fecha: '2026-12-21', L: 10}], d, 'dia').X;
  ok(sol.prom === null && sol.mejor === null && sol.trabajados === 0 && sol.total === 10, 'solo el periodo en curso: sin promedio');
}

/* ── 2. Periodos ── */
{
  const R = (p, h) => JSON.stringify(Tablero.rango(p, h));
  ok(R('semana', '2026-12-09') === '{"desde":"2026-12-07","hasta":"2026-12-09"}' && R('semana', '2026-12-06') === '{"desde":"2026-11-30","hasta":"2026-12-06"}', 'la semana empieza en lunes');
  ok(R('mes', '2026-12-09') === '{"desde":"2026-12-01","hasta":"2026-12-09"}' && R('mes_ant', '2026-01-15') === '{"desde":"2025-12-01","hasta":"2025-12-31"}', 'mes y mes anterior, también en enero');
  ok(R('3m', '2026-02-10') === '{"desde":"2025-12-01","hasta":"2026-02-10"}' && R('anio', '2026-12-09') === '{"desde":"2026-01-01","hasta":"2026-12-09"}' && R('anio_ant', '2026-12-09') === '{"desde":"2025-01-01","hasta":"2025-12-31"}', 'tres meses, año y año anterior');
  ok(Tablero.granularidad('2026-12-01', '2026-12-31') === 'dia' && Tablero.granularidad('2026-12-01', '2027-01-01') === 'semana' && Tablero.granularidad('2026-01-01', '2026-07-09') === 'semana' && Tablero.granularidad('2026-01-01', '2026-07-10') === 'mes', 'día hasta 31 días, semana hasta 190, luego mes');
  const ks = Tablero.claves('2026-11-04', '2026-11-24', 'semana');
  ok(JSON.stringify(ks) === '["2026-11-02","2026-11-09","2026-11-16","2026-11-23"]', 'semanas del periodo, aunque no tengan datos');
  ok(JSON.stringify(Tablero.meses('2025-11-20', '2026-02-01')) === '["2025-11","2025-12","2026-01","2026-02"]', 'meses que cruzan el año');
  ok(Tablero.anioAntes('2028-02-29') === '2027-02-28' && Tablero.anioAntes('2026-12-09') === '2025-12-09', 'un año antes (29 de febrero → 28)');
}

/* ── 3. Pantalla ── */
const {abrir, espera, txt, arbol, chromium, baseConCatalogos} = require('./arnes.js');
const HOY = new Date(2026, 11, 9, 10).getTime();   // miércoles 9 de diciembre, 10:00
const rs = (fecha, maquina, turno, L, objProd, extra) => {
  const area = /^FL/.test(maquina) ? 'FLEXO' : 'ROTO', M = 480, P = 120;
  return Object.assign({area, maquina, fecha, turno, estado: 'cerrado', origen: 'app', L, M, P, merma: L * .03, objProd, arrDesc: 0, cambios: [60],
    paros: {p_cambio_trabajo: 60, p_otro: 60}, ind: {vel: L / (M - P), disp: (M - P) / M, prod: L / objProd, mermaPct: .03, objVel: 95, objDisp: .55, objMerma: .05, cambioMax: 60, objCambio: 90},
    fuera: L < objProd ? ['productividad'] : [], causa: L < objProd ? 'mantenimiento' : null,
    // Un operador por turno (SPEC-014); toda la producción del turno es suya
    operadores: {[OPERADOR[fecha + maquina + turno] || '489']: {nomina: OPERADOR[fecha + maquina + turno] || '489', nombre: NOMBRES[OPERADOR[fecha + maquina + turno] || '489'],
      tramos: 1, L, M, P, objProd, merma: L * .03, arrDesc: 0, cambios: [60], paros: {p_cambio_trabajo: 60, p_otro: 60}, ops: ['5' + turno + maquina.slice(-1)]}}}, extra || {});
};
const OPERADOR = {'2026-12-07FL12': '490'}, NOMBRES = {489: 'ADRIAN GUADALUPE SOSA BAUTISTA', 490: 'BERTA LUNA'};
const id = (f, m, t) => `${f}_${m}_${t}`;
function base(){
  const resumen = {'2026-12': {}, '2025-12': {}};
  const pon = (r) => { resumen[r.fecha.slice(0, 7)][id(r.fecha, r.maquina, r.turno)] = r; };
  // Supervisores: 1237 por nómina; lo del Excel por su nombre (otro orden y con acento); RT7 es de otro
  pon(rs('2026-12-07', 'FL1', 1, 20000, 25000, {supervisorNomina: '1237', supervisorNombre: 'CABRERA MARTINEZ RICARDO'}));
  pon(rs('2026-12-07', 'FL1', 2, 30000, 25000, {origen: 'excel', supervisorNombre: 'Ricardo Cabrera Martínez'}));
  pon(rs('2026-12-07', 'RT7', 1, 27200, 30000, {supervisorNomina: '2432', supervisorNombre: 'LOPEZ RUIZ SAMUEL'}));
  pon(rs('2026-12-08', 'FL2', 1, 99999, 35000, {estado: 'borrador'}));
  pon(rs('2026-12-07', 'FL2', 1, 99999, 35000, {anulado: true}));
  pon(rs('2025-12-08', 'FL1', 1, 10000, 25000, {origen: 'excel', fuera: ['productividad'], causa: null}));
  return baseConCatalogos({resumen,
    noTrabajados: {'2026-12': {[id('2026-12-07', 'FL1', 3)]: {causa: 'sin_programa', porNomina: '1237'}}},
    acciones: {a1: {estado: 'abierta', que: 'Revisar rodillo', area: 'FLEXO', maquina: 'FL1', fechaCompromiso: '2026-12-01', causa: 'mantenimiento'},
               a2: {estado: 'cerrada', que: 'Ajustar tensión', area: 'ROTO', maquina: 'RT7', fechaCompromiso: '2026-12-20', causa: 'proceso'}}});
}
const kpi = (p, k) => txt(p, `[data-kpi="${k}"]`);
// La tarjeta de productividad se quitó (v1.14.0): la cuenta del periodo se revisa directo, como la arma el tablero
const prodTablero = p => p.evaluate(() => { const f = filtrosTablero(), x = ts => Tablero.agregar(ts.filter(t => t.cerrado)).ind.prod;
  const a = x(turnosTablero(f.desde, f.hasta, f)), b = f.comp ? x(turnosTablero(Tablero.anioAntes(f.desde), Tablero.anioAntes(f.hasta), f)) : null;
  const r = v => v && v.v != null ? Math.round(v.v * 1000) / 10 : null;
  return {v: r(a), obj: a && a.obj, ant: r(b)}; });
const listo = p => p.waitForFunction(() => /Actualizado/.test(document.getElementById('tb-estado').textContent) && !document.getElementById('pg-tablero').classList.contains('cargando'));
const grafica = (p, c) => p.evaluate(c => { const g = window.Chart && Chart.getChart(document.getElementById(c)); return g ? {n: g.data.datasets.length, etiquetas: g.data.labels, datos: g.data.datasets.map(d => d.data)} : null; }, c);

(async () => {
  const b = await chromium.launch();
  // ── Administrador ──
  {
    const p = await abrir(b, '2058', {fecha: HOY, db: base()});
    ok(await p.$('#nav button:has-text("Tablero")') != null, 'el administrador ve la pestaña Tablero');
    await p.click('#nav button:has-text("Tablero")'); await listo(p);
    ok(await p.inputValue('#tb-periodo') === '3m' && await p.inputValue('#tb-desde') === '2026-10-01' && await p.inputValue('#tb-hasta') === '2026-12-09', 'abre en los últimos tres meses');
    const prod = await prodTablero(p);
    ok(prod.v === 96.5 && prod.obj === .95 && prod.ant === 40, 'productividad del periodo: 77,200 m entre 80,000 esperados, sin borradores ni anulados; año anterior 40%: ' + JSON.stringify(prod));
    // Tarjetas (14 dic 2026): producción primero, rechazo junto a merma, sin productividad, paro ni acciones, y sin «cumple»
    ok(JSON.stringify(await p.$$eval('#tb-kpis [data-kpi]', x => x.map(e => e.dataset.kpi))) === '["produccion","vel","disp","merma","rechazo","cambio","cumpl","turnos"]',
      'tarjetas: producción, velocidad, disponibilidad, merma, rechazo de calidad, tiempo de cambio, cumplimiento y turnos');
    ok(!(await p.$('[data-kpi="prod"]')) && !(await p.$('[data-kpi="perdido"]')) && !(await p.$('[data-kpi="acciones"]')) && !(await p.$('#tb-kpis2')), 'sin tarjetas de productividad, tiempo de paro ni acciones');
    ok(!/cumple/.test(await txt(p, '#tb-kpis')) && !(await p.$('#tb-kpis .kpi-e')), 'las tarjetas ya no dicen si cumple');
    const vel = await kpi(p, 'vel');
    ok(/objetivo/.test(vel) && /año anterior:/.test(vel), 'pero siguen con su objetivo y el año anterior: ' + vel.replace(/\s+/g, ' '));
    ok(/[✓✗]/.test(await txt(p, '#tb-maq-tabla')), 'el ✓/✗ se queda en la tabla por máquina');
    ok(/77,200 m/.test(await kpi(p, 'produccion')), 'producción del periodo');
    const tur = await kpi(p, 'turnos');
    ok(/^Turnoscerrados3/.test(tur.replace(/\s+/g, "")) && /2 debajo del objetivo \(67%\)/.test(tur), 'turnos cerrados y cuántos debajo: ' + tur);
    // Metros producidos: el primero y el que sale de inicio (11 dic 2026)
    ok(JSON.stringify(await p.$$eval('#tb-inds [data-ind]', x => x.map(e => e.dataset.ind + (e.classList.contains('on') ? '*' : '')))) === '["metros*","prod","vel","disp","merma","cambio","cumpl","rechazo"]',
      'la tendencia empieza con «Metros producidos», ya elegido (y termina con el rechazo de calidad)');
    let g = await grafica(p, 'tb-tend');
    ok(g && g.n === 2 && g.datos[0][10] === 50000 && g.datos[1][10] === 27200 && /^Metros producidos por semana/.test(await txt(p, '#tb-tend-nota')), 'de inicio: metros por semana de Flexografía y Rotograbado, sin objetivo');
    g = await grafica(p, 'tb-maqs');
    ok(g && JSON.stringify(g.etiquetas) === '["FL1","RT7"]' && JSON.stringify(g.datos[0]) === '[50000,27200]', 'y por máquina, de más a menos metros');
    // Sin la columna «Debajo» ni la cobertura de turnos (11 dic 2026)
    const cab = await p.$$eval('#tb-maq-tabla th', x => x.map(e => e.textContent));
    ok(JSON.stringify(cab) === '["Máquina","Turnos","Producido","Productividad","Velocidad","Disponibilidad","Merma","Tiempo de cambio","Cumplimiento","Rechazo calidad",""]', 'la tabla por máquina ya no lleva «Debajo» y sí el rechazo de calidad: ' + JSON.stringify(cab));
    ok(!(await p.$('[data-kpi="cobertura"]')) && !(await p.$('#tb-cob')) && !/Cobertura de turnos/.test(await txt(p, '#pg-tablero')), 'ni la cobertura de turnos');
    await p.click('#tb-inds [data-ind="prod"]'); await espera(p, 150);
    g = await grafica(p, 'tb-tend');
    ok(g && g.n === 3 && g.etiquetas.length === 11 && g.etiquetas[0] === 'sem. 28 sep', 'tendencia por semana: Flexografía, Rotograbado y el objetivo: ' + JSON.stringify(g && g.etiquetas.slice(0, 2)));
    ok(g && g.datos[0][10] === 100 && g.datos[1][10] === 90.7 && g.datos[2].every(v => v === 95), 'la última semana: flexo 100%, roto 90.7%, objetivo 95%');
    g = await grafica(p, 'tb-maqs');
    ok(g && JSON.stringify(g.etiquetas) === '["RT7","FL1"]' && JSON.stringify(g.datos[0]) === '[95.4,105.3]', 'por máquina: de la peor a la mejor, en % de su objetivo (95%): ' + JSON.stringify(g && g.datos[0]));
    ok(/Cambio de trabajo/.test(JSON.stringify((await grafica(p, 'tb-par')).etiquetas)), 'pareto de tiempo perdido');
    ok(JSON.stringify((await grafica(p, 'tb-cau')).etiquetas) === '["Mantenimiento"]', 'causas de los turnos debajo del objetivo');
    await p.click('#tb-inds [data-ind="vel"]'); await espera(p, 150);
    ok(/^Velocidad por semana/.test(await txt(p, '#tb-tend-nota')) && /Velocidad como % de su objetivo/.test(await txt(p, '#tb-maq-nota')), 'cambiar de indicador cambia las dos gráficas');
    await p.click('#tb-inds [data-ind="prod"]');
    // Una máquina: clic en su renglón
    await p.click('#tb-maq-tabla tr[data-maq="FL1"] td:first-child'); await espera(p, 200);
    ok(await p.inputValue('#tb-maq') === 'FL1' && await p.inputValue('#tb-area') === 'FLEXO', 'clic en la máquina filtra el tablero');
    ok(await p.$eval('#tb-maqs-caja', e => e.classList.contains('hide')), 'con una máquina se oculta la gráfica por máquina');
    ok((await prodTablero(p)).v === 100 && /✓/.test(await txt(p, '#tb-maq-tabla tr[data-maq="FL1"]')), 'FL1 sola cumple su productividad');
    ok((await grafica(p, 'tb-tend')).n === 2, 'una máquina: su línea y su objetivo');
    // Ver reportes
    await p.selectOption('#tb-maq', ''); await p.selectOption('#tb-area', ''); await p.dispatchEvent('#tb-area', 'change'); await espera(p, 150);
    await p.click('#tb-maq-tabla [data-rep="RT7"]'); await espera(p, 400);
    ok(!(await p.$eval('#pg-reportes', e => e.classList.contains('hide'))) && await p.inputValue('#rp-maq') === 'RT7' && await p.inputValue('#rp-desde') === '2026-12-01' && await p.inputValue('#rp-hasta') === '2026-12-31', '«Ver reportes» abre los reportes de esa máquina, del mes completo');
    // Periodo sin datos
    await p.click('#nav button:has-text("Tablero")'); await listo(p);
    await p.selectOption('#tb-periodo', 'anio_ant'); await listo(p); await espera(p, 200);
    ok(/No hay turnos cerrados/.test(await txt(p, '#tb-aviso') || '') === false, 'año anterior: el turno importado de 2025 sí cuenta');
    await p.selectOption('#tb-periodo', 'personal'); await p.fill('#tb-desde', '2024-03-01'); await p.dispatchEvent('#tb-desde', 'change');
    await p.fill('#tb-hasta', '2024-03-31'); await p.dispatchEvent('#tb-hasta', 'change'); await listo(p);
    ok(/No hay turnos cerrados/.test(await txt(p, '#tb-aviso')) && /—/.test(await kpi(p, 'vel')) && (await prodTablero(p)).v == null, 'periodo sin datos: lo dice y no inventa números');
    // Cómo se calcula cada indicador
    const formulas = await p.$$eval('#tb-formulas [data-formula]', x => x.map(e => [e.dataset.formula, e.querySelector('h4').textContent, e.querySelector('.tb-ecu').textContent]));
    ok(JSON.stringify(formulas.map(x => x[0])) === '["prod","vel","disp","merma","cambio","cumpl"]', 'al final: cómo se calcula cada uno de los seis indicadores');
    ok(formulas[0][2] === 'Producido ÷ Producción esperada' && formulas[1][2] === 'Producido ÷ Minutos efectivos' && formulas[2][2] === 'Minutos efectivos ÷ Tiempo disponible'
       && formulas[3][2] === '(Merma − Arranque descontado) ÷ Producido', 'con su fórmula');
    const fc = await txt(p, '[data-formula="cambio"]'), fm = await txt(p, '[data-formula="merma"]');
    ok(/Flexografía:[^\n]*Cambio de trabajo/.test(fc) && /Montaje de grabados/.test(fc), 'los conceptos del cambio salen del catálogo: ' + fc.slice(0, 120));
    ok(/Laminado: Arranque(?!, Tonalidad)/.test(fm) && /Flexografía: Arranque, Tonalidad/.test(fm), 'y los del arranque descontado, por área');
    const nc = await txt(p, '[data-formula-nocuenta]');
    ok(/Flexografía:[^\n]*Comedor/.test(nc) && /Junta \/ capacitación/.test(nc) && /Falta de programa/.test(nc) && /Falta de operador/.test(nc)
       && /Falla de energía eléctrica/.test(nc) && /Liberación del cliente/.test(nc) && /tiempo de cambio hasta el objetivo/.test(nc), 'dice qué no se le cuenta a la máquina: ' + nc.slice(0, 160));
    ok(/Productividad ÷ 95%, con tope de 100%/.test(await txt(p, '[data-formula="cumpl"]')), 'y cómo entra la productividad en el cumplimiento');
    const alFinal = await p.evaluate(() => { const cs = [...document.querySelectorAll('#pg-tablero .tb-cuerpo .card')]; return cs[cs.length - 1].contains(document.getElementById('tb-formulas')); });
    ok(alFinal, 'es la última tarjeta del tablero');
    // ── Operador (SPEC-014) ──
    await p.setViewportSize({width: 1240, height: 900}); await p.selectOption('#tb-periodo', '3m'); await listo(p); await espera(p, 200);
    const fondos = await p.$$eval('.tb-filtros > div', x => x.filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().bottom)));
    ok(Math.max(...fondos) - Math.min(...fondos) <= 12, 'en 1240 px los filtros, el operador y los botones caben en un renglón: ' + JSON.stringify(fondos));
    const opciones = await p.$$eval('#tb-op option', x => x.map(e => e.textContent));
    ok(JSON.stringify(opciones) === '["Todos","ADRIAN GUADALUPE SOSA BAUTISTA · 489","BERTA LUNA · 490"]', 'operadores del periodo: ' + JSON.stringify(opciones));
    ok(await p.$eval('#tb-rep', e => e.disabled), 'sin operador, el reporte está apagado');
    await p.selectOption('#tb-op', '489'); await espera(p, 300);
    ok(!(await p.$eval('#tb-rep', e => e.disabled)), 'con operador se prende');
    ok(/47,200 m/.test(await kpi(p, 'produccion')) && /Turnos trabajados\s*2/.test(await kpi(p, 'turnos')), 'sus metros y sus turnos: ' + await kpi(p, 'produccion'));
    ok((await prodTablero(p)).v === 85.8, 'su productividad: 47,200 de 55,000 esperados');
    let gt = await grafica(p, 'tb-tend');
    ok(gt.n === 2 && /ADRIAN/.test(await txt(p, '#tb-tend-nota')), 'tendencia: su línea y el objetivo');
    // Metros producidos
    await p.click('#tb-inds [data-ind="metros"]'); await espera(p, 200);
    gt = await grafica(p, 'tb-tend');
    ok(gt.n === 1 && gt.datos[0][10] === 47200 && /^Metros producidos por semana/.test(await txt(p, '#tb-tend-nota')), 'metros producidos en la tendencia, sin objetivo: ' + gt.datos[0][10]);
    let gm = await grafica(p, 'tb-maqs');
    ok(gm && JSON.stringify(gm.etiquetas) === '["RT7","FL1"]' && JSON.stringify(gm.datos[0]) === '[27200,20000]', 'y por máquina, de más a menos metros');
    // Reporte tamaño carta
    await p.evaluate(() => { window.print = () => { window.__impreso = (window.__impreso || 0) + 1; }; });
    await p.click('#tb-rep');
    await p.waitForFunction(() => window.__impreso === 1);
    const imp = await txt(p, '#impresion');
    ok(/ADRIAN GUADALUPE SOSA BAUTISTA/.test(imp) && /Nómina 489/.test(imp) && /Máquinas: FL1, RT7/.test(imp), 'el reporte lleva nombre, nómina, periodo y máquinas');
    ok(/47,200 m/.test(imp) && /Productividad\s*85\.8%\s*95%\s*✗ no cumple/.test(imp.replace(/\s+/g, ' ')), 'sus resultados contra el objetivo');
    ok(/Planta en sus máquinas/.test(imp) && (await p.$$('#impresion .ri-det tbody tr')).length === 2 && (await p.$$('#impresion img')).length === 4, 'comparación con la planta, sus dos turnos y cuatro gráficas');
    // 11 dic 2026: merma y tiempo de cambio, sin el texto del pie, y firma de enterado al final
    const titulos = await p.$$eval('#impresion .ri-graf .ri-h', x => x.map(e => e.textContent));
    ok(JSON.stringify(titulos) === '["Metros producidos por semana","Productividad por semana","Merma por semana","Tiempo de cambio por semana"]', 'gráficas: ' + JSON.stringify(titulos));
    ok(!/Emitido el|«Planta en sus máquinas»: todos los turnos/.test(imp), 'ya no lleva el texto del pie');
    const firma = (await txt(p, '#impresion .ri-firma')).replace(/\s+/g, ' ');
    ok(/Enterado/.test(firma) && /ADRIAN GUADALUPE SOSA BAUTISTA · Nómina 489/.test(firma) && /Nombre y firma/.test(firma) && /Fecha/.test(firma)
       && await p.evaluate(() => { const h = [...document.querySelectorAll('#impresion .ri-hoja')]; return h[h.length - 1].lastElementChild.classList.contains('ri-firma'); }),
      'al final, firma de enterado del operador: ' + firma.slice(0, 120));
    ok(await p.evaluate(() => document.body.classList.contains('imprimiendo')), 'al imprimir solo sale el reporte');
    await p.emulateMedia({media: 'print'});
    const visibles = await p.evaluate(() => [...document.body.children].filter(e => getComputedStyle(e).display !== 'none').map(e => e.id));
    ok(JSON.stringify(visibles) === '["impresion"]', 'en la impresión no sale nada más: ' + JSON.stringify(visibles));
    await p.pdf({path: '/tmp/tb-reporte.pdf', format: 'Letter', printBackground: true});
    await p.emulateMedia({media: 'screen'});
    await p.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    ok(!(await p.evaluate(() => document.body.classList.contains('imprimiendo'))), 'después de imprimir vuelve el tablero');
    await p.selectOption('#tb-op', ''); await espera(p, 200);
    ok(p.errores.length === 0, 'tablero sin errores ' + p.errores);
    await p.close();
  }
  // ── Consulta (con las reglas reales) y supervisor ──
  {
    const p = await abrir(b, '900', {fecha: HOY, db: base()});
    ok(await p.$('#nav button:has-text("Tablero")') != null, 'el de consulta ve el tablero');
    await p.click('#nav button:has-text("Tablero")'); await listo(p);
    ok((await prodTablero(p)).v === 96.5 && /77,200 m/.test(await kpi(p, 'produccion')) && !(await txt(p, '#tb-aviso')), 'y las reglas lo dejan leer resúmenes y no trabajados');
    ok((await p.$$('#tb-formulas [data-formula]')).length === 6, 'consulta también ve cómo se calcula');
    ok(await p.$eval('#tb-mio-caja', e => e.classList.contains('hide')), 'consulta no tiene «Mi reporte»');
    ok(p.errores.length === 0, 'consulta sin errores ' + p.errores);
    await p.close();
    // Supervisores (11 dic 2026): ven el tablero y tienen «Mi reporte»
    const s = await abrir(b, '1237', {fecha: HOY, db: base(), viewport: {width: 1240, height: 900}});
    ok(await s.$('#nav button:has-text("Tablero")') != null, 'el supervisor ve el tablero');
    await s.click('#nav button:has-text("Tablero")'); await listo(s);
    ok((await prodTablero(s)).v === 96.5 && /77,200 m/.test(await kpi(s, 'produccion')) && !(await txt(s, '#tb-aviso')), 'con los mismos datos que todos');
    const orden = await s.$$eval('.tb-filtros button', x => x.map(e => e.textContent.trim()));
    ok(JSON.stringify(orden) === '["Actualizar","Reporte operador","Mi reporte"]', '«Mi reporte» a la derecha de «Reporte operador»: ' + JSON.stringify(orden));
    const fondos = await s.$$eval('.tb-filtros > div:not(.hide)', x => x.filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().bottom)));
    ok(Math.max(...fondos) - Math.min(...fondos) <= 12, 'todo sigue en un renglón: ' + JSON.stringify(fondos));
    await s.evaluate(() => { window.print = () => { window.__impreso = (window.__impreso || 0) + 1; }; });
    await s.click('#tb-mio');
    await s.waitForFunction(() => window.__impreso === 1);
    const mio = (await txt(s, '#impresion')).replace(/\s+/g, ' ');
    ok(/Reporte del supervisor/.test(mio) && /CABRERA MARTINEZ RICARDO/.test(mio) && /Nómina 1237/.test(mio), 'su reporte, con su nombre y nómina: ' + mio.slice(0, 120));
    ok(/50,000 m/.test(mio) && /Turnos supervisados\s*2/.test(mio) && (await s.$$('#impresion .ri-det tbody tr')).length === 2,
      'sus dos turnos: el suyo por nómina y el del Excel por su nombre; el de otro supervisor no');
    ok(/Productividad\s*100%\s*95%\s*✓ cumple/.test(mio), 'sus indicadores contra el objetivo');
    const ops = await s.$$eval('#impresion .ri-ops tbody tr td:first-child', x => x.map(e => e.textContent));
    ok(JSON.stringify(ops) === '["BERTA LUNA","ADRIAN GUADALUPE SOSA BAUTISTA"]', 'y sus operadores en esos turnos: ' + JSON.stringify(ops));
    ok(/CABRERA MARTINEZ RICARDO · Nómina 1237/.test((await txt(s, '#impresion .ri-firma')).replace(/\s+/g, ' ')) && /turnos que supervisé/.test(await txt(s, '#impresion .ri-firma')), 'firma de enterado del supervisor');
    await s.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    ok(s.errores.length === 0, 'supervisor sin errores ' + s.errores);
    await s.close();
    // Si no supervisó turnos en el periodo, lo dice
    const ad = await abrir(b, '2058', {fecha: HOY, db: base()});
    await ad.click('#nav button:has-text("Tablero")'); await listo(ad);
    ok(!(await ad.$eval('#tb-mio-caja', e => e.classList.contains('hide'))), 'el administrador también tiene «Mi reporte»');
    await ad.evaluate(() => { window.print = () => { window.__impreso = 1; }; });
    await ad.click('#tb-mio'); await espera(ad, 400);
    ok(/No tienes turnos cerrados como supervisor/.test(await txt(ad, '#toast') || '') && !(await ad.evaluate(() => window.__impreso)), 'sin turnos suyos, avisa y no imprime');
    await ad.close();
  }
  // ── Sin la librería de gráficas ──
  {
    const p = await abrir(b, '2058', {fecha: HOY, db: base(), sinGraficas: true});
    await p.click('#nav button:has-text("Tablero")'); await listo(p);
    ok(/No se pudo cargar la librería de gráficas/.test(await txt(p, '#tb-aviso')) && /77,200 m/.test(await kpi(p, 'produccion')) && /RT7/.test(await txt(p, '#tb-maq-tabla')), 'sin gráficas: avisa y deja números y tablas');
    ok(p.errores.length === 0, 'sin gráficas no truena ' + p.errores);
    await p.close();
  }
  // ── Turnos guardados antes de la v1.7.0: el desglose por operador se completa solo ──
  {
    const viejo = (fecha, maq, turno, tramos) => ({area: /^FL/.test(maq) ? 'FLEXO' : 'ROTO', maquina: maq, fecha, turno, estado: 'cerrado', origen: 'excel', archivo: 'Base 2026.xlsx', tramos});
    const tr = (nom, nombre, op, cant, objProd) => ({operadorNomina: nom, operadorNombre: nombre, inicio: '06:00', fin: '10:00', op, etiqueta: '30120', tipoEtiqueta: 'M', cantidad: cant,
      paros: {p_cambio_trabajo: {min: 30}, p_otro: {min: 30}}, merma: {m_arranque: {cant: 100}}, ind: {objProd, arrDesc: 100, objMerma: .05, cambio: 30}});
    const db = base();
    db.prod.reportes = {'2026-12': {
      '2026-12-07_FL3_1': viejo('2026-12-07', 'FL3', 1, {a: tr('489|', '', '6001', 9000, 10000), b: Object.assign(tr('1502', 'ERICK ROMAN', '6002', 4000, 5000), {inicio: '10:00', fin: '14:00'})}),
      '2026-12-07_FL4_1': viejo('2026-12-07', 'FL4', 1, {a: tr('1502', 'ERICK ROMAN', '6003', 7000, 8000)})}};
    const sinDesglose = (id, L, objProd) => Object.assign(rs('2026-12-07', id.split('_')[1], 1, L, objProd, {origen: 'excel'}), {tramos: 2});
    const r1 = sinDesglose('2026-12-07_FL3_1', 13000, 15000), r2 = sinDesglose('2026-12-07_FL4_1', 7000, 8000);
    delete r1.operadores; delete r2.operadores;
    db.prod.resumen['2026-12']['2026-12-07_FL3_1'] = r1; db.prod.resumen['2026-12']['2026-12-07_FL4_1'] = r2;
    for(const [nom, guarda] of [['2058', true], ['900', false]]){
      const p = await abrir(b, nom, {fecha: HOY, db: JSON.parse(JSON.stringify(db))});
      await p.click('#nav button:has-text("Tablero")'); await listo(p);
      await p.waitForFunction(() => { const o = [...document.querySelectorAll('#tb-op option')].map(e => e.textContent).join('|'); return /ERICK/.test(o); }, null, {timeout: 30000});
      await espera(p, 400);
      const ops = await p.$$eval('#tb-op option', x => x.map(e => e.textContent));
      ok(ops.includes('ERICK ROMAN SANTIAGO TICANTE · 1502') && ops.filter(o => /· 489$/.test(o)).length === 1 && !ops.some(o => /\|/.test(o) || /Sin nombre/.test(o)),
        (guarda ? 'administrador' : 'consulta') + ': aparecen los operadores de lo guardado antes, con su nombre del padrón; «489|» es el 489: ' + JSON.stringify(ops));
      await p.selectOption('#tb-op', '1502'); await espera(p, 300);
      ok(/11,000 m/.test(await kpi(p, 'produccion')) && (await prodTablero(p)).v === 84.6, 'y sus producciones: 4,000 + 7,000 m de 13,000 esperados: ' + JSON.stringify(await prodTablero(p)));
      await p.selectOption('#tb-op', '489'); await espera(p, 300);
      ok(/56,200 m/.test(await kpi(p, 'produccion')), 'el 489 suma lo de «489|» (9,000) a sus 47,200');
      ok(!(await txt(p, '#tb-op-nota')) || await p.$eval('#tb-op-nota', e => e.classList.contains('hide')), 'ya no avisa que falte el desglose');
      const g = await p.evaluate(() => Chart.getChart(document.getElementById('tb-tend')).scales.y.ticks.map(t => t.label));
      ok(g.every(x => !/\d\.\d{3,}/.test(x)), 'el eje no enseña decimales larguísimos: ' + JSON.stringify(g));
      await espera(p, 500);
      const a = await arbol(p);
      const guardado = !!(a.prod.resumen['2026-12']['2026-12-07_FL3_1'].operadores || {})['1502'];
      ok(guardado === guarda, guarda ? 'el administrador lo deja guardado en el resumen' : 'consulta no escribe nada');
      if(guarda){ const o = a.prod.resumen['2026-12']['2026-12-07_FL3_1'].operadores;
        ok(o['489'].L === 9000 && o['489'].objProd === 10000 && o['1502'].tramos === 1 && JSON.stringify(Object.values(o['489'].ops)) === '["6001"]', 'con lo que ya tenía guardado cada OP'); }
      ok(p.errores.length === 0, 'sin errores ' + p.errores);
      await p.close();
    }
  }
  // ── Teléfono ──
  {
    const p = await abrir(b, '2058', {fecha: HOY, db: base(), viewport: {width: 390, height: 844}});
    await p.click('#nav button:has-text("Tablero")'); await listo(p); await espera(p, 300);
    const ancho = await p.evaluate(() => document.documentElement.scrollWidth);
    ok(ancho <= 392, 'en el teléfono no hay desplazamiento lateral: ' + ancho);
    await p.screenshot({path: '/tmp/tb-telefono.png', fullPage: true});
    ok(p.errores.length === 0, 'teléfono sin errores ' + p.errores);
    await p.close();
  }
  await b.close();
  console.log(`\ntablero: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
