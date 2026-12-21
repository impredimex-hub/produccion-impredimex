// Genera database.rules.json (SPEC-017). Las reglas de Realtime Database no
// tienen funciones; aquí se arman una vez para que las condiciones repetidas
// sean idénticas en todos lados.
//
//   node herramientas/reglas.js > database.rules.json
//
const SEMANA = 7 * 86400000;
// SPEC-012 (v1.18.0): el límite que pone el supervisor es, a lo más, 4 días
// adelante: lo del sábado vence el lunes a las 23:59 y un sábado se puede
// marcar como no trabajado desde el viernes.
const PLAZO_MAX = 4 * 86400000;
// Credencial de esta app, emitida hace menos de 7 días (como en Mantenimiento):
// una baja en RRHH deja sin acceso a más tardar una semana después.
const V = `auth != null && auth.token.app === 'produccion' && auth.token.emitida * 1000 > now - ${SEMANA}`;
const ADMIN = `(${V} && auth.token.rol === 'ADMIN')`;
const SUP = `(${V} && auth.token.rol === 'SUPERVISOR')`;
const ESCRIBE = `(${ADMIN} || ${SUP})`;
const YO = `auth.token.nomina`;
const PROD = `newData.parent().parent().parent()`;        // desde <colección>/$mes/$id
const REP_NUEVO = `${PROD}.child('reportes/' + $mes + '/' + $id)`;
// SPEC-022 (v1.20.0): quien continúa el turno de otro supervisor se anota en supervisores/n<nómina>
const ANOTADO = r => `${r}.child('supervisores/n' + ${YO}).exists()`;

const reglas = {
  rules: {
    '.read': false,
    '.write': false,
    // La lectura se da nodo por nodo (no en prod/) porque en Realtime Database
    // un permiso dado arriba no se puede quitar abajo, y los anulados solo los
    // lee el administrador.
    prod: {

      // R1: catálogos, solo el administrador
      catalogos: { '.read': V, '.write': ADMIN },
      importaciones: { '.read': V, '.write': ADMIN },
      respaldo: { '.read': V },

      // «¿Qué falló?» se va llenando con la captura: se agrega, no se cambia
      componentes: { '.read': V, $maq: { $id: {
        '.write': `${ADMIN} || (${SUP} && !data.exists() && newData.child('porNomina').val() === ${YO})`
      } } },

      // SPEC-006, SPEC-012: el supervisor crea su reporte y lo modifica hasta su
      // límite mientras está en borrador; cerrado, solo el administrador lo corrige
      reportes: { '.read': V, $mes: { $id: {
        '.write': `${ADMIN} || (${SUP} && (` +
          `(!data.exists() && newData.child('supervisorNomina').val() === ${YO} && newData.child('origen').val() === 'app'` +
          ` && newData.child('limite').isNumber() && newData.child('limite').val() <= now + ${PLAZO_MAX})` +
          ` || (data.exists() && data.child('supervisorNomina').val() === ${YO} && data.child('origen').val() === 'app'` +
          ` && data.child('estado').val() === 'borrador' && data.child('limite').val() > now && !data.child('anulado').exists()` +
          ` && newData.exists() && newData.child('limite').val() === data.child('limite').val()` +
          ` && newData.child('supervisorNomina').val() === ${YO} && newData.child('origen').val() === 'app'` +
          ` && !newData.child('anulado').exists())` +
          // SPEC-022 (v1.20.0): otro supervisor continúa el borrador (jornadas de 12 h). No cambia
          // quién lo abrió ni el plazo, se anota, y no toca uno reabierto para su supervisor.
          ` || (data.exists() && data.child('origen').val() === 'app' && data.child('estado').val() === 'borrador'` +
          ` && data.child('limite').val() > now && !data.child('anulado').exists() && !data.child('reabierto').exists()` +
          ` && newData.exists() && newData.child('limite').val() === data.child('limite').val()` +
          ` && newData.child('supervisorNomina').val() === data.child('supervisorNomina').val() && newData.child('origen').val() === 'app'` +
          ` && ${ANOTADO('newData')} && !newData.child('anulado').exists() && !newData.child('reabierto').exists())` +
          // SPEC-004 (v1.15.0): borra su borrador para pasarlo a otro turno
          ` || (data.exists() && !newData.exists() && data.child('supervisorNomina').val() === ${YO} && data.child('origen').val() === 'app'` +
          ` && data.child('estado').val() === 'borrador' && data.child('limite').val() > now && !data.child('anulado').exists())))`,
        '.validate': `newData.hasChildren(['area', 'maquina', 'fecha', 'turno', 'estado', 'tramos'])` +
          ` && newData.child('fecha').isString() && newData.child('fecha').val().beginsWith($mes)` +
          ` && $id === newData.child('fecha').val() + '_' + newData.child('maquina').val() + '_' + newData.child('turno').val()` +
          ` && (newData.child('estado').val() === 'borrador' || newData.child('estado').val() === 'cerrado')`
      } } },

      // SPEC-012: anular mueve el reporte aquí; solo el administrador escribe y lee
      anulados: { '.read': ADMIN, '.write': ADMIN },

      // SPEC-018: el resumen se escribe junto con su reporte
      resumen: { '.read': V, $mes: { $id: {
        '.write': `${ADMIN} || (${SUP} && (${REP_NUEVO}.child('supervisorNomina').val() === ${YO}` +
          ` || (${ANOTADO(REP_NUEVO)} && !${REP_NUEVO}.child('reabierto').exists()))` +
          ` && ${REP_NUEVO}.child('origen').val() === 'app' && ${REP_NUEVO}.child('limite').val() > now` +
          ` && root.child('prod/reportes/' + $mes + '/' + $id + '/estado').val() !== 'cerrado'` +
          ` && !${REP_NUEVO}.child('anulado').exists() && newData.exists() && !newData.child('anulado').exists())` +
          // SPEC-004 (v1.15.0): se borra junto con su borrador
          ` || (${SUP} && !newData.exists() && !${REP_NUEVO}.exists()` +
          ` && root.child('prod/reportes/' + $mes + '/' + $id + '/supervisorNomina').val() === ${YO}` +
          ` && root.child('prod/reportes/' + $mes + '/' + $id + '/origen').val() === 'app'` +
          ` && root.child('prod/reportes/' + $mes + '/' + $id + '/estado').val() === 'borrador'` +
          ` && root.child('prod/reportes/' + $mes + '/' + $id + '/limite').val() > now` +
          ` && !root.child('prod/reportes/' + $mes + '/' + $id + '/anulado').exists())`
      } } },

      // SPEC-008: acumulados de la OP
      ops: { '.read': V, $op: { t: { $e: { '.write': ESCRIBE } } } },

      // SPEC-010: turnos no trabajados
      noTrabajados: { '.read': V, $mes: { $id: {
        '.write': `${ADMIN} || (${SUP} && (` +
          `(!data.exists() && newData.child('porNomina').val() === ${YO} && newData.child('limite').val() <= now + ${PLAZO_MAX})` +
          ` || (data.exists() && data.child('porNomina').val() === ${YO} && data.child('limite').val() > now` +
          ` && (!newData.exists() || (newData.child('porNomina').val() === ${YO} && newData.child('limite').val() === data.child('limite').val())))` +
          // capturar el reporte de un turno marcado como no trabajado quita la marca
          ` || (data.exists() && !newData.exists() && ${REP_NUEVO}.child('supervisorNomina').val() === ${YO})))`,
        '.validate': `newData.hasChildren(['causa', 'fecha', 'maquina', 'turno', 'porNomina', 'limite'])`
      } } },

      // SPEC-011: la acción la cierra quien la propuso o un administrador
      acciones: { '.read': V, $id: {
        '.write': `${ADMIN} || (${SUP} && newData.exists() && (` +
          `(!data.exists() && newData.child('creadaPorNomina').val() === ${YO})` +
          ` || (data.exists() && data.child('creadaPorNomina').val() === ${YO} && newData.child('creadaPorNomina').val() === ${YO})))`,
        '.validate': `newData.hasChildren(['que', 'estado', 'creadaPorNomina'])`
      } }
    }
  }
};
if(require.main === module) process.stdout.write(JSON.stringify(reglas, null, 2) + '\n');
module.exports = reglas;
