// Pasar el reporte a otro turno (SPEC-004, v1.15.0). El supervisor que captura
// fuera de su horario abre el turno que la app propone por la hora; el reporte
// avisa de qué turno son las horas y lo pasa con todo, con las reglas reales.
//   NODE_PATH=$(npm root -g) node pruebas/cambiar-turno.test.js
const {abrir, espera, txt, arbol, chromium, baseConCatalogos} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const HOY = new Date(2026, 11, 14, 14, 58).getTime();       // lunes 14 dic 2026, 14:58: la app propone el turno 2
const LIM14 = new Date(2026, 11, 16).getTime(), LIM13 = new Date(2026, 11, 15).getTime();

async function llenarTramo(p, tid, d){
  const f = async (campo, v) => { const s = `[data-t="${tid}"][data-f="${campo}"]`; await p.fill(s, v); await p.press(s, 'Tab'); };
  for(const k of ['operadorNomina', 'inicio', 'fin', 'op', 'etiqueta', 'cantidad']) if(d[k] != null) await f(k, String(d[k]));
  for(const [tipo, id, v] of (d.conceptos || [])){
    if(!(await p.$(`#cc-${tid}-${tipo}-${id}`))){
      const boton = await p.$(`[data-c="add"][data-t="${tid}"][data-tipo="${tipo}"][data-id="${id}"]`);
      if(boton) await boton.click(); else await p.selectOption(`[data-c="addsel"][data-t="${tid}"][data-tipo="${tipo}"]`, id);
    }
    await p.fill(`#cc-${tid}-${tipo}-${id} [data-c="val"]`, String(v));
  }
  await espera(p, 150);
}
const tramos = p => p.$$eval('.tramo', x => x.map(e => e.id.replace('tr-', '')));
const repDe = (a, id) => ((a.prod.reportes || {})[id.slice(0, 7)] || {})[id];
const resDe = (a, id) => ((a.prod.resumen || {})[id.slice(0, 7)] || {})[id];
async function abrirTurno(p, maq, turno, fecha){
  await p.selectOption('#cap-area', 'FLEXO'); await p.selectOption('#cap-maq', maq);
  if(fecha) await p.fill('#cap-fecha', fecha);
  if(turno) await p.selectOption('#cap-turno', String(turno));
  await p.click('#cap-abrir'); await espera(p, 500);
}
const DEL_1 = {operadorNomina: '489', inicio: '06:00', fin: '14:00', op: '50000', etiqueta: '29745', cantidad: 12000, conceptos: [['paros', 'p_comedor', 30]]};
async function capturarYGuardar(p, maq, datos){
  await abrirTurno(p, maq, 2, '2026-12-14');
  const [t] = await tramos(p);
  await llenarTramo(p, t, datos || DEL_1);
  await p.click('#b-guardar'); await espera(p, 700);
}
const pasar = async p => { await p.click('#cap-otro-turno [data-c="pasarTurno"]'); await espera(p, 400); };
const toastTxt = p => p.$eval('#toast', e => e.textContent).catch(() => '');
async function cambiarTurno(p, fecha, turno){
  await p.click('.rep-cab [data-c="cambiarTurno"]'); await espera(p, 200);
  await p.fill('#ct-fecha', fecha); await p.selectOption('#ct-turno', turno + '/8');
  await p.click('#ct-ok'); await espera(p, 700);
}
function base(extra){
  const db = baseConCatalogos({});
  const r = (maq, turno, sup, estado) => ({area: 'FLEXO', maquina: maq, fecha: '2026-12-14', turno, estado, origen: 'app', supervisorNomina: sup,
    supervisorNombre: 'LOPEZ RUIZ SAMUEL', limite: LIM14, creado: 1, tramos: {a: {creado: 1, op: '51000', cantidad: 5000, inicio: '06:00', fin: '14:00'}}});
  db.prod.reportes = {'2026-12': {'2026-12-14_FL2_1': r('FL2', 1, '2432', 'cerrado')}};
  db.prod.resumen = {'2026-12': {'2026-12-14_FL2_1': {area: 'FLEXO', maquina: 'FL2', fecha: '2026-12-14', turno: 1, estado: 'cerrado', origen: 'app', supervisorNomina: '2432'}}};
  db.prod.noTrabajados = {'2026-12': {'2026-12-14_FL3_1': {causa: Object.keys(db.prod.catalogos.noTrabajado || {falta_personal: 1})[0], fecha: '2026-12-14', maquina: 'FL3', turno: 1, porNomina: '2432', limite: LIM14}}};
  if(extra) extra(db);
  return db;
}

(async () => {
  const b = await chromium.launch();
  {
    const p = await abrir(b, '1237', {fecha: HOY, db: base()});
    await p.click('#nav button:has-text("Captura")'); await espera(p, 400);
    ok(await p.inputValue('#cap-turno') === '2' && await p.inputValue('#cap-fecha') === '2026-12-14', 'a las 14:58 la app propone el turno 2');
    ok(/si capturas uno que ya pasó/.test(await txt(p, '#cap-elegir')), 'el selector dice que el turno se cambia si capturas uno que ya pasó');

    // ── El supervisor del turno 1 captura tarde en el turno 2 ──
    await capturarYGuardar(p, 'FL1');
    let a = await arbol(p);
    ok(!!repDe(a, '2026-12-14_FL1_2'), 'el borrador quedó en el turno 2');
    ok(await p.evaluate(() => /fuera del turno 2/.test(Object.values(validarReporte(REP.data, calcularReporte(REP.data, REP.id), true).errores).flat().join(' '))),
      'las horas siguen marcadas fuera del turno 2 (no se cierra así)');
    const aviso = await txt(p, '#cap-otro-turno');
    ok(/son del turno 1/.test(aviso) && /06:00 a 14:00/.test(aviso) && /no del turno 2/.test(aviso) && /Pasar al turno 1/.test(aviso), 'el reporte avisa de qué turno son las horas: ' + aviso.replace(/\s+/g, ' '));
    await pasar(p);
    ok(/queda libre/.test(await txt(p, '#modal-box')), 'pregunta antes de pasarlo');
    await p.click('#cf-si'); await espera(p, 900);
    a = await arbol(p);
    const r1 = repDe(a, '2026-12-14_FL1_1');
    ok(r1 && r1.turno === 1 && r1.estado === 'borrador' && r1.limite === LIM14 && Object.values(r1.tramos)[0].cantidad === 12000
      && Object.values(r1.tramos)[0].paros.p_comedor, 'pasó al turno 1 con todo lo capturado');
    ok(!repDe(a, '2026-12-14_FL1_2') && !resDe(a, '2026-12-14_FL1_2') && resDe(a, '2026-12-14_FL1_1').turno === 1, 'el turno 2 quedó libre, también su resumen');
    const ops = Object.keys(((a.prod.ops || {})['50000_FL1'] || {}).t || {});
    ok(ops.length === 1 && ops[0].startsWith('2026-12-14_FL1_1_'), 'el acumulado de la OP también se movió: ' + ops);
    ok(/turno 1/.test(await txt(p, '.rep-cab')) && !(await txt(p, '#cap-otro-turno')) && !/fuera del turno/.test(await txt(p, '#cap-reporte'))
      && await p.inputValue('#cap-turno') === '1', 'el reporte abierto ya es del turno 1, sin aviso ni error');
    ok(/Pasado al turno 1/.test(await toastTxt(p)), 'lo confirma');
    ok(JSON.stringify(await p.evaluate(() => window.__rechazos)) === '[]', 'las reglas dejan al supervisor moverlo');

    // ── «Cambiar turno» a mano ──
    await cambiarTurno(p, '2026-12-14', '3');
    ok(/todavía no empieza/.test(await toastTxt(p)) && /turno 1/.test(await txt(p, '.rep-cab')), 'a un turno que todavía no empieza no se mueve');
    await cambiarTurno(p, '2026-12-11', '1');
    ok(/Ya pasó el plazo/.test(await toastTxt(p)) && /turno 1/.test(await txt(p, '.rep-cab')), 'fuera de plazo no se mueve');
    await cambiarTurno(p, '2026-12-13', '3');
    a = await arbol(p);
    ok(!!repDe(a, '2026-12-13_FL1_3') && !repDe(a, '2026-12-14_FL1_1') && repDe(a, '2026-12-13_FL1_3').limite === LIM13,
      'elegido a mano no vuelve a preguntar: pasó al turno 3 del domingo, con su plazo');
    const av2 = await txt(p, '#cap-otro-turno');
    ok(/son del turno 1/.test(av2) && /no del turno 3/.test(av2), 'y avisa otra vez que las horas son del turno 1: ' + av2.replace(/\s+/g, ' '));
    await pasar(p); await p.click('#cf-si'); await espera(p, 900);
    a = await arbol(p);
    ok(!!repDe(a, '2026-12-13_FL1_1') && !repDe(a, '2026-12-13_FL1_3'), 'regresa al turno 1 del mismo día del reporte');
    await cambiarTurno(p, '2026-12-14', '1');
    ok(!!repDe(await arbol(p), '2026-12-14_FL1_1'), 'y de vuelta al lunes');

    // ── El turno de destino ya tiene reporte ──
    await capturarYGuardar(p, 'FL2');
    await pasar(p);
    ok(/ya lo capturó LOPEZ RUIZ SAMUEL y está cerrado/.test(await txt(p, '#modal-box')), 'si el destino ya tiene reporte, dice quién lo capturó');
    await p.click('#cf-si'); await espera(p, 300);
    a = await arbol(p);
    ok(!!repDe(a, '2026-12-14_FL2_2') && repDe(a, '2026-12-14_FL2_1').supervisorNomina === '2432', 'y no mueve ni pisa nada');

    // ── El destino estaba marcado como no trabajado ──
    await capturarYGuardar(p, 'FL3');
    await pasar(p);
    ok(/no trabajado/.test(await txt(p, '#modal-box')) && /se quita la marca/.test(await txt(p, '#modal-box')), 'avisa que el destino estaba como no trabajado');
    await p.click('#cf-si'); await espera(p, 900);
    a = await arbol(p);
    ok(!!repDe(a, '2026-12-14_FL3_1') && !repDe(a, '2026-12-14_FL3_2') && !((a.prod.noTrabajados || {})['2026-12'] || {})['2026-12-14_FL3_1'], 'lo pasa y quita la marca');

    // ── Si no se puede enviar, se queda como estaba ──
    await capturarYGuardar(p, 'FL4');
    await p.evaluate(() => { const o = db.ref.bind(db); window.__falla = true;
      db.ref = x => { const r = o(x); if(x === 'prod/' && window.__falla){ window.__falla = false; r.update = () => Promise.reject(Object.assign(new Error('Permission denied'), {code: 'PERMISSION_DENIED'})); } return r; }; });
    await pasar(p); await p.click('#cf-si'); await espera(p, 900);
    a = await arbol(p);
    ok(/se quedó como estaba/.test(await toastTxt(p)) && /turno 2/.test(await txt(p, '.rep-cab')) && await p.inputValue('#cap-turno') === '2'
      && !!repDe(a, '2026-12-14_FL4_2') && !repDe(a, '2026-12-14_FL4_1'), 'si falla el envío, el reporte se queda en el turno 2: ' + await toastTxt(p));
    await pasar(p); await p.click('#cf-si'); await espera(p, 900);
    a = await arbol(p);
    ok(!!repDe(a, '2026-12-14_FL4_1') && !repDe(a, '2026-12-14_FL4_2'), 'y al reintentar sí pasa');
    const errores = p.errores.filter(e => !/Permission denied/.test(String(e)));   // el de la falla simulada
    ok(JSON.stringify(await p.evaluate(() => window.__rechazos)) === '[]' && errores.length === 0, 'sin errores ni escrituras rechazadas ' + errores);
    await p.close();
  }
  // ── Un borrador que no se había enviado: solo cambia en el equipo ──
  {
    const p = await abrir(b, '1237', {fecha: HOY, db: base()});
    await p.click('#nav button:has-text("Captura")'); await espera(p, 400);
    await abrirTurno(p, 'FL1');
    await cambiarTurno(p, '2026-12-14', '1');
    let a = await arbol(p);
    ok(/turno 1/.test(await txt(p, '.rep-cab')) && !repDe(a, '2026-12-14_FL1_2'), 'sin enviar: cambia en el equipo');
    await espera(p, 4600);
    a = await arbol(p);
    ok(!!repDe(a, '2026-12-14_FL1_1') && !repDe(a, '2026-12-14_FL1_2'), 'y se guarda solo en el turno 1');
    ok(p.errores.length === 0, 'sin errores ' + p.errores);
    await p.close();
  }
  // ── Qué turno propone, a las 7 de la mañana ──
  {
    const p = await abrir(b, '1237', {fecha: new Date(2026, 11, 14, 7, 0).getTime(), db: base()});
    const q = (area, turno, jornada, horas) => p.evaluate(([area, turno, jornada, horas]) => {
      const tramos = {}; horas.forEach(([i, f], n) => { tramos['t' + n] = {inicio: i, fin: f}; });
      const o = turnoQueCabe({area, turno, jornada, fecha: '2026-12-14', tramos});
      return o ? `${o.fecha} ${o.turno}/${o.jornada}` : null; }, [area, turno, jornada, horas]);
    ok(await q('FLEXO', 1, null, [['22:00', '05:00']]) === '2026-12-13 3/8', 'turno 3 capturado a las 7: el que empezó el domingo');
    ok(await q('FLEXO', 1, null, [['14:00', '21:30']]) === '2026-12-13 2/8', 'turno 2 a las 7: el de ayer (el de hoy no empieza)');
    ok(await q('FLEXO', 1, null, [['06:00', '14:00']]) === null, 'si caben en su turno, nada');
    ok(await q('FLEXO', 1, null, [['06:00', '14:00'], ['14:00', '16:00']]) === null, 'si no caben todas en un mismo turno, nada');
    ok(await q('FLEXO', 1, null, []) === null, 'sin horas, nada');
    ok(await q('PEGADO', 2, 12, [['06:00', '14:00']]) === '2026-12-14 1/12', 'acondicionado de 12 h: el turno 1 de 12 h');
    ok(await q('PEGADO', 1, 8, [['06:00', '18:00']]) === '2026-12-14 1/12', 'acondicionado: si solo cambia la jornada, la otra jornada');
    await p.close();
  }
  await b.close();
  console.log(`\ncambiar turno: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
