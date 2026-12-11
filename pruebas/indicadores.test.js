// Reglas de los indicadores (SPEC-008, 10 de diciembre de 2026): se activan solas
// en una base de antes, se editan en Catálogos → Indicadores y en Conceptos, y el
// recálculo pone parejo lo ya guardado sin tocar lo capturado.
//   NODE_PATH=$(npm root -g) node pruebas/indicadores.test.js
const {abrir, espera, txt, arbol, chromium, baseConCatalogos} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const cerca = (a, b, e) => a != null && b != null && Math.abs(a - b) < (e || 1e-6);
const HOY = new Date(2026, 11, 8, 15, 0).getTime();
const NO_RESTA = ['p_comedor', 'p_junta', 'p_falta_programa', 'p_falta_operador', 'p_falla_energia', 'p_liberacion_cliente'];

// Una base como la de producción antes del cambio: sin reglas ni marcas
function baseVieja(){
  const b = baseConCatalogos();
  delete b.prod.catalogos.reglas;
  Object.values(b.prod.catalogos.conceptos).forEach(c => { delete c.noRestaDisp; });
  return b;
}
const copia = x => JSON.parse(JSON.stringify(x));
// Como la base: sin nulos y con las llaves en orden
const ordenado = x => JSON.stringify(x, (k, v) => v === null ? undefined : v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((a, k2) => (a[k2] = v[k2], a), {}) : v);
// Lo capturado de un reporte: todo menos lo calculado
function capturado(d){
  const c = copia(d); delete c.ind; delete c.recalculado;
  Object.values(c.tramos || {}).forEach(t => { delete t.ind; });
  return c;
}

(async () => {
  const b = await chromium.launch();
  // ── 1. Turnos guardados con las fórmulas del Excel (antes del cambio) ──
  let t0;
  {
    const p = await abrir(b, '1237', {fecha: HOY, db: baseVieja()});
    ok(await p.evaluate(() => Calculo.reglas() === null), 'base de antes: sin reglas, como el Excel');
    await p.evaluate(async () => {
      const guardarComo = async (d) => {
        const id = idReporte(d.fecha, d.maquina, d.turno), mes = mesDe(d.fecha);
        const calc = calcularReporte(d, id);
        d.ind = JSON.parse(JSON.stringify(Object.assign({}, calc.turno, {porTramo: undefined})));
        Object.entries(d.tramos).forEach(([tid, t]) => { const c = calc.porTramo[tid];
          t.ind = JSON.parse(JSON.stringify({vel: c.vel, disp: c.disp, prod: c.prod, mermaPct: c.mermaPct, cumplimiento: c.cumplimiento, cambio: c.cambio, arrDesc: c.arrDesc,
            objVel: c.objVel, objDisp: c.objDisp, objProd: c.objProd, objMerma: c.objMerma})); });
        await R('').update(armarEscritura(id, mes, d, null, calc));
      };
      const base = (fecha, maq, tramos) => ({area: 'FLEXO', maquina: maq, fecha, turno: 1, estado: 'cerrado', origen: 'app', supervisorNomina: '1237', supervisorNombre: 'X',
        creado: 1, limite: limiteDe(fecha), tramos});
      await guardarComo(base('2026-12-07', 'FL1', {a: {creado: 1, operadorNomina: '489', inicio: '06:00', fin: '10:00', op: '52001', etiqueta: '30120', tipoEtiqueta: 'M', cantidad: 15000,
        paros: {p_cambio_trabajo: {min: 40}, p_entonacion: {min: 30}, p_comedor: {min: 20}}, merma: {m_arranque: {cant: 200}, m_tonalidad: {cant: 50}}}}));
      await guardarComo(base('2026-12-08', 'FL2', {a: {creado: 1, operadorNomina: '489', inicio: '06:00', fin: '14:00', op: '52010', etiqueta: '29745', tipoEtiqueta: 'E', cantidad: 20000,
        paros: {p_falla_mecanica: {min: 60}, p_junta: {min: 30}}, merma: {m_registro: {cant: 100}}}}));
    });
    t0 = await arbol(p);
    // Un importado del Excel (con sus minutos) y un anulado de la versión vieja
    const imp = copia(t0.prod.reportes['2026-12']['2026-12-08_FL2_1']);
    Object.assign(imp, {maquina: 'FL3', origen: 'excel', archivo: 'Base 2026.xlsx', supervisorNomina: null}); imp.tramos.a.minutos = 200;
    t0.prod.reportes['2026-12']['2026-12-08_FL3_1'] = imp;
    const anu = copia(t0.prod.reportes['2026-12']['2026-12-07_FL1_1']);
    Object.assign(anu, {maquina: 'FL4', anulado: {en: 1, porNomina: '2058', motivo: 'máquina equivocada'}});
    t0.prod.reportes['2026-12']['2026-12-07_FL4_1'] = anu;
    const r0 = t0.prod.resumen['2026-12']['2026-12-07_FL1_1'];
    ok(cerca(r0.ind.disp, 150 / 240) && !r0.noImp, 'guardado como el Excel: todos los paros restan (62.5%)');
    ok(!t0.prod.catalogos.reglas, 'el supervisor no activa las reglas');
    ok(p.errores.length === 0, 'sin errores ' + p.errores);
    await p.close();
  }

  // ── 2. El administrador entra: se activan las reglas ──
  const p = await abrir(b, '2058', {fecha: HOY, db: t0});
  p.setDefaultTimeout(60000);
  let t1 = await arbol(p);
  const rg = t1.prod.catalogos.reglas || {};
  ok(rg.noImputables && rg.cambioHastaObjetivo && rg.cumplimientoContraObjetivo && rg.automatico && rg.porNomina === '2058', 'al entrar el administrador se activan las tres reglas');
  const cs = t1.prod.catalogos.conceptos;
  ok(NO_RESTA.every(id => cs[id].noRestaDisp && Object.keys(cs[id].noRestaDisp).sort().join() === Object.keys(cs[id].areas).sort().join()), 'y se marcan los seis paros en todas sus áreas');
  ok(!cs.p_falla_mecanica.noRestaDisp && !cs.p_cambio_trabajo.noRestaDisp, 'los demás no');
  ok(ordenado(t1.prod.reportes) === ordenado(t0.prod.reportes) && ordenado(t1.prod.resumen) === ordenado(t0.prod.resumen), 'activarlas no cambia lo guardado');
  ok(await p.evaluate(() => !!Calculo.reglas() && Calculo.reglas().noImputables), 'la app ya calcula con ellas');

  // ── 3. Catálogos → Indicadores ──
  await p.click('#nav button:has-text("Catálogos")'); await espera(p, 200);
  await p.click('#cat-subnav button:has-text("Indicadores")'); await espera(p, 300);
  ok((await p.$$eval('.rg', x => x.filter(e => e.checked).length)) === 3, 'las tres reglas aparecen marcadas');
  const lista = await txt(p, '#cat-cuerpo');
  ok(/Flexografía:[^\n]*Comedor/.test(lista) && /Liberación del cliente/.test(lista), 'lista los paros que no restan disponibilidad');

  // ── 4. Recalcular ──
  await p.selectOption('#rc-desde', '2026-12'); await p.selectOption('#rc-hasta', '2026-12');
  await p.click('#rc-ok'); await espera(p, 150); await p.click('#cf-si');
  await p.waitForFunction(() => /Listo\.|Se detuvo/.test(document.getElementById('rc-estado').textContent));
  ok(/Se recalcularon 3 turnos/.test(await txt(p, '#rc-estado')), 'recalcula los tres turnos que no están anulados: ' + await txt(p, '#rc-estado'));
  const t2 = await arbol(p);
  const R2 = t2.prod.resumen['2026-12'], P2 = t2.prod.reportes['2026-12'];
  ok(cerca(R2['2026-12-07_FL1_1'].ind.disp, 1) && R2['2026-12-07_FL1_1'].noImp === 90, 'FL1: el cambio (70 de 90) y el comedor (20) no restan: disponibilidad 100%');
  const o1 = P2['2026-12-07_FL1_1'].ind;
  ok(cerca(o1.objProd, o1.objVel * 150 * o1.objDisp) && cerca(R2['2026-12-07_FL1_1'].objProd, o1.objProd), 'y la producción esperada es sobre 150 min');
  ok(cerca(R2['2026-12-08_FL2_1'].ind.disp, (480 - 90) / (480 - 30)) && R2['2026-12-08_FL2_1'].noImp === 30, 'FL2: la junta no resta; la falla mecánica sí');
  ok(R2['2026-12-08_FL3_1'].M === 200 && cerca(R2['2026-12-08_FL3_1'].ind.disp, (200 - 90) / (200 - 30)), 'el importado usa los minutos del Excel');
  ok(R2['2026-12-07_FL1_1'].operadores && R2['2026-12-07_FL1_1'].operadores['489'].L === 15000, 'recalcular también deja el desglose por operador (para el tablero)');
  ok(['2026-12-07_FL1_1', '2026-12-08_FL2_1', '2026-12-08_FL3_1'].every(id => ordenado(capturado(P2[id])) === ordenado(capturado(t1.prod.reportes['2026-12'][id]))), 'lo capturado no cambia ni un dato');
  ok(['2026-12-07_FL1_1', '2026-12-08_FL2_1'].every(id => P2[id].tramos.a.ind.mermaPct === t1.prod.reportes['2026-12'][id].tramos.a.ind.mermaPct
    && P2[id].tramos.a.ind.arrDesc === t1.prod.reportes['2026-12'][id].tramos.a.ind.arrDesc), 'la merma de cada OP se conserva');
  ok(cerca(R2['2026-12-07_FL1_1'].ind.mermaPct, t1.prod.resumen['2026-12']['2026-12-07_FL1_1'].ind.mermaPct), 'y la del turno');
  ok(ordenado(P2['2026-12-07_FL4_1']) === ordenado(t1.prod.reportes['2026-12']['2026-12-07_FL4_1']), 'el anulado no se toca');
  ok(ordenado(t2.prod.ops) === ordenado(t1.prod.ops), 'los acumulados de OP no cambian');
  ok(P2['2026-12-07_FL1_1'].recalculado && P2['2026-12-07_FL1_1'].recalculado.porNomina === '2058' && P2['2026-12-07_FL1_1'].recalculado.reglas.cambioHastaObjetivo === true, 'cada reporte dice cuándo y con qué reglas se recalculó');
  const c1 = P2['2026-12-07_FL1_1'].ind;
  ok(cerca(c1.cumplimiento, (Math.min(1, c1.disp / c1.objDisp) + Math.min(1, c1.prod / .95) + (c1.mermaPct <= c1.objMerma ? 1 : c1.objMerma / c1.mermaPct) + c1.vel / c1.objVel) / 4),
    'cumplimiento con la productividad contra 95%');

  // ── 5. Apagar una regla y recalcular ──
  await p.uncheck('.rg[value="cambioHastaObjetivo"]'); await p.click('#rg-ok'); await espera(p, 500);
  ok((await arbol(p)).prod.catalogos.reglas.cambioHastaObjetivo === false, 'se guarda la regla apagada');
  await p.click('#rc-ok'); await espera(p, 150); await p.click('#cf-si');
  await p.waitForFunction(() => /Listo\.|Se detuvo/.test(document.getElementById('rc-estado').textContent));
  const t3 = await arbol(p);
  ok(cerca(t3.prod.resumen['2026-12']['2026-12-07_FL1_1'].ind.disp, 150 / 220), 'sin la regla del cambio, solo el comedor no resta');
  await p.check('.rg[value="cambioHastaObjetivo"]'); await p.click('#rg-ok'); await espera(p, 500);

  // ── 6. Marca en el concepto ──
  await p.click('#cat-subnav button:has-text("Conceptos")'); await espera(p, 300);
  ok(/Flexografía/.test(await p.$eval('#cat-cuerpo tr:has-text("Comedor")', e => e.textContent)), 'la tabla de conceptos dice dónde no resta');
  await p.click('#cat-cuerpo tr:has-text("Comedor")'); await espera(p, 300);
  await p.uncheck('.ec-nrd[value="FLEXO"]'); await p.click('#ec-ok'); await espera(p, 500);
  let nrd = (await arbol(p)).prod.catalogos.conceptos.p_comedor.noRestaDisp || {};
  ok(!nrd.FLEXO && nrd.ROTO, 'se quita en un área y sigue en las demás');
  ok(await p.evaluate(() => { const r = Calculo.tramo({cantidad: 1000, minutos: 60, paros: {p_comedor: {min: 20}}, merma: {}}, {con: CAT.conceptos, area: 'FLEXO', obj: null, turno: 1}); return r.X === 0; }),
    'y el cálculo lo toma en seguida');
  await p.click('#cat-cuerpo tr:has-text("Comedor")'); await espera(p, 300);
  await p.check('.ec-nrd[value="FLEXO"]'); await p.click('#ec-ok'); await espera(p, 500);
  nrd = (await arbol(p)).prod.catalogos.conceptos.p_comedor.noRestaDisp || {};
  ok(nrd.FLEXO, 'y se vuelve a poner');

  // ── 7. En la captura se ve cuánto no se le cuenta ──
  await abrirTurno(p, '2026-12-07', 'FL1');
  ok(/no se le cuentan a la máquina: 90 min/.test(await p.evaluate(() => document.body.textContent)), 'la captura dice cuántos minutos no se le cuentan a la máquina');
  ok(p.errores.length === 0, 'sin errores de JavaScript ' + p.errores);
  await b.close();
  console.log(`\nindicadores: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);

  async function abrirTurno(pg, fecha, maq){
    await pg.click('#nav button:has-text("Captura")'); await espera(pg, 200);
    await pg.evaluate(([f, m]) => abrirReporte(f, m, 1), [fecha, maq]); await espera(pg, 600);
  }
})().catch(e => { console.error(e); process.exit(1); });
