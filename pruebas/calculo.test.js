// Fórmulas de los indicadores (SPEC-008, Anexo B), sin navegador.   node pruebas/calculo.test.js
// Toma Calculo y la semilla del propio index.html.
//
// Comparación completa contra un Excel real (opcional): exporta sus renglones con
// pruebas/excel_a_json.py y corre   EXCEL_JSON=ruta.json node pruebas/calculo.test.js
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const carga = id => { const m = {exports: {}}; new Function('module', new RegExp(`<script id="${id}">([\\s\\S]*?)</script>`).exec(html)[1])(m); return m.exports; };
const Calculo = carga('js-calculo'), {SEMILLA} = carga('js-semilla');
const con = SEMILLA.conceptos;
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c){ fallas++; console.log('FALLA ' + m); } };
const cerca = (a, b) => a != null && b != null && Math.abs(a - b) < 1e-9;
const obj = maq => Calculo.objetivosEn(SEMILLA.maquinas[maq], '2026-06-01');

ok(Calculo.minutos('21:30', '06:00') === 510 && Calculo.minutos('06:00', '14:00') === 480, 'minutos cruzan la medianoche');
ok(cerca(obj('FL1').disp[1], 25000 / (95 * 480)) && cerca(obj('RT6').disp[3], 35000 / (125 * 510)), 'disponibilidad objetivo como en el Excel');
ok(!!Calculo.objetivosEn(SEMILLA.maquinas.FL1, '2024-01-01') && !Calculo.objetivosEn(SEMILLA.maquinas.FL1, '2023-12-31'), 'objetivos vigentes desde 2024');

// Tramo típico de flexo
const t = {cantidad: 15000, minutos: 240, tipoEtiqueta: 'M',
  paros: {p_cambio_trabajo: {min: 40}, p_entonacion: {min: 30}, p_otro: {min: 20}}, merma: {m_arranque: {cant: 200}, m_tonalidad: {cant: 50}}};
let r = Calculo.tramo(t, {con, area: 'FLEXO', obj: obj('FL1'), turno: 1, op: {cantidad: 15000, merma: 250, arrPrevio: 0}});
ok(r.P === 90 && cerca(r.vel, 100) && cerca(r.disp, 150 / 240), 'velocidad y disponibilidad');
ok(cerca(r.objProd, 95 * 240 * obj('FL1').disp[1]) && cerca(r.prod, 15000 / r.objProd), 'productividad contra velocidad × minutos × disponibilidad');
ok(r.cambio === 70, 'tiempo de cambio: cambio de trabajo + entonación');
ok(r.arrDesc === 160 && cerca(r.mermaPct, 90 / 15000) && r.objMerma === 0.048, 'arranque y tonalidad hasta el tope; objetivo de manga');
ok(cerca(r.cumplimiento, (Math.min(1, r.disp / r.objDisp) + r.prod + 1 + r.vel / r.objVel) / 4), 'cumplimiento');

// El arranque ya descontado en tramos anteriores de la OP baja el tope
r = Calculo.tramo(t, {con, area: 'FLEXO', obj: obj('FL1'), turno: 1, op: {cantidad: 30000, merma: 500, arrPrevio: 100}});
ok(r.arrDesc === 60 && cerca(r.mermaPct, 190 / 30000), 'tope de arranque por OP y merma contra toda la OP');
r = Calculo.tramo(t, {con, area: 'FLEXO', obj: obj('FL1'), turno: 1, op: {cantidad: 30000, merma: 500, arrPrevio: 200}});
ok(r.arrDesc === 0, 'pasado el tope ya no se descuenta');

// Casos borde del Excel
ok(Calculo.tramo({cantidad: 100, minutos: 60, paros: {p_comedor: {min: 60}}, merma: {}}, {con, area: 'FLEXO', obj: obj('FL1'), turno: 1}).vel === null, 'paros que llenan el tramo: velocidad vacía');
ok(Calculo.tramo({cantidad: 300, minutos: 60, paros: {}, merma: {m_registro: {cant: 300}}}, {con, area: 'FLEXO', obj: obj('FL1'), turno: 1}).vel === 0, 'todo fue merma: velocidad cero');
ok(Calculo.tramo({cantidad: 0, minutos: 60, paros: {}, merma: {}}, {con, area: 'FLEXO', obj: obj('FL1'), turno: 1}).mermaPct === 0, 'sin producción ni merma: merma cero');
ok(Calculo.tiempoCambio({paros: {p_autorizacion_calidad: {min: 20}}, merma: {m_arranque: {cant: 100}}}, con, 'ROTO') === 20, 'autorización con arranque cuenta como cambio');
ok(Calculo.tiempoCambio({paros: {p_autorizacion_calidad: {min: 20}}, merma: {}}, con, 'ROTO') === null, 'autorización sola no es cambio');
ok(Calculo.tiempoCambio({prueba: true, paros: {p_cambio_trabajo: {min: 20}}}, con, 'ROTO') === null, 'la prueba no cuenta como cambio');
ok(Calculo.tiempoCambio({paros: {p_cambio_trabajo: {min: 30}, p_falta_operador: {min: 15}, p_autorizacion_calidad: {min: 10}}}, con, 'LAMINADO') === 55, 'laminado: cambio con falta de operador, como el Excel');

// Turno
const lista = [t, Object.assign({}, t, {prueba: true})];
const cs = lista.map(x => Calculo.tramo(x, {con, area: 'FLEXO', obj: obj('FL1'), turno: 1}));
const tr = Calculo.turno(cs, lista);
ok(tr.tramos === 1 && tr.L === 15000, 'el turno no cuenta los tramos de prueba');
ok(tr.prueba && tr.prueba.tramos === 1 && tr.prueba.L === 15000 && tr.prueba.P === cs[1].P, 'lo de prueba se junta aparte para mostrarlo');
const soloPrueba = Calculo.turno([cs[1]], [lista[1]]);
ok(soloPrueba.tramos === 0 && soloPrueba.L === 0 && soloPrueba.prueba.L === 15000 && soloPrueba.vel == null && soloPrueba.prod == null && soloPrueba.mermaPct == null, 'turno solo de prueba: no se evalúa, pero conserva sus metros');
ok(Calculo.turno([cs[0]], [lista[0]]).prueba === null, 'sin prueba, prueba es null');
const F = Calculo.fueraDeTurno;
ok(F(1, '06:00', '14:00') === null && F(2, '14:00', '21:30') === null && F(3, '21:30', '06:00') === null && F(3, '23:00', '02:15') === null && F(3, '00:30', '05:00') === null, 'dentro del turno, también el 3 que cruza la medianoche');
ok(/fin \(15:00\) está fuera del turno 1, que es de 06:00 a 14:00/.test(F(1, '06:00', '15:00')), 'fin después del turno 1');
ok(/inicio \(05:30\) está fuera del turno 1/.test(F(1, '05:30', '08:00')), 'inicio antes del turno 1');
ok(/inicio \(21:00\)/.test(F(3, '21:00', '23:00')) && /fin \(06:30\)/.test(F(3, '22:00', '06:30')) && /fin \(14:30\)/.test(F(2, '14:00', '14:30') || 'x') === false, 'turno 3: antes de 21:30 o después de 06:00 no');
ok(/anterior a la de inicio/.test(F(2, '18:00', '16:00')) && /fuera del turno 1/.test(F(1, '13:00', '01:00')), 'fin antes que inicio');
const T = Calculo.tipoEtiqueta;
ok(['E','e ','Envolvente','ENVOLVENTE','E - Envolvente'].every(x => T(x) === 'E'), 'envolvente como venga');
ok(['M','Manga','MANGA TERMOENCOGIBLE','Termoencogible','Sleeve'].every(x => T(x) === 'M'), 'manga como venga');
ok(['A','Autoadherible','AUTOADHERIBLE','Adherible','Pressure sensitive'].every(x => T(x) === 'A'), 'autoadherible como venga');
ok(['', null, 0, '0', 'ETIQUETA', 'X', 'EM'].every(x => T(x) === ''), 'lo que no es tipo no se adivina');
const fuera = Calculo.incumplidos(tr, SEMILLA.areas.FLEXO.indicadores).map(f => f.id);
ok(fuera.includes('productividad') === (tr.prod < 1) && fuera.includes('velocidad') === (tr.vel < 95), 'incumplidos según objetivo');
const cat = Calculo.porCategoria([{paros: {p_comedor: {min: 90}, p_falla_mecanica: {min: 30}}, merma: {}}], con);
ok(Calculo.causaSugerida(cat, [{id: 'productividad'}]) === 'mantenimiento', 'el comedor no se sugiere como causa');
ok(Calculo.causaSugerida({}, [{id: 'velocidad'}]) === 'productividad', 'sin paros, la causa es la velocidad');
const d = Calculo.turnoDeHora(new Date(2026, 11, 8, 3, 0));
ok(d.turno === 3 && d.fecha === '2026-12-07', 'a las 3 a. m. es el tercer turno del día anterior');

// Comparación contra el Excel real
if(process.env.EXCEL_JSON){
  const X = JSON.parse(fs.readFileSync(process.env.EXCEL_JSON, 'utf8'));
  const {hdr, rows} = X['REPORTE IMPRESIÓN'];
  const ix = n => hdr.indexOf(n), iArr = ix('Arranque'), iCom = ix('Comentarios (PRUEBA=X)');
  const mapa = [];
  hdr.forEach((h, i) => { if(i <= ix('Minutos del turno') || i >= iCom) return; const tipo = i < iArr ? 'paro' : 'merma';
    const id = Object.keys(con).find(k => con[k].tipo === tipo && con[k].excel['REPORTE IMPRESIÓN'] === h); if(id) mapa.push([i, id, tipo]); });
  const n = v => (v === '' || v == null || isNaN(+v)) ? 0 : +v;
  const ts = rows.map(r => { const x = {cantidad: n(r[ix('Metros impresos')]), minutos: n(r[ix('Minutos del turno')]), paros: {}, merma: {},
    prueba: String(r[iCom] || '').trim().toUpperCase() === 'X', tipoEtiqueta: r[ix('Tipo de etiqueta')] || '', maq: r[ix('Máquina')], op: r[ix('Orden de producción')], turno: r[ix('Turno')]};
    mapa.forEach(([i, id, tipo]) => { const v = n(r[i]); if(v) (tipo === 'paro' ? x.paros : x.merma)[id] = tipo === 'paro' ? {min: v} : {cant: v}; }); return x; });
  const mOP = {}, mmOP = {}, prev = {};
  ts.forEach(x => { mOP[x.op] = (mOP[x.op] || 0) + x.cantidad; mmOP[x.op] = (mmOP[x.op] || 0) + Calculo.sumaMerma(x); });
  let iguales = 0, distintos = 0;
  ts.forEach((x, k) => { const m = SEMILLA.maquinas[x.maq]; if(!m) return; const area = /^RT/.test(x.maq) ? 'ROTO' : 'FLEXO', key = x.op + '|' + x.maq;
    const c = Calculo.tramo(x, {con, area, obj: Calculo.objetivosEn(m, '2026-06-01'), turno: x.turno, op: {cantidad: mOP[x.op], merma: mmOP[x.op], arrPrevio: prev[key] || 0}});
    prev[key] = (prev[key] || 0) + Calculo.mermaArranque(x, con, area);
    const e = rows[k][ix('Productividad')]; if(typeof e !== 'number' || c.prod == null) return;
    if(Math.abs(e - c.prod) < 1e-6) iguales++; else distintos++; });
  console.log(`Excel: productividad igual en ${iguales}, distinta en ${distintos}`);
  ok(distintos <= iguales * 0.002, 'productividad igual a la del Excel');
}
console.log(`cálculo: ${total - fallas} de ${total} bien`);
process.exit(fallas ? 1 : 0);
