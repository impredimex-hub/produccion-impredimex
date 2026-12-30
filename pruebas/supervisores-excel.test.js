// v1.24.7: Catálogos → Importar histórico → «Nombres de supervisor». Lo importado trae al supervisor
// como estaba escrito en el Excel («Oscar») y sin nómina; aquí se dice quién es y se corrige.
//   NODE_PATH=$(npm root -g) node pruebas/supervisores-excel.test.js
const XLSX = require('xlsx-js-style');
const {abrir, espera, txt, arbol, chromium, baseConCatalogos} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const HOY = new Date(2026, 11, 30, 14).getTime();
const solo = s => String(s || '').replace(/\s+/g, ' ').trim();

function base(){
  const db = baseConCatalogos(); db.prod.reportes = {}; db.prod.resumen = {};
  let n = 0;
  const poner = (fecha, maq, turno, sup, origen, nomina) => {
    const mes = fecha.slice(0, 7), id = `${fecha}_${maq}_${turno}`;
    (db.prod.reportes[mes] = db.prod.reportes[mes] || {})[id] = {area: 'FLEXO', maquina: maq, fecha, turno, estado: 'cerrado', origen, archivo: origen === 'excel' ? 'x.xlsx' : undefined,
      supervisorNombre: sup, supervisorNomina: nomina || null, creado: 1,
      tramos: {a: {fila: ++n, op: '5000' + n, etiqueta: '30120', cantidad: 1000, minutos: 480, operadorNomina: '489', inicio: '06:00', fin: '14:00'}}};
    (db.prod.resumen[mes] = db.prod.resumen[mes] || {})[id] = {area: 'FLEXO', maquina: maq, fecha, turno, estado: 'cerrado', origen,
      supervisorNombre: sup, supervisorNomina: nomina || null, tramos: 1, L: 1000, M: 480, P: 0, ind: {}};
  };
  poner('2024-01-03', 'FL1', 1, 'Oscar', 'excel'); poner('2024-01-04', 'FL1', 1, 'Oscar', 'excel'); poner('2025-06-10', 'FL2', 2, 'OSCAR ', 'excel');
  poner('2024-02-01', 'FL3', 1, 'Jared', 'excel'); poner('2024-02-02', 'FL3', 1, 'Jared', 'excel');
  poner('2024-03-01', 'FL4', 1, 'CABRERA MARTINEZ RICARDO', 'excel'); poner('2024-03-02', 'FL4', 2, 'Omar', 'excel'); poner('2024-03-03', 'FL4', 3, '', 'excel');
  // Capturados en la app: de aquí salen las sugerencias, y no se tocan
  poner('2026-12-01', 'FL1', 1, 'CABRERA MARTINEZ RICARDO', 'app', '1237'); poner('2026-12-02', 'FL1', 1, 'HERRERA DIAZ OMAR', 'app', '3102');
  return db;
}
const filaDe = (p, k) => p.$eval(`#sv-tabla tr[data-k="${k}"]`, tr => ({nom: tr.querySelector('input').value, txt: tr.textContent.replace(/\s+/g, ' ').trim()}));
async function revisar(p){
  await p.click('#sv-revisar');
  await p.waitForFunction(() => document.getElementById('sv-tabla') || /No hay turnos/.test((document.getElementById('sv-res') || {}).textContent || ''), null, {timeout: 60000});
  await espera(p, 400);
}

(async () => {
  const b = await chromium.launch();
  const p = await abrir(b, '2058', {fecha: HOY, db: base()});
  await p.click('#nav button:has-text("Catálogos")'); await espera(p, 200);
  await p.click('text=Importar histórico'); await espera(p, 200);
  ok(/Nombres de supervisor/.test(await txt(p, '#sv-card')), 'la herramienta está en Importar histórico');
  await revisar(p);
  const ks = await p.$$eval('#sv-tabla tbody tr', x => x.map(e => e.dataset.k));
  ok(ks[0] === 'OSCAR' && ks[1] === 'JARED' && ks.length === 4 && ks.includes('CABRERA MARTINEZ RICARDO') && ks.includes('OMAR'), 'un renglón por nombre (mayúsculas y espacios no importan), el de más turnos arriba: ' + ks.join(' | '));
  const os = await filaDe(p, 'OSCAR');
  ok(/Oscar · OSCAR 3/.test(os.txt) && os.nom === '', '«Oscar» y «OSCAR» juntos, 3 turnos, sin nómina todavía: ' + os.txt);
  const ca = await filaDe(p, 'CABRERA MARTINEZ RICARDO'), om = await filaDe(p, 'OMAR');
  ok(ca.nom === '1237' && /CABRERA MARTINEZ RICARDO/.test(ca.txt) && !/sugerido/.test(ca.txt), 'el nombre completo trae su nómina de lo capturado en la app');
  ok(om.nom === '3102' && /HERRERA DIAZ OMAR sugerido: revísalo/.test(om.txt), '«Omar» se sugiere con el único supervisor que se llama así: ' + om.txt);
  ok(/1 turno importado no tiene supervisor en el Excel/.test(await txt(p, '#sv-res')), 'dice cuántos no traen supervisor');
  // Una nómina que no existe no deja aplicar
  await p.fill('#sv-tabla tr[data-k="JARED"] input', '99999'); await p.dispatchEvent('#sv-tabla tr[data-k="JARED"] input', 'input'); await espera(p, 300);
  ok(/No está en el padrón/.test((await filaDe(p, 'JARED')).txt), 'nómina que no está en el padrón');
  await p.click('#sv-aplicar'); await espera(p, 300);
  ok(/La nómina de Jared no está en el padrón: escribe su nombre a mano o bórrala/.test(await txt(p, '#toast')) && !!(await p.$('#sv-tabla tr[data-k="JARED"] input[data-mano]')),
    'así no aplica, y deja escribir el nombre a mano: ' + await txt(p, '#toast'));
  await p.fill('#sv-tabla tr[data-k="JARED"] input', ''); await p.dispatchEvent('#sv-tabla tr[data-k="JARED"] input', 'input');
  await p.fill('#sv-tabla tr[data-k="OSCAR"] input', '2432a'); await p.dispatchEvent('#sv-tabla tr[data-k="OSCAR"] input', 'input'); await espera(p, 300);
  ok((await filaDe(p, 'OSCAR')).nom === '2432' && /LOPEZ RUIZ SAMUEL/.test((await filaDe(p, 'OSCAR')).txt), 'la nómina lleva solo números y dice el nombre del padrón');
  await p.click('#sv-aplicar'); await espera(p, 300);
  ok(/Se corrige el supervisor de 5 turnos importados \(3 nombres\)/.test(solo(await txt(p, '#modal-box'))) && /«Oscar» → LOPEZ RUIZ SAMUEL \(2432\)/.test(solo(await txt(p, '#modal-box'))),
    'pide confirmar qué se corrige: ' + solo(await txt(p, '#modal-box')).slice(0, 200));
  await p.click('#cf-si'); await p.waitForFunction(() => /Listo: se corrigió/.test((document.getElementById('toast') || {}).textContent || ''), null, {timeout: 60000});
  let a = await arbol(p);
  const r = (mes, id) => a.prod.reportes[mes][id], s = (mes, id) => a.prod.resumen[mes][id];
  ok(['2024-01-03_FL1_1', '2024-01-04_FL1_1'].every(id => r('2024-01', id).supervisorNombre === 'LOPEZ RUIZ SAMUEL' && r('2024-01', id).supervisorNomina === '2432' && r('2024-01', id).supervisorExcel === 'Oscar'
      && s('2024-01', id).supervisorNombre === 'LOPEZ RUIZ SAMUEL' && s('2024-01', id).supervisorNomina === '2432')
    && r('2025-06', '2025-06-10_FL2_2').supervisorExcel === 'OSCAR' && r('2025-06', '2025-06-10_FL2_2').supervisorNomina === '2432',
    'se corrigen el nombre y la nómina en el reporte y en el resumen, en todos los meses; queda cómo venía en el Excel');
  ok(r('2024-03', '2024-03-01_FL4_1').supervisorNomina === '1237' && r('2024-03', '2024-03-02_FL4_2').supervisorNombre === 'HERRERA DIAZ OMAR' && r('2024-03', '2024-03-02_FL4_2').supervisorNomina === '3102',
    'también los otros nombres con nómina');
  ok(r('2024-02', '2024-02-01_FL3_1').supervisorNombre === 'Jared' && !r('2024-02', '2024-02-01_FL3_1').supervisorNomina && r('2026-12', '2026-12-01_FL1_1').supervisorNomina === '1237' && !r('2026-12', '2026-12-01_FL1_1').supervisorExcel,
    'lo que se dejó vacío y lo capturado en la app no se tocan');
  const al = a.prod.catalogos.aliasSupervisor || {};
  ok(al.OSCAR && al.OSCAR.nomina === '2432' && al.OSCAR.nombre === 'LOPEZ RUIZ SAMUEL' && al.OMAR.nomina === '3102' && al['CABRERA MARTINEZ RICARDO'].nomina === '1237' && !al.JARED, 'se guarda la equivalencia de cada nombre');
  ok(/OSCAR.*corregido/.test(solo(await txt(p, '#sv-tabla'))) || /Oscar · OSCAR corregido/.test((await filaDe(p, 'OSCAR')).txt), 'el renglón queda «corregido»');
  // Al revisar otra vez se ve lo aplicado
  await revisar(p);
  ok((await filaDe(p, 'OSCAR')).nom === '2432' && /corregido/.test((await filaDe(p, 'OSCAR')).txt) && !/corregido/.test((await filaDe(p, 'JARED')).txt), 'al revisar otra vez, sale lo aplicado');
  // Quitar la nómina: regresa a como venía
  await p.fill('#sv-tabla tr[data-k="OSCAR"] input', ''); await p.dispatchEvent('#sv-tabla tr[data-k="OSCAR"] input', 'input'); await espera(p, 200);
  ok(/regresa a como venía en el Excel/.test((await filaDe(p, 'OSCAR')).txt) && await p.$eval('#sv-tabla tr[data-k="OSCAR"] input[data-mano]', e => e.value === ''),
    'sin nómina dice que regresa a como venía (la caja del nombre a mano, vacía)');
  await p.click('#sv-aplicar'); await espera(p, 300);
  ok(/«Oscar» → como venía en el Excel/.test(solo(await txt(p, '#modal-box'))), 'confirma que regresa a como venía');
  await p.click('#cf-si');
  await p.waitForFunction(() => /Listo: se corrigió el supervisor de 3 turnos/.test((document.getElementById('toast') || {}).textContent || ''), null, {timeout: 60000});
  a = await arbol(p);
  ok(r('2024-01', '2024-01-03_FL1_1').supervisorNombre === 'Oscar' && !r('2024-01', '2024-01-03_FL1_1').supervisorNomina && !r('2024-01', '2024-01-03_FL1_1').supervisorExcel
    && r('2025-06', '2025-06-10_FL2_2').supervisorNombre === 'OSCAR' && !(a.prod.catalogos.aliasSupervisor || {}).OSCAR && (a.prod.catalogos.aliasSupervisor || {}).OMAR,
    'regresa como venía en el Excel y se borra la equivalencia; las demás se quedan: ' + JSON.stringify([r('2024-01', '2024-01-03_FL1_1'), r('2025-06', '2025-06-10_FL2_2').supervisorNombre, Object.keys(a.prod.catalogos.aliasSupervisor || {})]).slice(0, 400));
  // Una importación nueva ya usa la equivalencia
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Operador', 'Hora de inicio', 'Hora de fin', '# de empleado', 'Fecha', 'Supervisor', 'Máquina', 'Turno', 'Orden de producción', 'Etiqueta', 'Metros impresos', 'Minutos del turno'],
    ['X', 0.25, 14 / 24, 489, (Date.UTC(2024, 4, 6) - Date.UTC(1899, 11, 30)) / 86400000, 'omar ', 'FL1', 1, 47000, 30120, 5000, 480]]), 'REPORTE IMPRESIÓN');
  await p.setInputFiles('#im-archivo', {name: 'nuevo.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: XLSX.write(wb, {type: 'buffer', bookType: 'xlsx'})});
  await p.click('#im-analizar'); await p.waitForSelector('#im-ok', {timeout: 60000});
  await p.click('#im-ok'); await espera(p, 150); await p.click('#cf-si');
  await p.waitForFunction(() => /Listo\./.test((document.getElementById('im-estado') || {}).textContent || ''), null, {timeout: 60000});
  a = await arbol(p);
  const n = a.prod.reportes['2024-05']['2024-05-06_FL1_1'], ns = a.prod.resumen['2024-05']['2024-05-06_FL1_1'];
  ok(n.supervisorNombre === 'HERRERA DIAZ OMAR' && n.supervisorNomina === '3102' && n.supervisorExcel === 'omar' && ns.supervisorNomina === '3102' && ns.supervisorExcel === 'omar',
    'al importar, «omar» entra ya como HERRERA DIAZ OMAR con su nómina');
  // El Excel lleva el nombre y la nómina
  const hoja = await p.evaluate(async () => {
    let libro = null; const w = XLSX.writeFile; XLSX.writeFile = l => { libro = l; };
    try{ await exportar('2024-03', '2024-05', false, () => {}); } finally { XLSX.writeFile = w; }
    return XLSX.utils.sheet_to_json(libro.Sheets['REPORTE IMPRESIÓN'], {header: 1});
  });
  const si = hoja[0].indexOf('Supervisor'), ni = hoja[0].indexOf('Supervisor (nómina)'), fi = hoja[0].indexOf('Orden de producción');
  const fila = hoja.find(f => String(f[fi]) === '47000');
  ok(fila && fila[si] === 'HERRERA DIAZ OMAR' && String(fila[ni]) === '3102', 'el Excel exportado lleva el supervisor y su nómina');
  // v1.24.8: el nombre a mano (alguien que ya no está en el padrón)
  await p.click('text=Importar histórico').catch(() => {}); await espera(p, 200);
  await revisar(p);
  const mano = async (k, nom, nombre) => {
    await p.fill(`#sv-tabla tr[data-k="${k}"] input[data-sv]`, nom); await p.dispatchEvent(`#sv-tabla tr[data-k="${k}"] input[data-sv]`, 'input'); await espera(p, 300);
    await p.fill(`#sv-tabla tr[data-k="${k}"] input[data-mano]`, nombre); await p.dispatchEvent(`#sv-tabla tr[data-k="${k}"] input[data-mano]`, 'input'); await espera(p, 100);
  };
  await mano('JARED', '', 'jared  lopez perez');
  ok(/Sin nómina, escrito a mano/.test((await filaDe(p, 'JARED')).txt), 'sin nómina: el nombre a mano');
  await mano('OMAR', '77777', 'Omar Antiguo Ruiz');
  ok(/No está en el padrón/.test((await filaDe(p, 'OMAR')).txt) && /Con la nómina 77777, escrito a mano/.test((await filaDe(p, 'OMAR')).txt), 'nómina que ya no está en el padrón + nombre a mano');
  await p.click('#sv-aplicar'); await espera(p, 300);
  const conf = solo(await txt(p, '#modal-box'));
  ok(/«Jared» → JARED LOPEZ PEREZ \(sin nómina\), a mano/.test(conf) && /«Omar» → OMAR ANTIGUO RUIZ \(77777\), a mano/.test(conf), 'lo confirma: ' + conf.slice(0, 260));
  await p.click('#cf-si');
  await p.waitForFunction(() => SV && (SV.grupos.find(g => g.clave === 'JARED') || {}).aplicado && (SV.grupos.find(g => g.clave === 'OMAR') || {}).aplicado.nomina === '77777', null, {timeout: 60000});
  a = await arbol(p);
  const j1 = r('2024-02', '2024-02-01_FL3_1'), o1 = r('2024-03', '2024-03-02_FL4_2');
  ok(j1.supervisorNombre === 'JARED LOPEZ PEREZ' && !j1.supervisorNomina && j1.supervisorExcel === 'Jared' && s('2024-02', '2024-02-01_FL3_1').supervisorNombre === 'JARED LOPEZ PEREZ',
    'se corrige con el nombre a mano (en mayúsculas), sin nómina');
  ok(o1.supervisorNombre === 'OMAR ANTIGUO RUIZ' && o1.supervisorNomina === '77777', 'y con la nómina que ya no está en el padrón');
  const al2 = a.prod.catalogos.aliasSupervisor || {};
  ok(al2.JARED && al2.JARED.aMano === true && !al2.JARED.nomina && al2.OMAR.nomina === '77777', 'la equivalencia queda marcada «a mano»');
  await revisar(p);
  ok(await p.$eval('#sv-tabla tr[data-k="JARED"] input[data-mano]', e => e.value) === 'JARED LOPEZ PEREZ' && /corregido/.test((await filaDe(p, 'JARED')).txt)
    && await p.$eval('#sv-tabla tr[data-k="OMAR"] input[data-mano]', e => e.value) === 'OMAR ANTIGUO RUIZ', 'al revisar otra vez sale el nombre a mano');
  ok(!(await p.$('#sv-lista option[value="77777"]')), 'lo escrito a mano no se propone a otros nombres');
  await p.click('#sv-aplicar'); await espera(p, 300);
  ok(/No hay cambios que aplicar/.test(await txt(p, '#toast')), 'sin cambios no aplica nada');
  // Una importación con un nombre a mano sin nómina
  const wb2 = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb2, XLSX.utils.aoa_to_sheet([['Operador', 'Hora de inicio', 'Hora de fin', '# de empleado', 'Fecha', 'Supervisor', 'Máquina', 'Turno', 'Orden de producción', 'Etiqueta', 'Metros impresos', 'Minutos del turno'],
    ['X', 0.25, 14 / 24, 489, (Date.UTC(2024, 4, 7) - Date.UTC(1899, 11, 30)) / 86400000, 'JARED', 'FL1', 1, 47001, 30120, 5000, 480]]), 'REPORTE IMPRESIÓN');
  await p.setInputFiles('#im-archivo', {name: 'nuevo2.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: XLSX.write(wb2, {type: 'buffer', bookType: 'xlsx'})});
  await p.click('#im-analizar'); await p.waitForSelector('#im-ok', {timeout: 60000});
  await p.click('#im-ok'); await espera(p, 150); await p.click('#cf-si');
  await p.waitForFunction(() => /Listo\./.test((document.getElementById('im-estado') || {}).textContent || ''), null, {timeout: 60000});
  a = await arbol(p);
  const n2 = a.prod.reportes['2024-05']['2024-05-07_FL1_1'];
  ok(n2.supervisorNombre === 'JARED LOPEZ PEREZ' && !n2.supervisorNomina && n2.supervisorExcel === 'JARED', 'al importar, el nombre a mano también se usa');
  ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
  await b.close();
  console.log(`\nsupervisores-excel: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
