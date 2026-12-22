// Versión de prueba de la app en un solo archivo HTML, para probar sin tocar la
// base real: la app de siempre con Firebase simulado (pruebas/firebase-falso.js
// con las reglas reales), usuarios de prueba, hora simulada y datos de ejemplo.
//   NODE_PATH=$(npm root -g) node herramientas/demo.js [salida.html]
// Los reportes del 7 al 20 de diciembre de 2026 se generan con las funciones de
// la propia app (en un navegador sin ventana), así quedan como los guardaría
// ella. Lo de enero a noviembre (solo resúmenes, para el tablero y la
// capacidad) se genera al abrir la página, a partir de esos resúmenes.
const fs = require('fs'), path = require('path');
const {abrir, chromium, baseConCatalogos, espera} = require('../pruebas/arnes.js');
const RAIZ = path.join(__dirname, '..');
const SALIDA = process.argv[2] || path.join(RAIZ, 'demo', 'produccion-prueba.html');

// Usuarios de prueba (ficticios, salvo el administrador). Clave de cada uno: «clave» + nómina.
const PADRON = {
  '2058': {nombreCompleto: 'MORENO GARCIA VICTOR', estatus: 'ACTIVO', puesto: 'GERENTE DE OPERACIONES', apps: ['produccion'], roles: {produccion: 'ADMIN'}},
  '1237': {nombreCompleto: 'CABRERA MARTINEZ RICARDO', estatus: 'ACTIVO', puesto: 'SUPERVISOR DE PRODUCCIÓN', departamento: 'Operaciones', apps: ['produccion'], roles: {produccion: 'SUPERVISOR'}},
  '2432': {nombreCompleto: 'LOPEZ RUIZ SAMUEL', estatus: 'ACTIVO', puesto: 'SUPERVISOR DE PRODUCCIÓN', departamento: 'Operaciones', apps: ['produccion'], roles: {produccion: 'SUPERVISOR'}},
  '3101': {nombreCompleto: 'RAMIREZ SOTO JULIA', estatus: 'ACTIVO', puesto: 'SUPERVISOR DE ACONDICIONADO', departamento: 'ACONDICIONADO', apps: ['produccion'], roles: {produccion: 'SUPERVISOR'}},
  '900':  {nombreCompleto: 'DIRECCION GENERAL', estatus: 'ACTIVO', puesto: 'DIRECTOR', apps: ['produccion']},
  // Operadores
  '489':  {nombreCompleto: 'ADRIAN GUADALUPE SOSA BAUTISTA', estatus: 'ACTIVO', puesto: 'PRENSISTA', apps: []},
  '1502': {nombreCompleto: 'ERICK ROMAN SANTIAGO TICANTE', estatus: 'ACTIVO', puesto: 'LAMINADOR', apps: []},
  '601':  {nombreCompleto: 'TORRES VEGA MIGUEL', estatus: 'ACTIVO', puesto: 'PRENSISTA', apps: []},
  '602':  {nombreCompleto: 'NAVARRO LUNA JORGE', estatus: 'ACTIVO', puesto: 'PRENSISTA', apps: []},
  '603':  {nombreCompleto: 'SALAZAR RIOS PEDRO', estatus: 'ACTIVO', puesto: 'PRENSISTA', apps: []},
  '604':  {nombreCompleto: 'FLORES CRUZ ARMANDO', estatus: 'ACTIVO', puesto: 'PRENSISTA', apps: []},
  '605':  {nombreCompleto: 'MENDOZA PAZ RAUL', estatus: 'ACTIVO', puesto: 'PRENSISTA', apps: []},
  '606':  {nombreCompleto: 'ORTIZ REYES DAVID', estatus: 'ACTIVO', puesto: 'AYUDANTE', apps: []},
  '607':  {nombreCompleto: 'CASTRO GIL HUGO', estatus: 'ACTIVO', puesto: 'DEPURADOR', apps: []}
};
const CLAVES = Object.fromEntries(Object.keys(PADRON).map(n => [n, 'clave' + n]));
const USUARIOS = [['2058', 'Administrador'], ['1237', 'Supervisor de impresión (día)'], ['2432', 'Supervisor de impresión (noche)'],
  ['3101', 'Supervisora de acondicionado'], ['900', 'Consulta']];
const mq = (clave, nombre, familia, descripcion) => ({id: 'mq' + clave, clave, nombre, familia, descripcion, naves: ['A1'], activo: true});
const MANTO = {manto_db: {maquinas: [
  mq('FL1', 'FL1', 'Flexografía', 'Flexográfica 1'), mq('FL2', 'FL2', 'Flexografía', 'Flexográfica 2'), mq('FL3', 'FL3', 'Flexografía', 'Flexográfica 3'),
  mq('FL4', 'FL4', 'Flexografía', 'Flexográfica 4'), mq('RT5', 'RT5', 'Rotograbado', 'Rotograbado 5'), mq('RT6', 'RT6', 'Rotograbado', 'Rotograbado 6'),
  mq('RT7', 'RT7', 'Rotograbado', 'Rotograbado 7'), mq('LAM1', 'LAM1', 'Laminado', 'Laminadora'), mq('DEP1', 'Depuradora', 'Depuración', 'Depuradora de impresión')]}};
const REGLAS_MANTO = {rules: {manto_db: {maquinas: {'.read': 'auth != null'}}}};
const etq = (Etiq, Nombre_etiq, Cliente, Tipo, Med_des) => ({Etiq, Nombre_etiq, Cliente, Tipo, Med_des: Med_des || 20, Med_eje: 10, Repeticiones: 4, Estatus: 'ACTIVA'});
const CALIDAD = {cal: {etiquetas: {
  '30120': etq('30120', 'ETQ PEPINO 1 L', 'CLIENTE DE PRUEBA A', 'M', 21.9),
  '30121': etq('30121', 'ETQ JUGO MANZANA 1 L', 'CLIENTE DE PRUEBA B', 'E'),
  '30122': etq('30122', 'ETQ AGUA 600 ML', 'CLIENTE DE PRUEBA C', 'A'),
  '30123': etq('30123', 'ETQ REFRESCO 2 L', 'CLIENTE DE PRUEBA B', 'E'),
  '30124': etq('30124', 'ETQ SALSA 500 G', 'CLIENTE DE PRUEBA D', 'M')
}}};
const REGLAS_CALIDAD = {rules: {cal: {'.read': 'auth != null'}}};

(async () => {
  const b = await chromium.launch();
  // Como administrador, a las 05:00 del 21 de diciembre: todo lo anterior ya pasó
  const p = await abrir(b, '2058', {fecha: new Date(2026, 11, 21, 5, 0).getTime(), db: baseConCatalogos()});
  await espera(p, 1200);
  const res = await p.evaluate(async ({PADRON}) => {
    let semilla = 7; const azar = () => (semilla = (semilla * 9301 + 49297) % 233280) / 233280;
    const entre = (a, b) => a + Math.round(azar() * (b - a));
    const MAQS = ['FL1', 'FL2', 'FL3', 'FL4', 'RT5', 'RT6', 'RT7', 'LAM1', 'DEP1'];
    const OPER = {FL1: ['489', '601'], FL2: ['602', '603'], FL3: ['604', '605'], FL4: ['601', '606'], RT5: ['603', '605'], RT6: ['489', '604'],
      RT7: ['602', '606'], LAM1: ['1502', '606'], DEP1: ['607', '606']};
    const ETQ = ['30120', '30121', '30122', '30123', '30124'], TIPO = {'30120': 'M', '30121': 'E', '30122': 'A', '30123': 'E', '30124': 'M'};
    const NOMBRE = {'30120': 'ETQ PEPINO 1 L', '30121': 'ETQ JUGO MANZANA 1 L', '30122': 'ETQ AGUA 600 ML', '30123': 'ETQ REFRESCO 2 L', '30124': 'ETQ SALSA 500 G'};
    const SUP = {d: ['1237', 'CABRERA MARTINEZ RICARDO'], n: ['2432', 'LOPEZ RUIZ SAMUEL']};
    const opDe = {};      // la OP que va corriendo cada máquina
    let escritos = 0;
    const tramo = (sup, oper, ini, fin, op, e, extra) => Object.assign({creado: Date.now(), porNomina: sup[0], porNombre: sup[1],
      operadorNomina: oper, operadorNombre: PADRON[oper].nombreCompleto, inicio: ini, fin, op, etiqueta: e, etiquetaNombre: NOMBRE[e],
      tipoEtiqueta: TIPO[e], tipoAuto: true, cantidad: null, paros: {}, merma: {}, guardada: true}, extra || {});
    for(let dia = 7; dia <= 20; dia++){
      const fecha = '2026-12-' + String(dia).padStart(2, '0'), dow = new Date(2026, 11, dia).getDay();
      for(const maq of MAQS){
        const m = CAT.maquinas[maq]; if(!m) continue;
        const turnos = ((m.esquema || {})[dow]) || [];
        for(const turno of turnos){
          const id = `${fecha}_${maq}_${turno}`, mes = '2026-12', area = m.area;
          // Turno 2 desde el 14: dos supervisores (12 horas); el resto, el de su turno
          const sup = turno === 3 ? SUP.n : SUP.d, partido = turno === 2 && dia >= 14;
          const d = {area, maquina: maq, fecha, turno, estado: 'borrador', origen: 'app', supervisorNomina: sup[0], supervisorNombre: sup[1],
            limite: limiteDe(fecha), creado: Date.now(), tramos: {}};
          const h = horarioTurno(d), I = hhmm(h.ini), Fn = hhmm(h.fin);
          if(!opDe[maq] || azar() < .35) opDe[maq] = {op: String(entre(56100, 56990)), e: ETQ[entre(0, ETQ.length - 1)]};
          const {op, e} = opDe[maq], oper = OPER[maq][turno === 3 ? 1 : 0];
          const tarde = maq === 'RT7' && dia === 16 && turno === 1;          // llegó tarde el operador: sin OP de 06:00 a 07:00
          if(partido){
            d.tramos.a = tramo(SUP.d, oper, I, '18:00', op, e);
            d.tramos.b = tramo(SUP.n, OPER[maq][1], '18:00', Fn, op, e);
          } else d.tramos.a = tramo(sup, oper, tarde ? '07:00' : I, Fn, op, e);
          if(tarde) d.sinOP = {'0600': {causa: 'personal', det: {motivo_ausencia: 'Llegó tarde', persona: oper}}};
          // Paros y merma de ejemplo
          Object.entries(d.tramos).forEach(([k, t], i) => {
            if(i === 0) t.paros.p_comedor = {min: 30};
            if(azar() < .45) t.paros.p_reajustes = {min: entre(10, 60)};
            if(azar() < .3) t.paros.p_cambio_trabajo = {min: entre(40, 110)};
            if(azar() < .2) t.paros.p_limpieza_rodillos = {min: entre(10, 30)};
            if(azar() < .12) t.paros.p_falla_mecanica = {min: entre(20, 90), det: {que_fallo: 'Rodamiento del desembobinador', ot: 'OT-' + entre(1000, 1999)}};
            if(azar() < .08) t.paros.p_falta_operador = {min: entre(30, 120), det: {persona: OPER[maq][1], motivo_ausencia: ['Falta', 'Permiso', 'Vacante sin cubrir'][entre(0, 2)]}};
            if(i === 0) t.merma.m_arranque = {cant: entre(80, 200)};
            if(azar() < .5) t.merma.m_rayas = {cant: entre(20, 150)};
          });
          // Metros: a la velocidad objetivo de la máquina, con variación
          let calc = calcularReporte(d, id);
          const objVel = calc.turno.objVel || 100;
          Object.entries(d.tramos).forEach(([k, t]) => {
            const c = calc.porTramo[k] || {}, corre = Math.max(30, (c.M || 0) - (c.P || 0));
            t.cantidad = Math.round(corre * objVel * (0.72 + azar() * 0.33) / 10) * 10;
          });
          calc = calcularReporte(d, id);
          if(calc.fuera.length){
            const tipo = ['velocidad_ideal', 'sin_auxiliar', 'falla_mp', 'tintas_condiciones', 'grabados'][entre(0, 4)];
            const ids = calc.fuera.map(f => f.id);
            const causa = ids.includes('disp') ? 'cambios' : ids.includes('velocidad') ? 'productividad' : 'proceso';
            d.noCumplimiento = {indicadores: calc.fuera.map(f => ({id: f.id, nombre: f.nombre, valor: f.valor, objetivo: f.objetivo})),
              causaSugerida: null, causaPrincipal: causa,
              sucesos: [{tipo, tipoNombre: nombreSuceso(tipo), comentario: 'Ejemplo: así quedó explicado lo que pasó en el turno para la prueba.', indicadores: ids}],
              explicacion: nombreSuceso(tipo) + ': ejemplo', en: Date.now(), porNomina: sup[0], porNombre: sup[1]};
          }
          // Lo mismo que hace guardar('cerrado'), sin la pantalla
          const x = limpiarParaGuardar(d);
          x.estado = 'cerrado'; x.actualizado = Date.now(); x.cerradoEn = Date.now();
          const cierra = partido ? SUP.n : sup;
          x.cerradoPor = {nomina: cierra[0], nombre: cierra[1]};
          x.supervisores = {};
          Object.values(x.tramos).forEach(t => { x.supervisores['n' + t.porNomina] = {nomina: t.porNomina, nombre: t.porNombre, en: Date.now()}; });
          const c2 = calcularReporte(x, id);
          x.ind = JSON.parse(JSON.stringify(Object.assign({}, c2.turno, {porTramo: undefined})));
          x.obj = c2.obj ? JSON.parse(JSON.stringify(c2.obj)) : null;
          Object.entries(x.tramos).forEach(([tid, t]) => { const c = c2.porTramo[tid]; if(!c) return;
            t.ind = JSON.parse(JSON.stringify({vel: c.vel, disp: c.disp, prod: c.prod, mermaPct: c.mermaPct, cumplimiento: c.cumplimiento,
              cambio: c.cambio, arrDesc: c.arrDesc, objVel: c.objVel, objDisp: c.objDisp, objProd: c.objProd, objMerma: c.objMerma, noImp: c.X || null})); });
          await R('').update(armarEscritura(id, mes, x, null, c2));
          escritos++;
        }
      }
    }
    // Turnos no trabajados de ejemplo
    const nt = (fecha, maq, turno, causa, det) => R(`noTrabajados/${fecha.slice(0, 7)}/${fecha}_${maq}_${turno}`).set(Object.assign({
      area: CAT.maquinas[maq].area, maquina: maq, fecha, turno, causa, porNomina: '2432', porNombre: 'LOPEZ RUIZ SAMUEL', en: Date.now(), limite: limiteDe(fecha)}, det ? {det} : {}));
    await nt('2026-12-15', 'RT5', 3, 'falta_personal', {persona_cubrir: '603'});
    await nt('2026-12-17', 'FL4', 3, 'sin_programa');
    return {escritos};
  }, {PADRON});
  await espera(p, 400);
  const arbol = await p.evaluate(() => window.__arbol());
  console.log('reportes de ejemplo:', res.escritos, '· errores:', p.errores.length ? p.errores : 'ninguno');
  await b.close();

  // ── La página ──
  let html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  const falso = fs.readFileSync(path.join(RAIZ, 'pruebas', 'simulador-reglas.js'), 'utf8') + '\n' + fs.readFileSync(path.join(RAIZ, 'pruebas', 'firebase-falso.js'), 'utf8');
  const reglas = require('./reglas.js');
  const datos = {padron: PADRON, claves: CLAVES, usuarios: USUARIOS, reglas, prod: arbol.prod, manto: MANTO, reglasManto: REGLAS_MANTO,
    calidad: CALIDAD, reglasCalidad: REGLAS_CALIDAD};
  const json = JSON.stringify(datos).replace(/</g, '\\u003c');
  const arranque = fs.readFileSync(path.join(__dirname, 'demo-arranque.js'), 'utf8');
  const barra = fs.readFileSync(path.join(__dirname, 'demo-barra.html'), 'utf8');
  // Con función, para que los «$» del código no se tomen como patrones de reemplazo
  const sustituir = (o, n) => { if(!html.includes(o)) throw new Error('No encontré: ' + o.slice(0, 80)); html = html.replace(o, () => n); };
  sustituir('<head>', `<head>\n<script id="demo-datos" type="application/json">${json}</script>\n<script>${arranque}</script>`);
  ['firebase-app-compat', 'firebase-auth-compat', 'firebase-firestore-compat', 'firebase-database-compat'].forEach((n, i) => {
    const tag = `<script src="https://www.gstatic.com/firebasejs/10.12.0/${n}.js"></script>`;
    sustituir(tag, i === 0 ? `<script>/* Firebase simulado (versión de prueba) */\n${falso}\n</script>` : '');
  });
  html = html.replace(/<link rel="preconnect" href="https:\/\/fonts\.g[^>]*>\n?/g, '').replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>\n?/, '');
  sustituir("navigator.serviceWorker.register('sw.js')", "Promise.reject('versión de prueba')");
  sustituir('<title>', '<title>PRUEBA · ');
  html = html.replace(/<body([^>]*)>/, (m) => m + '\n' + barra);
  fs.mkdirSync(path.dirname(SALIDA), {recursive: true});
  fs.writeFileSync(SALIDA, html);
  console.log('listo:', SALIDA, (fs.statSync(SALIDA).size / 1048576).toFixed(2) + ' MB');
})().catch(e => { console.error(e); process.exit(1); });
