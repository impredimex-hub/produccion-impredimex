// Pruebas de database.rules.json con el simulador (SPEC-017).   node pruebas/reglas.test.js
const Sim = require('./simulador-reglas.js');
const reglas = require('../herramientas/reglas.js');
const fs = require('fs');
const publicado = JSON.parse(fs.readFileSync(__dirname + '/../database.rules.json', 'utf8'));
let fallas = 0, total = 0;
const ok = (c, m) => { total++; if(!c){ fallas++; console.log('FALLA ' + m); } else if(process.env.V) console.log('OK    ' + m); };
ok(JSON.stringify(publicado) === JSON.stringify(reglas), 'database.rules.json está al día con herramientas/reglas.js');

const s = new Sim(reglas);
const AHORA = Date.UTC(2026, 11, 8, 15, 0);
const tok = (rol, nomina, extra) => ({uid: 'n' + nomina, token: Object.assign({app: 'produccion', nomina, rol, emitida: Math.floor(AHORA / 1000) - 3600}, extra || {})});
const ADM = tok('ADMIN', '2058'), SUP = tok('SUPERVISOR', '1237'), SUP2 = tok('SUPERVISOR', '2432'), CON = tok('CONSULTA', '900');
const VIEJA = tok('SUPERVISOR', '1237', {emitida: Math.floor(AHORA / 1000) - 8 * 86400});
const MANTO = {uid: 'n1237', token: {app: 'manto', nomina: '1237', rol: 'supervisor', emitida: Math.floor(AHORA / 1000)}};
const LIM = Date.UTC(2026, 11, 10, 6);   // fin del día siguiente (hora de México)
const rep = (extra) => Object.assign({area: 'FLEXO', maquina: 'FL1', fecha: '2026-12-08', turno: 1, estado: 'borrador', origen: 'app',
  supervisorNomina: '1237', supervisorNombre: 'X', limite: LIM, tramos: {a: {creado: 1, op: '52001', cantidad: 100}}}, extra || {});
const R = 'prod/reportes/2026-12/2026-12-08_FL1_1', RS = 'prod/resumen/2026-12/2026-12-08_FL1_1';
const base = {prod: {catalogos: {maquinas: {FL1: {area: 'FLEXO'}}}}};
const conRep = (extra) => Sim.utiles.poner(Sim.utiles.copiar(base), Sim.utiles.partes(R), rep(extra));
const w = (arbol, esc, auth) => s.escribir(arbol, esc, auth, AHORA).ok;

// Lectura
ok(s.puedeLeer(base, 'prod/catalogos', CON, AHORA), 'consulta lee');
ok(!s.puedeLeer(base, 'prod/catalogos', null, AHORA), 'sin credencial no lee');
ok(!s.puedeLeer(base, 'prod/catalogos', MANTO, AHORA), 'la credencial de Mantenimiento no lee Producción');
ok(!s.puedeLeer(base, 'prod/catalogos', VIEJA, AHORA), 'credencial de más de 7 días no lee');
ok(!s.puedeLeer(base, '', ADM, AHORA), 'nadie lee la raíz');
for(const n of ['catalogos','importaciones','componentes','reportes','resumen','ops','noTrabajados','acciones'])
  ok(s.puedeLeer(base, 'prod/' + n, CON, AHORA), 'consulta lee ' + n);
ok(!s.puedeLeer(base, 'prod', ADM, AHORA), 'prod/ completo no se lee de un golpe');
// SPEC-012: anular mueve el reporte a anulados/; solo el administrador
ok(s.puedeLeer(base, 'prod/anulados/2026-12', ADM, AHORA), 'el administrador lee los anulados');
ok(!s.puedeLeer(base, 'prod/anulados/2026-12', SUP, AHORA) && !s.puedeLeer(base, 'prod/anulados', CON, AHORA), 'supervisor y consulta no leen los anulados');
ok(!w(base, {'prod/anulados/2026-12/x_1': {maquina: 'FL1'}}, SUP), 'el supervisor no escribe anulados');
{
  const mover = {[R]: null, [RS]: null, 'prod/ops/52001_FL1/t/2026-12-08_FL1_1_a': null,
    'prod/anulados/2026-12/2026-12-08_FL1_1_1765200000000': rep({anulado: {en: 1, porNomina: '2058', motivo: 'pruebas de trabajo'}})};
  ok(w(conRep(), mover, ADM), 'el administrador anula: mueve el reporte a anulados en un paso');
  ok(!w(conRep(), mover, SUP), 'el supervisor no anula');
  ok(!w(conRep({estado: 'cerrado'}), {[R]: null}, SUP), 'el supervisor no borra un reporte cerrado');
}

// Catálogos
ok(w(base, {'prod/catalogos/maquinas/FL1/nombre': 'Flexo 1'}, ADM), 'admin cambia catálogos');
ok(!w(base, {'prod/catalogos/maquinas/FL1/nombre': 'x'}, SUP), 'supervisor no cambia catálogos');
ok(!w(base, {'prod/etiquetas/30120': {n: 'x'}}, ADM), 'las etiquetas ya no viven aquí (son de Calidad)');

// Reporte: crear
ok(w(base, {[R]: rep(), [RS]: {estado: 'borrador'}}, SUP), 'supervisor crea su reporte con su resumen');
ok(!w(base, {[R]: rep({supervisorNomina: '2432'})}, SUP), 'supervisor no crea a nombre de otro');
ok(!w(base, {[R]: rep({origen: 'excel'})}, SUP), 'supervisor no crea un reporte con origen excel');
ok(!w(base, {[R]: rep({limite: AHORA + 10 * 86400000})}, SUP), 'supervisor no se da más plazo');
// v1.18.0: lo del sábado vence el lunes a las 23:59; el límite llega hasta 4 días adelante
ok(w(base, {[R]: rep({limite: AHORA + 4 * 86400000}), [RS]: {estado: 'borrador'}}, SUP), 'límite de hasta 4 días (el sábado, hasta el lunes)');
ok(!w(base, {[R]: rep({limite: AHORA + 4 * 86400000 + 3600000})}, SUP), 'ni una hora más de 4 días');
ok(!w(base, {[R]: rep()}, CON), 'consulta no captura');
ok(!w(base, {[R]: rep()}, VIEJA), 'credencial vencida no captura');
ok(!w(base, {'prod/reportes/2026-12/2026-12-08_FL2_1': rep()}, SUP), 'la clave debe coincidir con fecha, máquina y turno');
ok(!w(base, {'prod/reportes/2026-11/2026-12-08_FL1_1': rep()}, SUP), 'el mes de la ruta debe coincidir con la fecha');
ok(!w(base, {[R]: rep({estado: 'otro'})}, SUP), 'estado inválido');
ok(!w(base, {[R]: rep({tramos: null})}, SUP), 'reporte sin tramos');
ok(!w(base, {[RS]: {estado: 'cerrado'}}, SUP), 'resumen sin su reporte');

// Reporte: corregir
const a1 = conRep();
ok(w(a1, {[R]: rep({tramos: {a: {creado: 1, op: '52001', cantidad: 200}}}), [RS]: {estado: 'borrador'}}, SUP), 'supervisor modifica su borrador dentro del plazo');
ok(w(a1, {[R]: rep({estado: 'cerrado'}), [RS]: {estado: 'cerrado'}}, SUP), 'supervisor cierra su borrador');
ok(w(base, {[R]: rep({estado: 'cerrado'}), [RS]: {estado: 'cerrado'}}, SUP), 'supervisor cierra de un solo paso un reporte nuevo');
// SPEC-012 (v1.5.2): cerrado, el supervisor ya no lo modifica, ni dentro del plazo
const cerrado = Sim.utiles.poner(conRep({estado: 'cerrado'}), Sim.utiles.partes(RS), {estado: 'cerrado'});
ok(!w(cerrado, {[R]: rep({estado: 'cerrado', tramos: {a: {creado: 1, op: '52001', cantidad: 999}}}), [RS]: {estado: 'cerrado'}}, SUP), 'cerrado: el supervisor no lo corrige aunque esté en plazo');
ok(!w(cerrado, {[R + '/tramos/a/cantidad']: 999}, SUP), 'cerrado: ni un solo dato');
ok(!w(cerrado, {[R]: rep({estado: 'borrador'})}, SUP), 'cerrado: no lo regresa a borrador');
ok(!w(cerrado, {[RS]: {estado: 'cerrado', L: 999}}, SUP), 'cerrado: no cambia su resumen');
ok(w(cerrado, {[R]: rep({estado: 'cerrado', tramos: {a: {creado: 1, op: '52001', cantidad: 999}}, historial: {h: {motivo: 'metros mal'}}}), [RS]: {estado: 'cerrado', L: 999}}, ADM), 'cerrado: el administrador sí lo corrige');
ok(!w(a1, {[R]: rep({estado: 'cerrado', supervisorNomina: '2432'})}, SUP2), 'otro supervisor no lo corrige');
// SPEC-022 (v1.20.0): otro supervisor continúa el borrador (jornadas de 12 h)
{
  const anot = {n2432: {nomina: '2432', nombre: 'Y', en: 1}};
  const dos = {a: {creado: 1, op: '52001', cantidad: 100}, b: {creado: 2, op: '52001', cantidad: 50, porNomina: '2432'}};
  ok(w(a1, {[R]: rep({tramos: dos, supervisores: anot}), [RS]: {estado: 'borrador'}}, SUP2), 'otro supervisor continúa el borrador y su resumen, anotándose');
  ok(w(a1, {[R]: rep({estado: 'cerrado', tramos: dos, supervisores: anot}), [RS]: {estado: 'cerrado'}}, SUP2), 'quien lo continúa lo cierra');
  ok(!w(a1, {[R]: rep({tramos: dos})}, SUP2), 'sin anotarse no lo continúa');
  ok(!w(a1, {[R]: rep({tramos: dos, supervisores: anot}), [RS]: {estado: 'borrador'}}, CON), 'consulta no lo continúa');
  ok(!w(a1, {[R]: rep({supervisores: anot, supervisorNomina: '2432'})}, SUP2), 'no se queda con el reporte (no cambia quién lo abrió)');
  ok(!w(a1, {[R]: rep({supervisores: anot, limite: LIM + 86400000})}, SUP2), 'no se da más plazo');
  ok(!w(a1, {[R]: null, [RS]: null}, SUP2), 'no lo borra');
  ok(!w(conRep({limite: AHORA - 1000}), {[R]: rep({limite: AHORA - 1000, supervisores: anot})}, SUP2), 'fuera de plazo no lo continúa');
  ok(!w(conRep({estado: 'cerrado'}), {[R]: rep({estado: 'cerrado', supervisores: anot})}, SUP2), 'cerrado no lo continúa');
  const reab = conRep({reabierto: {en: 1, motivo: 'corregir metros'}});
  ok(!w(reab, {[R]: rep({reabierto: {en: 1, motivo: 'corregir metros'}, supervisores: anot})}, SUP2), 'uno reabierto es solo de su supervisor');
  ok(!w(reab, {[R]: rep({supervisores: anot})}, SUP2), 'ni quitándole la marca de reabierto');
  ok(w(reab, {[R]: rep({reabierto: {en: 1, motivo: 'corregir metros'}, tramos: dos})}, SUP), 'el suyo sí lo corrige');
  ok(!w(a1, {[RS]: {estado: 'borrador', L: 999}}, SUP2), 'el resumen solo, sin estar anotado en el reporte, no');
}
ok(!w(a1, {[R]: rep({limite: LIM + 86400000})}, SUP), 'no se cambia el límite');
ok(w(a1, {[R]: null}, SUP), 'supervisor borra su borrador dentro del plazo (SPEC-004: para pasarlo de turno)');
ok(!w(a1, {[R + '/anulado']: {motivo: 'x'}}, SUP), 'supervisor no anula');
ok(w(a1, {[R + '/anulado']: {motivo: 'x'}, [RS + '/anulado']: true}, ADM), 'admin anula');
const vencido = conRep({limite: AHORA - 1000});
ok(!w(vencido, {[R]: rep({limite: AHORA - 1000, estado: 'cerrado'})}, SUP), 'fuera de plazo el supervisor no corrige');
ok(w(vencido, {[R]: rep({limite: AHORA - 1000, estado: 'cerrado'})}, ADM), 'fuera de plazo el admin sí corrige');
const excel = conRep({origen: 'excel', supervisorNomina: '1237'});
ok(!w(excel, {[R]: rep({origen: 'excel'})}, SUP), 'supervisor no corrige lo importado');
ok(!w(base, {[R]: rep({origen: 'excel', supervisorNomina: null})}, SUP), 'supervisor no importa');
ok(w(base, {[R]: rep({origen: 'excel', supervisorNomina: null})}, ADM), 'admin importa');

// SPEC-004 (v1.15.0): pasar el borrador a otro turno
{
  const R2 = 'prod/reportes/2026-12/2026-12-08_FL1_2', RS2 = 'prod/resumen/2026-12/2026-12-08_FL1_2';
  const conRS = (extra) => Sim.utiles.poner(conRep(extra), Sim.utiles.partes(RS), {estado: (extra || {}).estado || 'borrador'});
  const pasar = {[R2]: rep({turno: 2}), [RS2]: {estado: 'borrador'}, [R]: null, [RS]: null,
    'prod/ops/52001_FL1/t/2026-12-08_FL1_1_a': null, 'prod/ops/52001_FL1/t/2026-12-08_FL1_2_a': {cant: 100}};
  ok(w(conRS(), pasar, SUP), 'el supervisor pasa su borrador a otro turno en un solo paso');
  ok(w(conRS(), {[R]: null, [RS]: null}, SUP), 'borra su borrador con su resumen');
  ok(!w(conRS(), {[RS]: null}, SUP), 'el resumen no se borra sin su reporte');
  ok(!w(conRS(), {[RS]: null, [R + '/tramos/a/cantidad']: 5}, SUP), 'ni dejando el reporte');
  ok(!w(conRS(), pasar, SUP2), 'otro supervisor no lo pasa ni lo borra');
  ok(!w(conRS({estado: 'cerrado'}), {[R]: null, [RS]: null}, SUP), 'un turno cerrado no se borra');
  ok(!w(conRS({limite: AHORA - 1000}), {[R]: null, [RS]: null}, SUP), 'fuera de plazo no se borra');
  ok(!w(conRS({origen: 'excel'}), {[R]: null, [RS]: null}, SUP), 'lo importado del Excel no se borra');
  ok(!w(conRS({anulado: {motivo: 'x'}}), {[R]: null, [RS]: null}, SUP), 'un anulado no se borra');
  ok(!w(conRS(), {[R]: null, [RS]: null}, CON), 'consulta no borra');
  ok(!w(conRS(), {[R]: null, [RS]: null}, VIEJA), 'credencial vencida no borra');
  ok(!w(conRS(), {[R2]: rep({turno: 2, limite: AHORA + 10 * 86400000}), [R]: null, [RS]: null}, SUP), 'al pasarlo no se da más plazo');
  const ocupado = Sim.utiles.poner(conRS(), Sim.utiles.partes(R2), rep({turno: 2, supervisorNomina: '2432'}));
  ok(!w(ocupado, pasar, SUP), 'no pisa el reporte de otro en el turno de destino');
}

// Ops y componentes
ok(w(base, {'prod/ops/52001_FL1/t/2026-12-08_FL1_1_a': {cant: 1}}, SUP), 'supervisor escribe acumulado de OP');
ok(!w(base, {'prod/ops/52001_FL1/t/x': {cant: 1}}, CON), 'consulta no escribe acumulado');
ok(w(base, {'prod/componentes/FL1/rodillo': {nombre: 'Rodillo', porNomina: '1237'}}, SUP), 'supervisor agrega componente');
const conComp = Sim.utiles.poner(Sim.utiles.copiar(base), ['prod', 'componentes', 'FL1', 'rodillo'], {nombre: 'Rodillo', porNomina: '1237'});
ok(!w(conComp, {'prod/componentes/FL1/rodillo': {nombre: 'Otro', porNomina: '1237'}}, SUP), 'supervisor no cambia un componente existente');

// No trabajados
const NT = 'prod/noTrabajados/2026-12/2026-12-08_FL1_1';
const nt = (extra) => Object.assign({causa: 'falta_personal', fecha: '2026-12-08', maquina: 'FL1', turno: 1, porNomina: '1237', limite: LIM}, extra || {});
ok(w(base, {[NT]: nt()}, SUP), 'supervisor marca no trabajado');
ok(w(base, {[NT]: nt({limite: AHORA + 4 * 86400000})}, SUP) && !w(base, {[NT]: nt({limite: AHORA + 5 * 86400000})}, SUP), 'el sábado se marca desde el viernes; más adelante, no');
ok(!w(base, {[NT]: nt({porNomina: '2432'})}, SUP), 'no a nombre de otro');
ok(!w(base, {[NT]: nt({causa: null})}, SUP), 'no trabajado sin causa');
const conNT = Sim.utiles.poner(Sim.utiles.copiar(base), Sim.utiles.partes(NT), nt({porNomina: '2432'}));
ok(!w(conNT, {[NT]: null}, SUP), 'supervisor no quita la marca de otro');
ok(w(conNT, {[NT]: null, [R]: rep(), [RS]: {estado: 'borrador'}}, SUP), 'capturar el reporte quita la marca de otro');
ok(w(conNT, {[NT]: null}, ADM), 'admin quita cualquier marca');

// Acciones
const AC = 'prod/acciones/-a1';
ok(w(base, {[AC]: {que: 'Revisar rodillo', estado: 'abierta', creadaPorNomina: '1237'}}, SUP), 'supervisor propone acción');
ok(!w(base, {[AC]: {que: 'x', estado: 'abierta', creadaPorNomina: '2432'}}, SUP), 'no a nombre de otro');
const conAC = Sim.utiles.poner(Sim.utiles.copiar(base), Sim.utiles.partes(AC), {que: 'Revisar', estado: 'abierta', creadaPorNomina: '2432'});
ok(!w(conAC, {[AC + '/estado']: 'cerrada'}, SUP), 'supervisor no cierra acción ajena');
ok(w(conAC, {[AC + '/estado']: 'cerrada', [AC + '/cierre']: {resultado: 'ok'}}, SUP2), 'quien la propuso la cierra');
ok(w(conAC, {[AC + '/estado']: 'cerrada'}, ADM), 'admin cierra cualquiera');
ok(!w(conAC, {[AC]: null}, SUP2), 'supervisor no borra acciones');
ok(!w(base, {[AC]: {que: 'x', estado: 'abierta', creadaPorNomina: '900'}}, CON), 'consulta no propone acciones');

console.log(`reglas: ${total - fallas} de ${total} bien`);
process.exit(fallas ? 1 : 0);
