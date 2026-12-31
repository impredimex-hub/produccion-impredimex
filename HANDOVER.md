# HANDOVER — Producción

Guía técnica para quien mantenga la aplicación.

**Versión de la aplicación:** 1.24.10
**Última actualización de este documento:** 29 de diciembre de 2026
**Desarrollo original:** Victor Moreno

---

## Antes de modificar nada

1. Lee este documento completo
2. Lee [`README.md`](./README.md)
3. Lee en [`SPECS.md`](./SPECS.md) las reglas transversales R1 a R7, SPEC-006,
   SPEC-008, SPEC-017, SPEC-021 (la captura en tres pasos) y SPEC-022 (jornadas de
   12 horas, tiempo sin OP y dónde se pierde la productividad), y los anexos A y B
4. Revisa las últimas entradas de [`CHANGELOG.md`](./CHANGELOG.md)

La aplicación es parte de una suite. **Cualquier cambio que toque inicio de
sesión, permisos o personal afecta también a RRHH, EPP, Ingeniería de
Procesos, Control de Procesos y Mantenimiento.**

---

## Servicios externos

Ninguna credencial vive en este repositorio.

| Servicio | Qué contiene |
|---|---|
| GitHub `impredimex-hub` | Código y hospedaje (GitHub Pages) |
| Firebase `impredimex-suite` | Inicio de sesión y padrón de personal de toda la suite |
| Firebase `impredimex-produccion` | Realtime Database con los datos de esta app. Cuenta de Google: `impredimexys@gmail.com` |
| Firebase `impredimex-mantoapp` | **Solo lectura:** el catálogo de máquinas de Mantenimiento (`manto_db/maquinas`). De ahí salen las máquinas de Producción |
| Firebase `impredimex-procesos` | **Solo lectura:** la galería de etiquetas de Control de Procesos (`cal/etiquetas`), con sesión anónima |
| Cloudflare, worker `mantoapp-push` | Ventanilla de credenciales (`/credencial`). Su código vive en el repositorio de Mantenimiento (`worker/worker.js`) |

---

## Identificadores y direcciones

**GitHub**
- Repositorio: https://github.com/impredimex-hub/produccion-impredimex
- Aplicación: https://impredimex-hub.github.io/produccion-impredimex/
- Rama publicada: `main`, carpeta raíz

**Firebase — datos de esta app**
- Proyecto: `impredimex-produccion` (plan Spark)
- Realtime Database: `https://impredimex-produccion-default-rtdb.firebaseio.com`,
  nodo raíz `prod`
- Authentication: **sin proveedores habilitados**. La app entra con un custom
  token que firma el worker. No se habilita el acceso anónimo.

**Firebase — suite**
- Proyecto: `impredimex-suite`, colección `colaboradores`, clave `roles.produccion`

---

## Cómo entra la gente (SPEC-001, SPEC-017)

```
Sesión de la suite (la misma del portal)
   ↓  POST https://mantoapp-push…workers.dev/credencial {idToken, app: 'produccion'}
Worker: verifica la sesión, lee colaboradores/<nómina>:
   ACTIVO y con 'produccion' en apps → firma con SA_PRODUCCION
   claims: app, nomina, rol (ADMIN | SUPERVISOR | CONSULTA; sin papel, CONSULTA), emitida
   ↓
signInWithCustomToken en impredimex-produccion
   ↓
database.rules.json: auth.token.app, .nomina, .rol, .emitida (vale 7 días)
```

El acceso y el papel se dan en **RRHH → Directorio → llave → Producción**.

**Qué ve cada supervisor** (v1.13.0, SPEC-002). Sale del campo
`departamento` del Directorio, que la app lee al entrar:
- ACONDICIONADO ve refilado, pegado, revisado, corte y DEP2.
- OPERACIONES ve digital, flexo, roto, laminado y DEP1.
- Cualquier otro departamento, o vacío, ve todo.

Administrador y Consulta ven todo. Qué máquina es de qué departamento se
cambia en Catálogos → Áreas y Catálogos → Máquinas (columna «La ve»).

Es un filtro de la app, no de las reglas: la credencial no trae el
departamento. Si un supervisor ve de más o de menos, revisa primero su
departamento en RRHH.

**Catálogo de máquinas.** Con la misma sesión, la app pide una segunda
credencial `{idToken, app: 'produccion', base: 'manto'}`; el worker la firma
con `SA_MANTOAPP` y las reglas de Mantenimiento solo le dejan leer
`manto_db/maquinas`. Si falla, la app sigue con la última lista guardada en el
equipo y lo avisa arriba.

**Etiquetas.** Se leen de una en una, con sesión anónima en
`impredimex-procesos`, igual que Calidad. Si falla, el supervisor elige el
tipo a mano y el reporte se guarda igual.

**Acondicionado** (v1.10.0, SPEC-020). En una base que ya tiene catálogos:
Catálogos → Áreas → **Cargar catálogo de acondicionado** (no pisa lo editado),
revisar los objetivos de REF1 a COR3 en Máquinas, activar cada área en Áreas y
dar papel Supervisor en RRHH a quien la captura. Las 15 máquinas deben existir
en Mantenimiento con familia Refilado, Pegado, Revisión o Corte. No hay que
publicar reglas.

Para traer el histórico (v1.11.0): con el catálogo cargado, Catálogos →
Importar histórico con «Captura acondicionado 2026.xlsx». Si el catálogo se
cargó con la v1.10.0, conviene volver a dar «Cargar catálogo de
acondicionado» para que tome las columnas nuevas; la importación las conoce
de todos modos.

**Rechazos de Calidad** (v1.9.0). El tablero lee `cal/merma2` (Merma →
«Rechazos registrados») con esa misma sesión anónima, por mes. Solo lectura;
no hace falta cambiar reglas en ninguna base. Si falla, el tablero sigue y
la tarjeta lo dice. Una máquina que en Calidad tiene otra clave (OMEGA,
XEIKON…) se liga en Catálogos → Máquinas → «Claves del Excel y de Calidad».

---

## Puesta en marcha (una sola vez)

En este orden; cada paso deja todo funcionando:

1. **Cuenta de servicio.** Firebase → `impredimex-produccion` → Configuración
   → Cuentas de servicio → **Generar nueva clave privada**. Se descarga un JSON.
2. **Worker.** Cloudflare → Workers & Pages → `mantoapp-push`:
   - **Edit code**: pegar el `worker/worker.js` vigente del repositorio de
     Mantenimiento (desde la 2.20.1 acepta `app: 'produccion'` y
     `base: 'manto'`) y Deploy.
   - **Settings → Variables and Secrets → Add**: tipo *Secret*, nombre
     `SA_PRODUCCION`, valor: el contenido completo del JSON. Deploy.
   - Borrar el JSON descargado de la computadora.
3. **Reglas.** Firebase → Realtime Database → Reglas: pegar
   `database.rules.json` → revisar en el simulador de la consola → Publicar.
   Y en `impredimex-mantoapp`, publicar el `database.rules.json` de
   Mantenimiento 2.20.1 o posterior (deja a Producción leer las máquinas).
4. **GitHub Pages.** Repositorio → Settings → Pages → Deploy from a branch,
   `main`, `/ (root)`.
5. **Acceso.** En RRHH, darse **Administrador** en Producción.
6. **Catálogos.** Entrar a la app → Catálogos → **Cargar catálogos iniciales**.
   Después: Máquinas (revisar que cada familia de Mantenimiento tenga su
   área), Turnos esperados (qué turnos corre cada máquina), e Importar
   histórico (2024, 2025, 2026). Las máquinas y las etiquetas no se cargan:
   se leen de Mantenimiento y de Calidad.
7. **Supervisores.** En RRHH, papel **Supervisor** a quienes capturan y
   **Consulta** a quienes solo revisan.

---

## Estructura del código

Un solo `index.html`, sin compilación, con tres bloques de script:

| Bloque | Qué contiene |
|---|---|
| `<script id="js-calculo">` | `Calculo`: las fórmulas del Excel (Anexo B). Funciones puras; las pruebas lo cargan sin navegador |
| `<script id="js-semilla">` | `SEMILLA` (Anexo C) y `DETALLES` (los campos de detalle que puede pedir un concepto) |
| `<script id="js-app">` | La app: acceso, captura, pendientes, reportes, acciones, catálogos, Excel |

Los comentarios citan la spec que implementa cada parte (`SPEC-0XX`).

La librería de Excel (`xlsx-js-style`) se carga solo al importar o exportar. La de gráficas (Chart.js 4.4.7, de jsDelivr) se carga solo al abrir el
Tablero; si no carga, el tablero avisa y muestra tarjetas y tablas.

---

## Cómo se publica un cambio

1. Actualizar primero `SPECS.md` (SDD).
2. Cambiar `index.html`.
3. Subir la versión en tres lugares iguales: `VERSION` en `index.html`, `CACHE`
   en `sw.js` (`produccion-vX.Y.Z`) y la entrada nueva de `CHANGELOG.md`.
4. Correr las pruebas (abajo).
5. Commit a `main`. GitHub Pages publica en uno o dos minutos.

Si cambian las reglas: editar `herramientas/reglas.js`, regenerar
`node herramientas/reglas.js > database.rules.json`, correr
`node pruebas/reglas.test.js` y publicarlas en la consola.

---

## Pruebas

| Archivo | Qué prueba | Cómo |
|---|---|---|
| `pruebas/calculo.test.js` | Fórmulas contra casos del Excel; las reglas de la empresa (tiempo disponible, cambio hasta su objetivo, productividad en el cumplimiento); con `EXCEL_JSON`, renglón por renglón contra un Excel real | `node pruebas/calculo.test.js` |
| `pruebas/reglas.test.js` | `database.rules.json` con un simulador de reglas, incluido el turno que continúa otro supervisor (99 casos por papel) | `node pruebas/reglas.test.js` |
| `pruebas/app.test.js` | La app en Chromium con Firebase simulado y las reglas reales: acceso, captura en tres pasos (Turnos por capturar, OP guardadas, ventana de conceptos, sucesos), explicación, correcciones, pendientes, consulta, catálogos, máquinas de Mantenimiento y etiquetas de Calidad (también caídos), anular, exportar, teléfono, nómina del operador, hojas SUCESOS (con la OP) y TIEMPO SIN OP, la pregunta de merma en 0, el turno no trabajado desde Captura (203 casos) | `NODE_PATH=$(npm root -g) node pruebas/app.test.js` |
| `pruebas/captura.test.js` | Captura en tres pasos (SPEC-021): Turnos por capturar (un turno a la vez, turno y fecha que se tocan, estados, plazo, «Otra máquina», LAM1 y DEP1 programadas una sola vez), análisis a medias en el borrador, quitar sucesos, casillas discretas, lo escrito mientras se envía, turno en objetivo, explicación de antes como primer suceso, catálogo de tipos de suceso y hoja SUCESOS, el plazo que no cuenta el domingo y reabrir un turno cerrado para su supervisor (74 casos) | `NODE_PATH=$(npm root -g) node pruebas/captura.test.js` |
| `pruebas/tablero.test.js` | Suma de indicadores del tablero (contra el reporte de un turno, resúmenes viejos, ponderación, periodos) y la pantalla: tarjetas, gráficas, filtros, papeles con las reglas reales, sin librería de gráficas, teléfono, cómo se calcula cada indicador, objetivo de productividad de 95%, tiempo disponible, filtro de operador, metros producidos, reporte del operador en hoja carta y desglose por operador de lo guardado antes sin cobertura ni columna «Debajo», metros producidos de inicio supervisores con «Mi reporte», gráficas de merma y cambio y firma de enterado, tarjetas en un bloque, sin «cumple» ni productividad, paro y acciones, las cuentas de «¿Dónde se pierde la productividad?» y de la capacidad (155 casos) | `NODE_PATH=$(npm root -g) node pruebas/tablero.test.js` |
| `pruebas/capacidad.test.js` | Tablero → Capacidad (v1.21.0): el selector junto a «Tablero de indicadores», los filtros que esconde, por semana (todas las del año), mes y año (promedio por periodo trabajado, mejor, último, por turno), el periodo en curso más claro, solo turnos cerrados, el dato de cada barra, filtro de área, tabla, «Hasta» en el pasado, «Desde» opcional (semana y mes, más de 12 meses, después de «Hasta», quitarlo), regreso al tablero y teléfono (32 casos) | `NODE_PATH=$(npm root -g) node pruebas/capacidad.test.js` |
| `pruebas/jornada12.test.js` | Jornadas de 12 horas (SPEC-022): tiempo del turno sin OP (barra, causas, «Llegó tarde», disponibilidad, la pregunta al cerrar: sí/no/cancelar, resumen y detalle), el caso 2 completo (el de día lo deja desde las 18:00 y el de noche lo continúa y lo cierra; v1.22.0), «Mi jornada» (de día y de noche, la recuerda, horario de su parte), el turno que continúa otro supervisor con las reglas reales (Continuar, OP del otro cerrada, «Sigue la OP de…», quién capturó y quién cerró), uno reabierto que no se toca y la tarjeta del tablero (69 casos; desde la v1.23.0 el rato sin OP se pregunta al dar «Siguiente» y «Lo captura otro supervisor» se elige ahí) | `NODE_PATH=$(npm root -g) node pruebas/jornada12.test.js` |
| `pruebas/analisis-op.test.js` | Captura v1.23.0: pestañas de indicadores por OP, «¿Por qué no se cumplió?» por OP (pestañas, qué falta por OP, causa del turno, borrador, detalle, cierre y Excel), turno que cumple con una OP debajo, «Turno completo» por el tiempo sin OP, el rato de en medio al dar «Siguiente», la ventana que no pierde lo capturado si se guarda abierta, Comedor 15/30/45, merma en 0, un borrador con el análisis de antes y la columna Cliente (52 casos) | `NODE_PATH=$(npm root -g) node pruebas/analisis-op.test.js` |
| `pruebas/acondicionado.test.js` | Acondicionado (SPEC-020): cumplimiento sin merma en kg, turnos de 12 horas, gramaje y metros por kg, piezas a metros, merma estimada, merma de otro proceso, propuesta de jornada, el sábado en Turnos por capturar, «Cargar catálogo de acondicionado» sin pisar lo editado, unidad de merma con fecha, materiales, tablero y el nombre de la cantidad en el Excel (56 casos) | `NODE_PATH=$(npm root -g) node pruebas/acondicionado.test.js` |
| `pruebas/quitar-op.test.js` | Quitar una OP de un turno cerrado desde el detalle (v1.24.9): el botón por OP, motivo y cancelar, recálculo de indicadores y resumen, acumulado de OP borrado, historial, una sola OP, turno de la app con explicación (pide «Corregir») y el supervisor no lo ve (15 casos) | `NODE_PATH=$(npm root -g) node pruebas/quitar-op.test.js` |
| `pruebas/supervisores-excel.test.js` | Nombres de supervisor de lo importado (v1.24.7): agrupar por nombre, nómina propuesta y sugerida, nómina que no está en el padrón, aplicar en reporte y resumen de todos los meses, lo de la app no se toca, la equivalencia, regresar a como venía, importar con la equivalencia, el Excel con nombre y nómina, y el nombre a mano sin nómina o con una que ya no está en el padrón (v1.24.8) (32 casos) | `NODE_PATH=$(npm root -g) node pruebas/supervisores-excel.test.js` |
| `pruebas/importar-horas.test.js` | Importación v1.24.4: hora estimada con los minutos del turno (turno sin horas, turno 3 que cruza la medianoche, OP antes y después de una con hora, solo inicio o solo fin, sin minutos), los mismos indicadores al abrir el reporte, «hora estimada» en el detalle, el cliente y el nombre de la etiqueta de la galería en el Excel (v1.24.5 y v1.24.6), tipo, Pzas producidas y Metros 2 de la galería (v1.24.10) y no duplica al reimportar (18 casos) | `NODE_PATH=$(npm root -g) node pruebas/importar-horas.test.js` |
| `pruebas/importar-acond.test.js` | Importación del Excel de acondicionado (SPEC-020): sin catálogo no importa, encabezados en otros renglones, máquinas mal escritas, avisos, jornada de 12 horas, columnas que se suman, BASE DE DATOS, merma de otro proceso, corte en metros, no duplica, Recalcular y Deshacer (22 casos; 27 con `EXCEL_ACOND`, el archivo real) | `NODE_PATH=$(npm root -g) node pruebas/importar-acond.test.js` |
| `pruebas/reportes.test.js` | La lista de Reportes (SPEC-012, v1.12.0): columna Operador (padrón, dos operadores, sin desglose de antes de la v1.7.0 que se arma y guarda el administrador), filtros de lista de Fecha, Supervisor, Operador y Causa principal que se acotan entre sí, «(vacías)» y «Sin explicar», «Quitar filtros», ordenar de mayor a menor y regresar al orden original, cambio de mes, anulados, «Ver reportes» del tablero, supervisor y teléfono, filtro de Máquina y orden por T de mayor a menor y de menor a mayor (v1.24.3) (58 casos) | `NODE_PATH=$(npm root -g) node pruebas/reportes.test.js` |
| `pruebas/departamentos.test.js` | Lo que ve cada supervisor según su departamento (SPEC-002): Acondicionado, Operaciones (escrito en minúsculas), sin departamento, Consulta y administrador; Captura, sin Pendientes (v1.24.0), Reportes, exportación, Tablero, rechazos de Calidad y Acciones; Catálogos cambia el departamento de un área y de una máquina, y solo guarda lo que se aparta de lo de inicio (46 casos) | `NODE_PATH=$(npm root -g) node pruebas/departamentos.test.js` |
| `pruebas/cambiar-turno.test.js` | Pasar el reporte a otro turno (SPEC-004): aviso de qué turno son las horas, «Pasar al turno», «Cambiar turno» a mano, el turno anterior queda libre (reporte, resumen y acumulado de la OP) con las reglas reales, destino ocupado, no trabajado, plazo, turno que no empieza, falla de envío, borrador sin enviar y la fecha del turno 3 (35 casos) | `NODE_PATH=$(npm root -g) node pruebas/cambiar-turno.test.js` |
| `pruebas/calidad.test.js` | Rechazos de Calidad en el tablero (SPEC-014): máquina que genera, nómina limpia, solo el rechazo, registros viejos de un solo defecto, máquinas que no son de Producción, tarjetas, tendencia, por máquina, filtros, reporte del operador y «Mi reporte», Calidad caída, consulta y cómo se calcula (35 casos) | `NODE_PATH=$(npm root -g) node pruebas/calidad.test.js` |
| `pruebas/indicadores.test.js` | Reglas de la empresa (SPEC-008): se activan al entrar el administrador a una base de antes, se prenden y apagan en Catálogos → Indicadores y en Conceptos, y el recálculo pone parejo lo guardado sin tocar lo capturado ni la merma ni los anulados (32 casos) | `NODE_PATH=$(npm root -g) node pruebas/indicadores.test.js` |
| `pruebas/deshacer.test.js` | Deshacer una importación con dos Excel armados en la prueba: solo se borra lo de ese archivo, lo de la app queda idéntico (reportes, resúmenes, acumulados de OP, no trabajados, acciones), se conservan los turnos tocados en la app, revisar y cancelar no borran, se recupera reimportando, cargas viejas sin meses (27 casos) | `NODE_PATH=$(npm root -g) node pruebas/deshacer.test.js` |
| `pruebas/importar.test.js` | Importación de 2025 y 2026 (con LAM → LAM1) y exportación con los Excel reales (15 casos). Usa copias con nombre sin acentos: con «ó» en la ruta, Playwright no carga el archivo y la prueba se queda esperando | `EXCEL_2025=… EXCEL_2026=… NODE_PATH=$(npm root -g) node pruebas/importar.test.js` |

Requieren Node 18+, Playwright con Chromium, `xlsx-js-style` y `chart.js@4.4.7` instalados. Los
Excel reales no se suben al repositorio (traen nombres de personas).

El simulador de reglas cubre lo que estas reglas usan, no todo el lenguaje de
Firebase. Por eso las reglas se revisan además en el simulador de la consola
antes de publicarlas.

---

## Datos y consumo

El modelo está en el Anexo A de `SPECS.md`. Lo esencial:

- Reportes por mes: `prod/reportes/<AAAA-MM>/<fecha>_<máquina>_<turno>`.
- Cada reporte cerrado actualiza en la misma escritura su resumen
  (`prod/resumen/…`), los acumulados de cada OP (`prod/ops/…`) y, si hubo
  falla, la lista de componentes de la máquina.
- La app nunca descarga el historial completo (R5). Turnos por capturar
  escucha los resúmenes del turno; Reportes lee los resúmenes de un mes; solo
  Exportar e Importar leen reportes completos, mes por mes.
- Con 2025 y 2026 importados la base pesa unos 17 MB. El plan gratuito da 1 GB
  de almacenamiento y 10 GB de descarga al mes.

---

## Problemas comunes

**«No se pudo abrir la base de Producción: Falta el secreto SA_PRODUCCION»** —
Falta el paso 2 de la puesta en marcha, o se borró el secreto.

**«…El servicio de credenciales respondió 400»** — El worker publicado es
anterior al 8 dic 2026 y no conoce `app: 'produccion'`. Pegar el
`worker/worker.js` vigente.

**«Tu cuenta no tiene acceso a Producción»** — Falta darle la app en RRHH.

**«Firebase negó el permiso» al anular** — Faltan publicar las reglas de la
versión instalada: pegar `database.rules.json` en impredimex-produccion →
Realtime Database → Reglas → Publicar. Cada versión que cambia reglas lo dice
en el CHANGELOG.

**«No se pudo leer el catálogo de máquinas de Mantenimiento»** — Si dice
«respondió 400», el worker publicado es anterior a Mantenimiento 2.20.1: pegar
el vigente. Si dice `permission_denied`, faltan publicar las reglas de
Mantenimiento 2.20.1. Mientras tanto la app usa la copia del equipo, si la hay.

**Una máquina no aparece para capturar** — Revisar en Mantenimiento que tenga
clave, familia y esté activa; en Producción, Catálogos → Máquinas: que su
familia tenga área, el área esté activa y no esté marcada «no se captura».
Después, «Volver a leer de Mantenimiento».

**Una etiqueta sale «no está en la galería»** — Darla de alta en Control de
Procesos. El reporte se puede cerrar eligiendo el tipo a mano.

**Un supervisor no puede corregir un reporte** — Ya está cerrado (desde la
v1.5.2 un turno cerrado queda bloqueado para el supervisor), pasó su plazo
(fin del día siguiente al turno; lo del sábado, el lunes) o lo reabrieron para otro supervisor. Lo corrige un
administrador, con motivo, o lo reabre para que su supervisor lo corrija (SPEC-012, v1.19.0).
Desde la v1.20.0 un supervisor sí puede continuar el borrador de otro (SPEC-022);
si dice «Firebase negó el permiso», faltan publicar las reglas de la v1.20.0.

**Versión de prueba (sin tocar la base real)** — `NODE_PATH=$(npm root -g) node herramientas/demo.js`
genera `demo/produccion-prueba.html`: la app de siempre con Firebase simulado (las reglas
reales), usuarios de prueba, hora simulada y reportes de ejemplo (7 al 20 de diciembre de
2026, hechos con las funciones de la app; de enero a noviembre solo resúmenes, para el
tablero y la capacidad). Lo capturado se guarda en ese navegador; «Borrar lo capturado»
regresa a los datos de ejemplo. Regenérala después de cada cambio. La carpeta `demo/`
no se sube al repositorio.

**«Siguiente: paros y merma» no avanza: «Falta decir por qué no trabajó…»** —
Hay un rato sin OP (SPEC-022, v1.23.0). Se elige la causa en el paso 1 o se
corrigen las horas de las OP. Un rato de menos de 10 minutos no se pregunta.

**El botón dice «Dejar el turno al otro supervisor»** — En el paso 1 se eligió
«Lo captura otro supervisor (turno de 12 horas)» para el inicio o el final del
turno (v1.23.0). Si fue por error, en el paso 1 se elige por qué estuvo parada
la máquina (o se corrigen las horas) y el botón vuelve a «Cerrar turno». Si ya
se dejó, se abre el turno, se captura lo que falta y se cierra.

**Un paro o una merma «no se agregaba» al dar «Agregar»** — Pasaba antes de la
v1.23.0 si el guardado automático llegaba con la ventana abierta. Ya no pasa;
lo capturado así antes se perdió y hay que volverlo a capturar.

**Un operador no aparece en el filtro del tablero** — No tiene turnos
cerrados en el periodo, área y máquina elegidos. Lo guardado antes de la
v1.7.0 se completa solo al abrir el tablero (SPEC-014).

**Los indicadores de turnos viejos no cuadran con los nuevos** — Cambiaron
las reglas, los objetivos o las marcas de los conceptos después de que se
guardaron. Catálogos → Indicadores → Recalcular, por meses (SPEC-008). No
cambia nada capturado.

**Un turno aparece «sin registro» y la máquina no corría ese turno** —
Ajustar Catálogos → Turnos esperados, o marcarlo como no trabajado con su
causa.

**La importación avisa renglones con error** — Corregir la fecha, la máquina o
el turno en el Excel y volver a importar el mismo archivo: lo que ya está se
salta. Si el Excel escribe una máquina distinto que Mantenimiento (LAM por
LAM1), agregarla en Catálogos → Máquinas → Claves del Excel.

**Después de publicar, un teléfono sigue con la versión anterior** — Cerrar la
app y abrirla dos veces. Si no, revisar que `CACHE` de `sw.js` haya subido.

---

## Cuentas y traspaso

El proyecto `impredimex-produccion` está en la cuenta de la suite
(`impredimexys@gmail.com`), no en una personal. El worker vive en la cuenta de
Cloudflare de Victor Moreno, igual que para Mantenimiento: su traspaso a TI
está en el plan de traspaso de cuentas de la suite.
