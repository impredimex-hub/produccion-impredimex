// Tablero → Capacidad (v1.21.0): lo producido por máquina por turno (v1.21.1,
// en lugar de por día), semana, mes y año, con Firebase simulado y las reglas reales.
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
  // Turno: del mar 8 al lun 21 dic a las 17:00 FL1 trabajó 32 turnos ya terminados (sin domingos); el 2 y el 3 de hoy no cuentan
  ok(await p.$$eval('#tb-gran [data-gran]', x => x.map(e => e.textContent.trim() + (e.classList.contains('on') ? '*' : '')).join('|')) === 'Turno*|Semana|Mes|Año',
    'Turno | Semana | Mes | Año, empieza por turno (ya no por día)');
  const fl1 = junto(await txt(p, '.cap-card[data-maq="FL1"]'));
  ok(/100,000mporturnotrabajado·promediode32/.test(fl1) && /Mejorturno100,000mMar8dic·turno1/.test(fl1) && /Últimoturno100,000mLun21dic·turno1/.test(fl1),
    'turno: promedio por turno trabajado, mejor y último: ' + fl1.slice(0, 170));
  ok(!/Porturno100/.test(fl1), 'por turno no repite «Por turno»');
  ok(await p.$$eval('.cap-card[data-maq="FL1"] .cap-col', x => x.length) === 42 && await p.$$eval('.cap-card[data-maq="FL1"] .cap-col i.parcial', x => x.length) === 2,
    '42 barras (14 días × 3 turnos); el turno en curso y el que falta, más claros');
  ok(await p.$$eval('.cap-card[data-maq="FL1"] .cap-col.nd', x => x.length) === 13, 'los días se separan un poco');
  ok(!(await p.$('.cap-card[data-maq="LAM1"]')) && /LAM1/.test(await txt(p, '#tb-cap-sin')), 'solo turnos cerrados: LAM1 (borrador) no cuenta');
  ok(/^RT6Rotograbado6Rotograbado50,000mporturnotrabajado·promediode12/.test(junto(await txt(p, '.cap-card[data-maq="RT6"]'))), 'RT6 por su lado: ' + junto(await txt(p, '.cap-card[data-maq="RT6"]')).slice(0, 70));
  // El dato de una barra
  await p.hover('.cap-card[data-maq="FL1"] .cap-col[data-i="16"]'); await espera(p, 200);
  ok(/FL1 · Dom 13 dic · turno 2/.test(await txt(p, '#cap-tip')) && /0 m · 0 turnos/.test(await txt(p, '#cap-tip')), 'al pasar el ratón dice el turno, los metros: ' + await txt(p, '#cap-tip'));
  await p.hover('.cap-card[data-maq="FL1"] .cap-col[data-i="40"]'); await espera(p, 200);
  ok(/En curso: no cuenta en el promedio/.test(await txt(p, '#cap-tip')), 'y si está en curso');
  // Semana
  await p.click('#tb-gran [data-gran="semana"]'); await espera(p, 1500);
  const s = junto(await txt(p, '.cap-card[data-maq="FL1"]'));
  ok(/1,700,000mporsemanatrabajada·promediode25/.test(s) && /Mejorsemana1,700,000m/.test(s) && /Últimasemana1,700,000msem\.delLun14dic/.test(s), 'semana: 5×3 + 2 turnos = 1,700,000 m: ' + s.slice(0, 160));
  ok(await p.$$eval('.cap-card[data-maq="FL1"] .cap-col', x => x.length) === 26, '26 semanas');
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
  await p.click('#tb-gran [data-gran="turno"]'); await espera(p, 800);
  await p.selectOption('#tb-area', 'ROTO'); await espera(p, 800);
  ok(await p.$$eval('.cap-card', x => x.map(e => e.dataset.maq).join()) === 'RT6', 'el filtro de área');
  await p.click('#tb-cap-det summary'); await espera(p, 200);
  ok(/RT6/.test(await txt(p, '#tb-cap-t')) && await p.$$eval('#tb-cap-t tr', x => x.length) === 2, 'la tabla con lo mismo');
  // «Hasta» en el pasado
  await p.fill('#tb-hasta', '2026-12-12'); await p.dispatchEvent('#tb-hasta', 'change'); await espera(p, 1200);
  await p.selectOption('#tb-area', ''); await espera(p, 800);
  ok(/al Sábado 12\/12\/2026/.test(await txt(p, '#tb-cap-nota')) && /Últimoturno100,000mSáb12dic·turno2/.test(junto(await txt(p, '.cap-card[data-maq="FL1"]'))),
    'con «Hasta» se ve otro periodo');
  // De regreso al tablero de indicadores
  await p.click('#tb-vista [data-vista="ind"]'); await espera(p, 1500);
  ok(await vis('#tb-kpis') && await vis('#tb-periodo') && !(await vis('#tb-cap')) && /PRODUCCIÓN|Producción/.test(await txt(p, '#tb-kpis')), 'regresa al tablero de indicadores');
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
