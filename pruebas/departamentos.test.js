// Lo que ve cada supervisor según su departamento (SPEC-002, v1.13.0):
// ACONDICIONADO ve refilado, pegado, revisado, corte y DEP2; OPERACIONES ve
// digital, flexo, roto, laminado y DEP1; sin departamento, todo. Administrador
// y Consulta ven todo. Catálogos cambia el departamento de un área o máquina.
//   NODE_PATH=$(npm root -g) node pruebas/departamentos.test.js
const {abrir, espera, txt, arbol, chromium, baseConCatalogos, MANTO} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const HOY = new Date(2026, 11, 10, 10).getTime();   // jueves 10 de diciembre de 2026, 10:00
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Mantenimiento con DEP2 y máquinas de acondicionado
const mq = (clave, familia) => ({id: 'mq' + clave, clave, nombre: clave, familia, descripcion: clave, naves: ['A1'], activo: true});
const manto = JSON.parse(JSON.stringify(MANTO));
manto.manto_db.maquinas.push(mq('DEP2', 'Depuración'), mq('PEG1', 'Pegado'), mq('COR1', 'Corte'));

const AREA = {FL1: 'FLEXO', RT7: 'ROTO', LAM1: 'LAMINADO', DEP1: 'DEPURADO', DEP2: 'DEPURADO', PEG1: 'PEGADO', REF1: 'REFILADO', OME1: 'DIGITAL'};
const rs = (maquina, sup) => ({area: AREA[maquina], maquina, fecha: '2026-12-09', turno: 1, estado: 'cerrado', origen: 'app', tramos: 1,
  L: 10000, M: 480, P: 60, merma: 100, arrDesc: 0, objProd: 10000, paros: {}, mermas: {}, supervisorNomina: sup, supervisorNombre: 'SUP ' + sup,
  fuera: [], causa: null, ind: {vel: 24, disp: .9, prod: 1, mermaPct: .01, objVel: 20, objDisp: .5, objMerma: .05}, operadores: {}});
const tramo = cant => ({creado: 1, operadorNomina: '489', inicio: '06:00', fin: '14:00', op: '53000', etiqueta: '29745', cantidad: cant, recibidos: cant + 100, paros: {}, merma: {}});
const rep = maquina => ({area: AREA[maquina], maquina, fecha: '2026-12-09', turno: 1, estado: 'cerrado', origen: 'app', supervisorNomina: '1237',
  supervisorNombre: 'CABRERA MARTINEZ RICARDO', tramos: {t1: tramo(10000)}});
function base(cambios){
  const resumen = {}, reportes = {};
  ['FL1', 'RT7', 'LAM1', 'DEP1', 'DEP2', 'PEG1', 'REF1', 'OME1'].forEach(k => { resumen['2026-12-09_' + k + '_1'] = rs(k, '1237'); });
  ['FL1', 'DEP1', 'DEP2'].forEach(k => { reportes['2026-12-09_' + k + '_1'] = rep(k); });
  const acciones = {
    a1: {que: 'Revisar rodillo FL1', causa: 'mantenimiento', maquina: 'FL1', area: 'FLEXO', estado: 'abierta', creadaEn: 4, creadaPorNomina: '1237', creadaPorNombre: 'X'},
    a2: {que: 'Ajustar pegado PEG1', causa: 'mantenimiento', maquina: 'PEG1', area: 'PEGADO', estado: 'abierta', creadaEn: 3, creadaPorNomina: '1237', creadaPorNombre: 'X'},
    a3: {que: 'Capacitar a todo el turno', causa: 'mantenimiento', estado: 'abierta', creadaEn: 2, creadaPorNomina: '1237', creadaPorNombre: 'X'},
    a4: {que: 'La propuse yo en FL2', causa: 'mantenimiento', maquina: 'FL2', area: 'FLEXO', estado: 'abierta', creadaEn: 1, creadaPorNomina: '3101', creadaPorNombre: 'Y'}
  };
  const db = baseConCatalogos({resumen: {'2026-12': resumen}, reportes: {'2026-12': reportes}, acciones});
  const cat = db.prod.catalogos;
  ['REFILADO', 'PEGADO', 'CORTE', 'DIGITAL'].forEach(a => { cat.areas[a].activa = true; });
  if(cambios) cambios(cat);
  return db;
}
const opciones = (p, sel) => p.$$eval(sel + ' option', os => os.map(o => o.textContent.trim()));
const valores = (p, sel) => p.$$eval(sel + ' option', os => os.map(o => o.value).filter(Boolean));
const ir = async (p, pag) => { await p.click(`#nav button:has-text("${pag}")`); await espera(p, 600); };
async function capturaAreas(p){
  await ir(p, 'Captura');
  // SPEC-021 (v1.17.0): las máquinas del turno y, en «Otra máquina», las demás de su departamento
  const tarjetas = await p.$$eval('#cap-turnos .mt-maq[data-k]', x => x.map(e => [e.dataset.area, e.dataset.areaNombre, e.dataset.k]));
  const mt = [...new Set(tarjetas.map(x => x[2]))];
  await p.click('#mt-otra'); await espera(p, 200);
  const otras = await p.$$eval('.mo-area', x => [].concat(...x.map(a => [...a.querySelectorAll('[data-k]')].map(b => [a.dataset.area, a.querySelector('b').textContent, b.dataset.k]))));
  await p.evaluate(() => cerrarModal());
  const todas = tarjetas.concat(otras), maqs = {}, nombres = {};
  todas.forEach(([a, n, k]) => { (maqs[a] = maqs[a] || []).includes(k) || maqs[a].push(k); nombres[a] = n; });
  Object.values(maqs).forEach(l => l.sort());
  // En el orden de las áreas del catálogo
  const orden = await p.evaluate(() => Object.keys(CAT.areas).sort((a, b) => (CAT.areas[a].orden || 0) - (CAT.areas[b].orden || 0)));
  const areas = orden.filter(a => maqs[a]).map(a => nombres[a]);
  return {areas, maqs, mt, mtSuyas: true};
}
async function reportesMaq(p){
  await ir(p, 'Reportes'); await p.waitForSelector('#rp-lista table');
  return p.$$eval('#rp-lista tr.clic', trs => trs.map(tr => /_([A-Z0-9]+)_\d'/.exec(tr.getAttribute('onclick'))[1]).sort());
}
async function exportarMaq(p){
  return p.evaluate(async () => {
    await cargarXLSX(); let libro = null; const w = XLSX.writeFile; XLSX.writeFile = l => { libro = l; };
    try{ await exportar('2026-12', '2026-12', false, () => {}); } finally { XLSX.writeFile = w; }
    const s = new Set();
    libro.SheetNames.filter(n => /^REPORTE/.test(n)).forEach(n => XLSX.utils.sheet_to_json(libro.Sheets[n], {header: 1}).flat()
      .forEach(v => { if(/^(FL|RT|LAM|DEP|PEG|REF|OME)\d?$/.test(String(v))) s.add(String(v)); }));
    return [...s].sort();
  });
}
const rechazos = p => p.evaluate(() => {
  TB.cal['2026-12'] = [['FL1', 'FLEXO'], ['PEG1', 'PEGADO'], ['DEP2', 'DEPURADO'], [null, null]].map(([maquina], i) => ({id: 'r' + i, fecha: '2026-12-09', maquina,
    maquinaTexto: maquina || 'SER1', metros: 10, condicionados: 0, defectos: [], operador: null, supervisor: null}));
  return rechazosTablero('2026-12-01', '2026-12-31', {}, true, true).map(r => r.maquina || '(otra)').sort();
});

(async () => {
  const b = await chromium.launch();
  // ── Supervisor de ACONDICIONADO ──
  {
    const p = await abrir(b, '3101', {fecha: HOY, db: base(), manto});
    ok(/ACONDICIONADO/.test(await txt(p, '#panel-puesto')), 'el panel muestra su departamento: ' + await txt(p, '#panel-puesto'));
    const c = await capturaAreas(p);
    ok(igual(c.areas, ['Depurado', 'Refilado', 'Pegado', 'Corte']), 'Captura: solo áreas de acondicionado y Depurado: ' + c.areas.join(', '));
    ok(igual(c.maqs.DEPURADO, ['DEP2']), 'en Depurado, solo DEP2: ' + c.maqs.DEPURADO);
    ok(igual(c.maqs.PEGADO, ['PEG1']) && igual(c.maqs.CORTE, ['COR1']) && igual(c.maqs.REFILADO, ['REF1']), 'sus máquinas de acondicionado');
    ok(c.mtSuyas && !c.mt.some(k => /^(FL|RT|LAM|DEP1|OME)/.test(k)), 'Mis turnos: solo sus máquinas: ' + c.mt.join(', '));
    await ir(p, 'Pendientes');
    const pend = await txt(p, '#pg-pendientes');
    ok(/DEP2/.test(pend) && /PEG1/.test(pend) && !/FL1|RT7|LAM1|DEP1|OME1/.test(pend), 'Pendientes: solo sus máquinas');
    ok(igual(await reportesMaq(p), ['DEP2', 'PEG1', 'REF1']), 'Reportes: solo sus turnos');
    ok(igual(await opciones(p, '#rp-area'), ['Todas', 'Depurado', 'Refilado', 'Pegado', 'Revisado', 'Corte']), 'Reportes: el filtro de área trae solo las suyas');
    ok(igual(await valores(p, '#rp-maq'), ['REF1', 'REV5', 'DEP2', 'PEG1', 'COR1']), 'y el de máquina (también las inactivas, por lo histórico): ' + (await valores(p, '#rp-maq')).join(', '));
    ok(igual(await exportarMaq(p), ['DEP2']), 'Exportar a Excel: solo lo suyo');
    await ir(p, 'Tablero'); await p.waitForFunction(() => /Actualizado/.test(document.getElementById('tb-estado').textContent), null, {timeout: 15000});
    ok(igual(await opciones(p, '#tb-area'), ['Todas', 'Depurado', 'Refilado', 'Pegado', 'Corte']), 'Tablero: sus áreas');
    ok(igual(await valores(p, '#tb-maq'), ['DEP2', 'REF1', 'PEG1', 'COR1']), 'Tablero: sus máquinas');
    ok(igual(await p.evaluate(() => Object.values(TB.cache['2026-12'].resumen).map(r => r.maquina).sort()), ['DEP2', 'PEG1', 'REF1']), 'Tablero: los indicadores salen solo de sus turnos');
    ok(igual(await rechazos(p), ['DEP2', 'PEG1']), 'rechazos de Calidad: solo de sus máquinas, sin las que Producción no captura');
    await ir(p, 'Acciones');
    const acc = await txt(p, '#ac-lista');
    ok(/PEG1/.test(acc) && /todo el turno/.test(acc) && /La propuse yo/.test(acc) && !/rodillo FL1/.test(acc), 'Acciones: las de sus máquinas, las sin máquina y las que propuso');
    await p.click('#pg-acciones button:has-text("Nueva")').catch(() => p.evaluate(() => nuevaAccion())); await espera(p, 300);
    { const v = await valores(p, '#na-maq'); ok(igual(v, ['COR1', 'DEP2', 'PEG1', 'REF1', 'REV5']), 'nueva acción: solo sus máquinas: ' + v); }
    ok(JSON.stringify(await p.evaluate(() => window.__rechazos)) === '[]' && p.errores.length === 0, 'sin errores ' + p.errores);
    await p.close();
  }
  // ── Supervisor de OPERACIONES (el Directorio lo trae en minúsculas y con espacio) ──
  {
    const p = await abrir(b, '3102', {fecha: HOY, db: base(), manto});
    const c = await capturaAreas(p);
    ok(igual(c.areas, ['Flexografía', 'Rotograbado', 'Laminado', 'Depurado', 'Digital']), 'Captura: impresión, laminado, depurado y digital: ' + c.areas.join(', '));
    ok(igual(c.maqs.DEPURADO, ['DEP1']), 'en Depurado, solo DEP1');
    ok(igual(c.maqs.DIGITAL, ['OME1']) && c.maqs.FLEXO.length === 4, 'Digital y las cuatro flexos');
    ok(c.mt.length > 0 && c.mtSuyas && c.mt.includes('FL1') && !c.mt.some(k => /^(PEG|REF|COR|REV|DEP2)/.test(k)), 'Mis turnos: impresión, sin acondicionado ni DEP2: ' + c.mt.join(', '));
    ok(igual(await reportesMaq(p), ['DEP1', 'FL1', 'LAM1', 'OME1', 'RT7']), 'Reportes: sin acondicionado ni DEP2');
    { const v = await exportarMaq(p); ok(igual(v, ['DEP', 'FL1']), 'Exportar a Excel: sin DEP2 (DEP1 sale como «DEP», como el Excel): ' + v); }
    await ir(p, 'Tablero'); await p.waitForFunction(() => /Actualizado/.test(document.getElementById('tb-estado').textContent), null, {timeout: 15000});
    ok(igual(await opciones(p, '#tb-area'), ['Todas', 'Flexografía', 'Rotograbado', 'Laminado', 'Depurado', 'Digital']), 'Tablero: sus áreas');
    ok(igual(await rechazos(p), ['FL1']), 'rechazos de Calidad: solo FL1');
    ok(p.errores.length === 0, 'sin errores ' + p.errores);
    await p.close();
  }
  // ── Sin departamento, Consulta con departamento y administrador: todo ──
  for(const [n, quien] of [['1237', 'supervisor sin departamento'], ['3103', 'Consulta (aunque sea de Acondicionado)'], ['2058', 'administrador']]){
    const p = await abrir(b, n, {fecha: HOY, db: base(), manto});
    ok(igual(await reportesMaq(p), ['DEP1', 'DEP2', 'FL1', 'LAM1', 'OME1', 'PEG1', 'REF1', 'RT7']), quien + ': ve todo');
    if(n === '1237'){ const c = await capturaAreas(p); ok(c.areas.length === 8 && igual(c.maqs.DEPURADO, ['DEP1', 'DEP2']), quien + ': captura todo'); }
    ok(p.errores.length === 0, 'sin errores ' + p.errores);
    await p.close();
  }
  // ── Catálogos: el administrador cambia el departamento ──
  {
    const p = await abrir(b, '2058', {fecha: HOY, db: base(), manto});
    await ir(p, 'Catálogos');
    await p.click('#cat-tabs button:has-text("Áreas"), button:has-text("Áreas")'); await espera(p, 300);
    const filaDep = await p.$eval('#cat-cuerpo tr.clic:has-text("Depurado")', tr => tr.innerText.replace(/\s+/g, ' '));
    ok(/Operaciones/.test(filaDep) && /DEP2: Acondicionado/.test(filaDep), 'Áreas: Depurado es de Operaciones y dice que DEP2 es de Acondicionado');
    await p.click('#cat-cuerpo tr.clic:has-text("Laminado")'); await espera(p, 200);
    ok(igual(await opciones(p, '#ea-dep'), ['Operaciones (de inicio)', 'Acondicionado']), 'editor de área: departamento con el de inicio marcado');
    await p.selectOption('#ea-dep', 'ACONDICIONADO'); await p.click('#ea-ok'); await espera(p, 400);
    let a = await arbol(p);
    ok(a.prod.catalogos.areas.LAMINADO.departamento === 'ACONDICIONADO', 'se guarda el departamento del área');
    await p.click('#cat-cuerpo tr.clic:has-text("Laminado")'); await espera(p, 200);
    await p.selectOption('#ea-dep', 'OPERACIONES'); await p.click('#ea-ok'); await espera(p, 400);
    a = await arbol(p);
    ok(a.prod.catalogos.areas.LAMINADO.departamento === undefined, 'regresarlo al de inicio no deja nada guardado');
    await p.click('button:has-text("Máquinas")'); await espera(p, 300);
    ok(/Acondicionado/.test(await p.$eval('#cat-cuerpo tr.clic:has-text("DEP2")', tr => tr.innerText)), 'Máquinas: columna «La ve»');
    await p.click('#cat-cuerpo tr.clic:has-text("DEP2")'); await espera(p, 200);
    ok(igual(await opciones(p, '#em-dep'), ['Operaciones', 'Acondicionado (de inicio)']), 'editor de máquina: DEP2 es de Acondicionado de inicio');
    await p.selectOption('#em-dep', 'OPERACIONES'); await p.click('#em-ok'); await espera(p, 400);
    a = await arbol(p);
    ok(a.prod.catalogos.maquinas.DEP2.departamento === 'OPERACIONES', 'se guarda el departamento de la máquina');
    await p.click('#cat-cuerpo tr.clic:has-text("FL4")'); await espera(p, 200);
    await p.selectOption('#em-dep', 'ACONDICIONADO'); await p.click('#em-ok'); await espera(p, 400);
    a = await arbol(p);
    ok(a.prod.catalogos.maquinas.FL4.departamento === 'ACONDICIONADO' && !a.prod.catalogos.maquinas.FL4.objetivos['2026-12-10'], 'FL4 a Acondicionado, sin tocar sus objetivos');
    await p.click('#cat-cuerpo tr.clic:has-text("DEP2")'); await espera(p, 200);
    await p.selectOption('#em-dep', 'ACONDICIONADO'); await p.click('#em-ok'); await espera(p, 400);
    a = await arbol(p);
    ok(!a.prod.catalogos.maquinas.DEP2 || a.prod.catalogos.maquinas.DEP2.departamento === undefined, 'DEP2 de regreso a lo de inicio: no se guarda');
    ok(JSON.stringify(await p.evaluate(() => window.__rechazos)) === '[]' && p.errores.length === 0, 'administrador sin errores ' + p.errores);
    await p.close();
  }
  // ── Lo que dice Catálogos manda sobre lo de inicio ──
  {
    const db = base(cat => { cat.maquinas.FL4 = Object.assign(cat.maquinas.FL4 || {}, {departamento: 'ACONDICIONADO'}); cat.areas.LAMINADO.departamento = 'ACONDICIONADO'; });
    const p = await abrir(b, '3101', {fecha: HOY, db, manto});
    const c = await capturaAreas(p);
    ok(igual(c.areas, ['Flexografía', 'Laminado', 'Depurado', 'Refilado', 'Pegado', 'Corte']) && igual(c.maqs.FLEXO, ['FL4']) && igual(c.maqs.LAMINADO, ['LAM1']),
      'Acondicionado con FL4 y Laminado asignados: los ve (de Flexo, solo FL4)');
    await p.close();
    const q = await abrir(b, '3102', {fecha: HOY, db, manto});
    const d = await capturaAreas(q);
    ok(!d.areas.includes('Laminado') && igual(d.maqs.FLEXO, ['FL1', 'FL2', 'FL3']), 'y Operaciones deja de verlos');
    await q.close();
  }
  // ── Teléfono ──
  {
    const p = await abrir(b, '3101', {fecha: HOY, db: base(), manto, viewport: {width: 390, height: 844}});
    ok(p.errores.length === 0 && (await p.evaluate(() => document.documentElement.scrollWidth)) <= 392, 'en teléfono abre sin errores');
    await p.close();
  }
  await b.close();
  console.log(`\ndepartamentos: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
