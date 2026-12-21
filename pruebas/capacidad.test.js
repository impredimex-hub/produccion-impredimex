// Tablero → Capacidad (v1.21.0): lo producido por máquina por semana, mes y año
// (v1.21.2), con Firebase simulado y las reglas reales.
//   NODE_PATH=$(npm root -g) node pruebas/capacidad.test.js
const {abrir, espera, txt, chromium, baseConCatalogos} = require('./arnes.js');
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c) fallas++; console.log((c ? 'OK    ' : 'FALLA ') + m); };
const LUNES = new Date(2026, 11, 21, 17, 0).getTime();       // lunes 21 dic 2026
const n0 = v => Math.round(v).toLocaleString('es-MX');
const junto = t => String(t || '').replace(/\s+/g, '');

// FL1: 100,000 m por turno de lunes a sábado (3 turnos; sábado 2) desde el 1 de nov de 2025.
// RT6: 50,000 m por turno, solo turno 1, desde el 1 de dic de 2026. LAM1: un turno en borrador.
function base(){
  const db = baseConCatalogos(); db.prod.resumen = {};
  const pon = (f, k, a, t, L, estado) => { (db.prod.resumen[f.slice(0, 7)] = db.prod.resumen[f.slice(0, 7)] || {})[`${f}_${k}_${t}`] =
    {area: a, maquina: k, fecha: f, turno: t, estado: estado || 'cerrado', origen: 'app', L, M: 480, P: 0, ind: {}, fuera: []}; };
  for(let d = new Date(2025, 10, 1); d <= new Date(2026, 11, 21); d.setDate(d.getDate() + 1)){
    if(d.getDay() === 0) continue;
    const f = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    (d.getDay() === 6 ? [1, 2] : [1, 2, 3]).forEach(t => pon(f, 'FL1', 'FLEXO', t, 100000));
    if(f >= '2026-12-01') pon(f, 'RT6', 'ROTO', 1, 50000);
  }
  pon('2026-12-18', 'LAM1', 'LAMINADO', 1, 70000, 'borrador');
  return db;
}

(async () => {
  const b = await chromium.launch();
  const p = await abrir(b, '2058', {fecha: LUNES, db: base()});
  await p.click('#nav button:has-text("Tablero")'); await espera(p, 1500);
  ok(await p.$$eval('#tb-vista [data-vista]', x => x.map(e => e.textContent.trim() + (e.classList.contains('on') ? '*' : '')).join('|')) === 'Tablero de indicadores*|Capacidad',
    'el tablero empieza en «Tablero de indicadores», con «Capacidad» a un lado');
  await p.click('#tb-vista [data-vista="cap"]'); await espera(p, 1500);
  const vis = async s => p.$eval(s, e => e.offsetParent !== null).catch(() => false);
  ok(!(await vis('#tb-kpis')) && !(await vis('#tb-periodo')) && !(await vis('#tb-desde')) && !(await vis('#tb-op')) && !(await vis('#tb-comp')),
    'Capacidad esconde los indicadores y los filtros que no usa');
  ok(await vis('#tb-hasta') && await vis('#tb-area') && await vis('#tb-maq') && await vis('#tb-cap'), 'deja «Hasta», área y máquina');
  ok(await p.$eval('#tb-vista [data-vista="cap"]', e => e.classList.contains('on') && e.getAttribute('aria-selected') === 'true'), 'Capacidad queda marcada');
  // Semana (v1.21.2: solo semana, mes y año): FL1 hace 17 turnos por semana (lunes a viernes 3, sábado 2)
  ok(await p.$$eval('#tb-gran [data-gran]', x => x.map(e => e.textContent.trim() + (e.classList.contains('on') ? '*' : '')).join('|')) === 'Semana*|Mes|Año',
    'solo Semana | Mes | Año, empieza por semana');
  const s = junto(await txt(p, '.cap-card[data-maq="FL1"]'));
  ok(/1,700,000mporsemanatrabajada·promediode51/.test(s) && /Mejorsemana1,700,000msem\.delLun29dic/.test(s) && /Últimasemana1,700,000msem\.delLun14dic/.test(s)
    && /Porturno100,000m17turnosporsemana/.test(s), 'semana: promedio, mejor, último y por turno: ' + s.slice(0, 200));
  ok(await p.$$eval('.cap-card[data-maq="FL1"] .cap-col', x => x.length) === 52 && await p.$$eval('.cap-card[data-maq="FL1"] .cap-col i.parcial', x => x.length) === 1,
    'todas las semanas del año (52), v1.21.3; la semana en curso, más clara');
  ok(/^Semanas de 2026 \(desde la del lun 29 dic\) al Lunes 21\/12\/2026/.test(await txt(p, '#tb-cap-nota')) && /todas las semanas completas del año/.test(await txt(p, '#tb-cap-nota')),
    'la nota dice que el promedio es con todas las semanas del año: ' + (await txt(p, '#tb-cap-nota')).slice(0, 90));
  ok(!(await p.$('.cap-card[data-maq="LAM1"]')) && /LAM1/.test(await txt(p, '#tb-cap-sin')), 'solo turnos cerrados: LAM1 (borrador) no cuenta');
  // RT6 empezó el martes 1 de diciembre: 250,000 + 300,000 + 300,000
  ok(/^RT6Rotograbado6Rotograbado283,333mporsemanatrabajada·promediode3/.test(junto(await txt(p, '.cap-card[data-maq="RT6"]'))), 'RT6 por su lado: ' + junto(await txt(p, '.cap-card[data-maq="RT6"]')).slice(0, 70));
  // El dato de una barra
  await p.hover('.cap-card[data-maq="FL1"] .cap-col[data-i="50"]'); await espera(p, 200);
  ok(/FL1 · sem\. del Lun 14 dic/.test(await txt(p, '#cap-tip')) && /1,700,000 m · 17 turnos/.test(await txt(p, '#cap-tip')), 'al pasar el ratón dice la semana, los metros y los turnos: ' + await txt(p, '#cap-tip'));
  await p.hover('.cap-card[data-maq="FL1"] .cap-col[data-i="51"]'); await espera(p, 200);
  ok(/En curso: no cuenta en el promedio/.test(await txt(p, '#cap-tip')), 'y si está en curso');
  // Mes
  await p.click('#tb-gran [data-gran="mes"]'); await espera(p, 2000);
  const m = junto(await txt(p, '.cap-card[data-maq="FL1"]'));
  ok(/Últimomes7,[0-9]{3},000mnoviembre2026/.test(m) && await p.$$eval('.cap-card[data-maq="FL1"] .cap-col', x => x.length) === 12, 'mes: 12 meses; el último completo es noviembre: ' + m.slice(0, 170));
  const rt = junto(await txt(p, '.cap-card[data-maq="RT6"]'));
  ok(/Mejor/.test(m) && !(await p.$('.cap-card[data-maq="RT6"] dl')) && /Todavíasinunmescompletoconproducción:soloelmesencurso/.test(rt), 'RT6 solo tiene el mes en curso: sin promedio: ' + rt.slice(0, 120));
  // Año
  await p.click('#tb-gran [data-gran="anio"]'); await espera(p, 2000);
  ok(await p.$$eval('.cap-card[data-maq="FL1"] .cap-col', x => x.length) === 3 && /Desde 2024/.test(await txt(p, '#tb-cap-nota')), 'año: 2024, 2025 y 2026');
  ok(/Mejoraño[0-9,]+m2025/.test(junto(await txt(p, '.cap-card[data-maq="FL1"]'))), 'el año completo es 2025');
  // Filtro de área y la tabla
  await p.click('#tb-gran [data-gran="semana"]'); await espera(p, 800);
  await p.selectOption('#tb-area', 'ROTO'); await espera(p, 800);
  ok(await p.$$eval('.cap-card', x => x.map(e => e.dataset.maq).join()) === 'RT6', 'el filtro de área');
  await p.click('#tb-cap-det summary'); await espera(p, 200);
  ok(/RT6/.test(await txt(p, '#tb-cap-t')) && await p.$$eval('#tb-cap-t tr', x => x.length) === 2, 'la tabla con lo mismo');
  // «Hasta» en el pasado
  await p.fill('#tb-hasta', '2026-12-12'); await p.dispatchEvent('#tb-hasta', 'change'); await espera(p, 1200);
  await p.selectOption('#tb-area', ''); await espera(p, 800);
  ok(/al Sábado 12\/12\/2026/.test(await txt(p, '#tb-cap-nota')) && /Últimasemana1,700,000msem\.delLun30nov/.test(junto(await txt(p, '.cap-card[data-maq="FL1"]'))),
    'con «Hasta» se ve otro periodo');
  // v1.21.4: «Desde», opcional
  await p.fill('#tb-hasta', '2026-12-21'); await p.dispatchEvent('#tb-hasta', 'change'); await espera(p, 1200);
  ok(await vis('#tb-cap-desde') && await p.inputValue('#tb-cap-desde') === '' && /\(opcional\)/.test(await txt(p, 'label[for="tb-cap-desde"]')), '«Desde» opcional, vacío al empezar');
  await p.fill('#tb-cap-desde', '2026-03-04'); await p.dispatchEvent('#tb-cap-desde', 'change'); await espera(p, 1500);
  const sd = junto(await txt(p, '.cap-card[data-maq="FL1"]'));
  ok(/^Semanas del Miércoles 04\/03\/2026 al Lunes 21\/12\/2026/.test(await txt(p, '#tb-cap-nota')) && /que corta «Desde» o «Hasta»/.test(await txt(p, '#tb-cap-nota')),
    'la nota dice del «Desde» al «Hasta»: ' + (await txt(p, '#tb-cap-nota')).slice(0, 70));
  ok(await p.$$eval('.cap-card[data-maq="FL1"] .cap-col', x => x.length) === 43 && /promediode41/.test(sd) && await p.$$eval('.cap-card[data-maq="FL1"] .cap-col i.parcial', x => x.length) === 2,
    'semana del 2 de marzo al 21 de diciembre: 43 barras, 41 completas (la que corta «Desde» y la en curso no)');
  await p.click('#tb-gran [data-gran="mes"]'); await espera(p, 1500);
  ok(await p.$$eval('.cap-card[data-maq="FL1"] .cap-col', x => x.length) === 10 && /promediode8/.test(junto(await txt(p, '.cap-card[data-maq="FL1"]'))) && /^Meses del Miércoles 04\/03\/2026/.test(await txt(p, '#tb-cap-nota')),
    'mes: de marzo a diciembre; cuentan abril a noviembre');
  await p.fill('#tb-cap-desde', '2025-06-01'); await p.dispatchEvent('#tb-cap-desde', 'change'); await espera(p, 1800);
  ok(await p.$$eval('.cap-card[data-maq="FL1"] .cap-col', x => x.length) === 19, 'puede ser más de 12 meses');
  await p.fill('#tb-cap-desde', '2027-01-01'); await p.dispatchEvent('#tb-cap-desde', 'change'); await espera(p, 1000);
  ok(/«Desde» es después de «Hasta»: no se usa/.test(await txt(p, '#tb-cap-nota')) && await p.$$eval('.cap-card[data-maq="FL1"] .cap-col', x => x.length) === 12, 'si «Desde» es después de «Hasta», avisa y no lo usa');
  await p.fill('#tb-cap-desde', '2026-03-04'); await p.dispatchEvent('#tb-cap-desde', 'change'); await espera(p, 1000);
  await p.click('#tb-cap-quitar'); await espera(p, 1200);
  ok(await p.inputValue('#tb-cap-desde') === '' && await p.$$eval('.cap-card[data-maq="FL1"] .cap-col', x => x.length) === 12, '«Quitar «Desde»» regresa a como siempre');
  await p.click('#tb-gran [data-gran="semana"]'); await espera(p, 1000);
  ok(await p.$$eval('.cap-card[data-maq="FL1"] .cap-col', x => x.length) === 52, 'y por semana, todas las del año');
  // De regreso al tablero de indicadores
  await p.click('#tb-vista [data-vista="ind"]'); await espera(p, 1500);
  ok(await vis('#tb-kpis') && await vis('#tb-periodo') && !(await vis('#tb-cap')) && /PRODUCCIÓN|Producción/.test(await txt(p, '#tb-kpis')), 'regresa al tablero de indicadores');
  ok(!(await vis('#tb-cap-desde')) && await vis('#tb-desde'), 'el tablero de indicadores usa su propio «Desde»');
  ok(p.errores.length === 0, 'sin errores: ' + p.errores.join(' | '));
  await p.close();
  // Teléfono
  const q = await abrir(b, '1237', {fecha: LUNES, db: base(), viewport: {width: 390, height: 844}});
  await q.click('#nav button:has-text("Tablero")'); await espera(q, 1200);
  await q.click('#tb-vista [data-vista="cap"]'); await espera(q, 1500);
  ok(await q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await q.$$eval('.cap-card', x => x.length) >= 1, 'en teléfono cabe sin moverse de lado (supervisor)');
  ok(q.errores.length === 0, 'sin errores en teléfono: ' + q.errores.join(' | '));
  await q.close();
  await b.close();
  console.log(`\ncapacidad: ${total - fallas} de ${total} bien`);
  process.exit(fallas ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
