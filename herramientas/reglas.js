// Genera database.rules.json (SPEC-017). Las reglas de Realtime Database no
// tienen funciones; aquí se arman una vez para que las condiciones repetidas
// sean idénticas en todos lados.
//
//   node herramientas/reglas.js > database.rules.json
//
const SEMANA = 7 * 86400000;
// Credencial de esta app, emitida hace menos de 7 días (como en Mantenimiento):
// una baja en RRHH deja sin acceso a más tardar una semana después.
const V = `auth != null && auth.token.app === 'produccion' && auth.token.emitida * 1000 > now - ${SEMANA}`;
const ADMIN = `(${V} && auth.token.rol === 'ADMIN')`;
const SUP = `(${V} && auth.token.rol === 'SUPERVISOR')`;
const ESCRIBE = `(${ADMIN} || ${SUP})`;
const YO = `auth.token.nomina`;
const PROD = `newData.parent().parent().parent()`;        // desde <colección>/$mes/$id
const REP_NUEVO = `${PROD}.child('reportes/' + $mes + '/' + $id)`;

const reglas = {
  rules: {
    '.read': false,
    '.write': false,
    prod: {
      '.read': V,

      // R1: catálogos, solo el administrador
      catalogos: { '.write': ADMIN },
      etiquetas: { '.write': ADMIN },
      etiquetasMeta: { '.write': ADMIN },
      importaciones: { '.write': ADMIN },

      // «¿Qué falló?» se va llenando con la captura: se agrega, no se cambia
      componentes: { $maq: { $id: {
        '.write': `${ADMIN} || (${SUP} && !data.exists() && newData.child('porNomina').val() === ${YO})`
      } } },

      // SPEC-006, SPEC-012: el supervisor crea su reporte y lo corrige hasta su límite
      reportes: { $mes: { $id: {
        '.write': `${ADMIN} || (${SUP} && (` +
          `(!data.exists() && newData.child('supervisorNomina').val() === ${YO} && newData.child('origen').val() === 'app'` +
          ` && newData.child('limite').isNumber() && newData.child('limite').val() <= now + 259200000)` +
          ` || (data.exists() && data.child('supervisorNomina').val() === ${YO} && data.child('origen').val() === 'app'` +
          ` && data.child('limite').val() > now && !data.child('anulado').exists()` +
          ` && newData.exists() && newData.child('limite').val() === data.child('limite').val()` +
          ` && newData.child('supervisorNomina').val() === ${YO} && newData.child('origen').val() === 'app'` +
          ` && !newData.child('anulado').exists())))`,
        '.validate': `newData.hasChildren(['area', 'maquina', 'fecha', 'turno', 'estado', 'tramos'])` +
          ` && newData.child('fecha').isString() && newData.child('fecha').val().beginsWith($mes)` +
          ` && $id === newData.child('fecha').val() + '_' + newData.child('maquina').val() + '_' + newData.child('turno').val()` +
          ` && (newData.child('estado').val() === 'borrador' || newData.child('estado').val() === 'cerrado')`
      } } },

      // SPEC-018: el resumen se escribe junto con su reporte
      resumen: { $mes: { $id: {
        '.write': `${ADMIN} || (${SUP} && ${REP_NUEVO}.child('supervisorNomina').val() === ${YO}` +
          ` && ${REP_NUEVO}.child('origen').val() === 'app' && ${REP_NUEVO}.child('limite').val() > now` +
          ` && !${REP_NUEVO}.child('anulado').exists() && newData.exists() && !newData.child('anulado').exists())`
      } } },

      // SPEC-008: acumulados de la OP
      ops: { $op: { t: { $e: { '.write': ESCRIBE } } } },

      // SPEC-010: turnos no trabajados
      noTrabajados: { $mes: { $id: {
        '.write': `${ADMIN} || (${SUP} && (` +
          `(!data.exists() && newData.child('porNomina').val() === ${YO} && newData.child('limite').val() <= now + 259200000)` +
          ` || (data.exists() && data.child('porNomina').val() === ${YO} && data.child('limite').val() > now` +
          ` && (!newData.exists() || (newData.child('porNomina').val() === ${YO} && newData.child('limite').val() === data.child('limite').val())))` +
          // capturar el reporte de un turno marcado como no trabajado quita la marca
          ` || (data.exists() && !newData.exists() && ${REP_NUEVO}.child('supervisorNomina').val() === ${YO})))`,
        '.validate': `newData.hasChildren(['causa', 'fecha', 'maquina', 'turno', 'porNomina', 'limite'])`
      } } },

      // SPEC-011: la acción la cierra quien la propuso o un administrador
      acciones: { $id: {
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
