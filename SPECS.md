# SPECS.md — Producción (produccion-impredimex)

## Especificaciones funcionales del sistema

Este documento es la **fuente de verdad** del comportamiento de la aplicación.
Cualquier cambio futuro debe partir de actualizar primero estas specs y luego
implementar el código.

**Versión vigente:** 1.22.0
**Fecha:** 21 de diciembre de 2026
**Metodología:** Spec-Driven Development (SDD)
**Estado del documento:** aprobado el 7 de diciembre de 2026. La versión
1.0.0 implementa todas las specs salvo SPEC-013 (en parte) y SPEC-014. La
1.1.0 (8 de diciembre de 2026) deja de duplicar catálogos de otras apps: las
máquinas salen de Mantenimiento y las etiquetas de Control de Procesos.

---

## Contexto

### Para qué existe

En 2026 el 55% de los pedidos de flexo y roto salió fuera de tiempo por causa
de planta. El *Diagnóstico de retrasos 2026* (1 de diciembre) lo explica con
los datos del Excel «Base de datos impresión captura», y deja varias causas
**por validar** porque el dato no existe:

- El Excel guarda **cuántos minutos** se perdieron en cada concepto, pero no
  **por qué**. «Falla mecánica: 90» no dice qué falló ni si hubo orden de
  trabajo; «Falta de MP: 120» no dice qué material ni qué pedido.
- En 2026, **1,382 renglones tienen tiempo en «Otro» y solo 62 traen
  comentario**: unas 790 horas sin causa. Solo 191 de 5,266 renglones (3.6%)
  tienen algún comentario.
- No se registra el **turno que no se trabajó** ni su causa. ROTO 6 cubrió 58%
  de sus turnos y el Excel no dice por qué faltó el resto.
- Nadie escribe **por qué no se cumplió el indicador** del turno, que es lo
  que se necesita para decidir acciones.

Esta aplicación reemplaza la captura del Excel y agrega lo que falta. Es la
acción 14 del plan («Mejorar la captura: registrar el turno no trabajado y su
causa, quitar "Otro" sin comentario y evitar doble captura»).

### Qué hace, en una línea

El supervisor captura en el teléfono o la computadora el reporte de cada
máquina en su turno —lo mismo que hoy pasa al Excel—, y la app le exige la
causa de cada paro, de cada metro de merma, de cada turno no trabajado y de
cada indicador que no se cumplió.

### Lugar en la suite

Sexta aplicación de la suite Impredimex. Comparte inicio de sesión y padrón
con las demás:

| Proyecto | Qué aporta |
|---|---|
| `impredimex-suite` | Autenticación (`<nómina>@impredimex.local`) y padrón `colaboradores` |
| `impredimex-produccion` | Realtime Database con los datos de esta app (proyecto nuevo) |
| `impredimex-mantoapp` | **Solo lectura:** el catálogo de máquinas (`manto_db/maquinas`), SPEC-003 |
| `impredimex-procesos` | **Solo lectura:** la galería de etiquetas de Control de Procesos (`cal/etiquetas`), SPEC-006 |

Los datos de esta app **no** van a la suite ni a otra app: el plan gratuito
da cuota por proyecto, y esta app va a crecer unos 7,000 renglones por año.
Lo que ya tiene dueño en otra app no se copia: se lee de ahí (R7).

- Identificador en `apps` y `roles`: **`produccion`**
- Repositorio: `impredimex-hub/produccion-impredimex`
- Dirección: `https://impredimex-hub.github.io/produccion-impredimex/`

### Forma

Un solo `index.html` sin compilación, igual que Mantenimiento y Control de
Procesos: se corrige desde GitHub web y se publica en uno o dos minutos. Un
`sw.js` con caché por versión (`produccion-vX.Y.Z`).

---

## Convenciones del documento

Cada spec sigue esta estructura:

- **Actor** — Quién ejecuta el flujo
- **Precondiciones** — Qué debe cumplirse antes de iniciar
- **Flujo principal** — Pasos exactos del comportamiento esperado
- **Postcondiciones** — Estado del sistema al terminar correctamente
- **Reglas de negocio** — Condiciones especiales y restricciones
- **Flujos alternativos** — Casos de error o rutas opcionales

Y lleva un **Estado**: `propuesta`, `implementado (vX.Y.Z)` o `pendiente`.

---

## Reglas transversales del proyecto

Valen para toda la aplicación. Quien vaya a tocar el código —persona o
asistente— debe leerlas antes que ninguna otra sección.

### R1 — Los catálogos son dato, no código

Áreas, objetivos, horarios, conceptos de paro y de merma, causas de no
cumplimiento y causas de turno no trabajado **viven en la base** y los edita
el administrador desde la app. Ninguna lista de máquinas ni de conceptos se
escribe en el código, salvo la **semilla** con que arranca la base vacía
(Anexo C).

Es lo que permite sumar Refilado, Pegado, Revisado y Corte en 2027 sin
publicar una versión nueva, y convertir lo que hoy cae en «Otro» en conceptos
propios (SPEC-013).

### R2 — El dato capturado no se ajusta

Lo que el supervisor graba es el registro original. **Ninguna corrección lo
reemplaza sin dejar rastro**: cada cambio guarda quién, cuándo, el valor
anterior y el motivo (SPEC-012). Los indicadores se calculan de lo capturado;
no se capturan ni se sobrescriben a mano.

Si un reporte para la dirección necesita otro criterio, se hace sobre el Excel
exportado; la base conserva lo que pasó.

### R3 — Ausencia equivale a «no»

Sin papel escrito en `roles.produccion` se entra como `CONSULTA`. Ningún
privilegio se concede por omisión.

### R4 — Las fechas `AAAA-MM-DD` se parten a mano

Nunca `new Date('2026-03-01')`: lo interpreta como UTC y en México se corre un
día. La fecha de un turno es la del día en que **empieza** (el tercer turno
que entra el lunes a las 21:30 es del lunes).

### R5 — Nunca se descarga el historial completo al abrir

La app abre escuchando solo lo que necesita (el día y el turno en curso). El
historial se lee por mes y bajo demanda, y el tablero usa resúmenes
(SPEC-018). Mantenimiento aprendió esto con una base de 460 KB que descargaba
353 MB por semana.

### R6 — Lo que el Excel calcula, la app lo calcula igual

Las fórmulas de los indicadores son las del Excel 2026 (Anexo B). Si se
decide cambiar una, se cambia aquí primero y se marca la versión desde la que
aplica, para que el histórico importado y lo nuevo sigan siendo comparables.

### R7 — Un catálogo, un dueño

Las máquinas son de Mantenimiento y las etiquetas de Control de Procesos.
Producción las **lee** de sus bases y no guarda copia en la suya: una máquina
nueva se da de alta una vez, en Mantenimiento, y una etiqueta nueva una vez,
en Calidad. Producción guarda solo lo suyo, por la misma clave: objetivos,
turnos esperados y si la máquina se captura aquí. Decisión del 8 de diciembre
de 2026.

---

# SPEC-001 — Acceso a la aplicación

**Estado:** implementado (v1.0.0)

### Actor
Cualquier persona del padrón con `produccion` en `apps`.

### Precondiciones
- Cuenta en Authentication de `impredimex-suite`.
- Ficha `colaboradores/<nómina>` con `estatus: ACTIVO` y `produccion` en
  `apps`.

### Flujo principal
1. Si ya hay sesión de la suite (portal u otra app), entra directo.
2. Si no, escribe nómina y clave; la app arma `<nómina>@impredimex.local`.
3. Lee su ficha: estatus, `apps` y `roles.produccion`.
4. Pide al worker su credencial de `impredimex-produccion` con su nómina y
   papel (SPEC-017) y entra con ella.
5. Muestra la pantalla de su papel.

### Postcondiciones
Sesión de la suite abierta, credencial de la base puesta, papel conocido.

### Reglas de negocio
- Sin `produccion` en `apps`: «Tu cuenta no tiene acceso a Producción».
- Dado de baja: no entra.
- El papel se toma al iniciar sesión; un cambio en RRHH surte efecto en el
  siguiente ingreso.
- Cerrar sesión cierra la de toda la suite y borra la copia local de los datos
  de este equipo.

### Flujos alternativos
- El worker no responde: «No se pudo abrir la base de Producción» con el
  motivo. No hay modo sin credencial.

---

# SPEC-002 — Papeles

**Estado:** implementado (v1.0.0)

### Papeles

| Valor en `roles.produccion` | Quién | Para qué |
|---|---|---|
| `ADMIN` | Gerencia de operaciones, jefatura de producción | Todo, más catálogos, objetivos, importación y correcciones fuera de plazo |
| `SUPERVISOR` | Supervisores de turno | Capturar sus reportes (hasta cerrarlos), registrar turnos no trabajados, explicar el no cumplimiento, proponer acciones |
| `CONSULTA` | Dirección, Ingeniería de Procesos, Calidad, Mantenimiento | Ver reportes, tablero y exportar |

### Matriz de permisos

| Qué | CONSULTA | SUPERVISOR | ADMIN |
|---|:-:|:-:|:-:|
| Ver reportes y pendientes | ✓ | ✓ | ✓ |
| Ver el tablero (SPEC-014) | ✓ | ✓ | ✓ |
| «Mi reporte»: su reporte como supervisor (SPEC-014) | ✓ | ✓ | |
| Exportar a Excel | ✓ | ✓ | ✓ |
| Capturar reporte de turno | | ✓ | ✓ |
| Registrar turno no trabajado | | ✓ | ✓ |
| Explicar no cumplimiento | | ✓ | ✓ |
| Crear y cerrar acciones | | ✓ | ✓ |
| Modificar su reporte en borrador, dentro del plazo (SPEC-012) | | ✓ | ✓ |
| Corregir un turno cerrado o fuera de plazo, con motivo | | | ✓ |
| Quitar una OP de un turno cerrado desde el detalle, con motivo (v1.24.9) | | | ✓ |
| Anular un reporte, con motivo | | | ✓ |
| Catálogos, objetivos, horarios y programación de turnos | | | ✓ |
| Revisar «Otro» y crear conceptos (SPEC-013) | | | ✓ |
| Importar el histórico | | | ✓ |

El supervisor ve y captura solo las máquinas de su departamento (v1.13.0,
abajo).

### Reglas de negocio
- El papel se asigna en **RRHH → Directorio → llave → Producción**. Hay que
  agregar la app al catálogo `APPS_SUITE` de RRHH (`utils/accesosSuite.ts`)
  con estos tres valores, en mayúsculas, y `porOmision: 'CONSULTA'`.
- Desde la v1.13.0, lo que ve un supervisor depende de su departamento en el
  padrón (abajo). La persona no se lista en el código: sale del Directorio.

### Lo que ve cada supervisor (v1.13.0)

Decisión del 14 de diciembre de 2026: el supervisor ve según el campo
`departamento` de su registro en el Directorio de RRHH (`colaboradores/<nómina>`).

| Departamento del supervisor | Ve |
|---|---|
| ACONDICIONADO | Refilado, Pegado, Revisado, Corte y DEP2 |
| OPERACIONES | Digital, Flexografía, Rotograbado, Laminado y DEP1 |
| Otro o vacío | Todo, como antes |

- **Administrador y Consulta ven todo.**
- **Otro departamento o vacío:** se supuso que ve todo, para que nadie se quede
  sin capturar por un dato incompleto en RRHH. El panel del usuario muestra su
  departamento.
- **Cada máquina es de un departamento.**
  - De inicio, cada máquina toma el departamento de su área: las del grupo
    Acondicionado son de ACONDICIONADO y las demás de OPERACIONES.
  - DEP2 es de ACONDICIONADO aunque está en Depurado.
  - El administrador lo cambia en Catálogos → Áreas para el área
    (`catalogos/areas/<área>/departamento`) y en Catálogos → Máquinas para una
    máquina distinta de su área (`catalogos/maquinas/<clave>/departamento`).
    Solo se guarda lo que se aparta de lo de inicio.
- **Un área se ve si alguna de sus máquinas es del departamento.** Depurado lo
  ven los dos, cada uno con su máquina.
- **Dónde aplica:**
  - Captura: áreas y máquinas.
  - Reportes: la lista, sus filtros y la exportación a Excel.
  - Tablero: indicadores, gráficas, operadores, rechazos de Calidad y «Mi
    reporte».
  - Acciones: las de sus máquinas, las que no tienen máquina y las que él
    propuso.
- **Es lo que muestra la app, no un candado de la base.** Las reglas no
  cambian: la credencial de Producción no trae el departamento. Para que lo
  fuera, el servicio de credenciales tendría que incluirlo, y las lecturas por
  mes se tendrían que partir por departamento.

---

# SPEC-003 — Áreas, máquinas y objetivos

**Estado:** implementado (v1.1.0)

### Alcance
El catálogo de dónde se produce y contra qué se mide.

### Áreas
Cada área define qué se captura en ella:

| Campo | Qué es |
|---|---|
| `nombre` | FLEXO, ROTO, LAMINADO, DEPURADO, REFILADO, PEGADO, REVISADO, CORTE, DIGITAL |
| `grupo` | IMPRESIÓN, CONVERSIÓN o ACONDICIONADO, para agrupar en el tablero |
| `unidad` | `metros` (impresión, laminado, depurado) o la que defina el área de acondicionado: `metros`, `piezas` o `bobinas` |
| `campoProduccion` | Cómo se llama la cantidad: «Metros impresos», «Metros laminados», «Metros depurados»… |
| `camposExtra` | Capturas propias del área. Depurado: «Metros recibidos» además de «Metros depurados». Impresión y laminado: metros surtidos, adicionales y de devolución de sustrato 1 y 2 |
| `indicadores` | Cuáles aplican: velocidad, disponibilidad, productividad, merma, tiempo de cambio |
| `activa` | Si aparece en la captura |

Refilado, Pegado, Revisado, Corte y Digital se crean desde el principio como
**inactivas**. Se activan cuando el área tenga definidos su unidad, sus
conceptos y sus objetivos; no requiere publicar código. Desde la v1.10.0 las
cuatro de acondicionado traen todo eso (SPEC-020) y solo falta activarlas.

### Máquinas
Las máquinas son las del **catálogo de Mantenimiento** (`manto_db/maquinas`
en `impredimex-mantoapp`), las que tienen clave. De ahí salen la `clave`
(FL1, RT7, LAM1…), el nombre (su descripción) y si está activa. El **área**
sale de su familia:

| Familia en Mantenimiento | Área en Producción |
|---|---|
| Flexografía | FLEXO |
| Rotograbado | ROTO |
| Laminado | LAMINADO |
| Depuración | DEPURADO |
| Refilado | REFILADO |
| Pegado | PEGADO |
| Revisión | REVISADO |
| Corte | CORTE |
| Digital | DIGITAL |

La tabla vive en `catalogos/familias` y el administrador la edita en Catálogos
→ Máquinas. Una familia que no está (Infraestructura, una nueva) no se
captura hasta que se le asigne área; la app la muestra para hacerlo.

Producción guarda por clave, en `catalogos/maquinas/<clave>`, solo lo suyo:
`esquema` de turnos (SPEC-004), `captura: false` si no se captura aquí aunque
esté activa en Mantenimiento, y los objetivos:

| Objetivo | Uso |
|---|---|
| `velocidadMin` (m/min) | Objetivo de velocidad |
| `disponibilidad` por turno (T1, T2, T3) | Objetivo de disponibilidad |
| `mermaAceptada` por tipo de etiqueta (E, M, A) | Objetivo de merma |
| `mermaArranque` (m) | Metros de arranque que se descuentan por OP |
| `tiempoCambio` (min) | Objetivo de cambio (90 flexo, 120 roto) |
| `metrosTurno` | Referencia del tablero |

La semilla trae los de la tabla del Excel 2026 (Anexo C).

### Reglas de negocio
- **Las máquinas se dan de alta en Mantenimiento**, no en Producción. Una
  máquina nueva con clave y familia aparece sola en su área; sin objetivos se
  captura, pero sus indicadores no se evalúan hasta que se le pongan.
- Una máquina se captura si está activa en Mantenimiento, su familia tiene
  área, el área está activa y en Producción no se apagó su captura.
- **Los objetivos tienen vigencia.** Cambiar un objetivo crea una versión con
  fecha de inicio; los reportes anteriores conservan el que tenían. Cada
  reporte guarda copia de los objetivos con que se calculó.
- Una máquina no se borra: se marca inactiva en Mantenimiento. Sus reportes
  la guardan por clave.
- **Lectura:** la app pide al worker una segunda credencial, firmada para
  `impredimex-mantoapp` (SPEC-017), y lee `manto_db/maquinas` una vez al abrir
  y cuando el administrador pide «Volver a leer de Mantenimiento». Guarda la
  última lista en el equipo: si Mantenimiento no responde, sigue con ella y lo
  avisa.

---

# SPEC-004 — Turnos y horarios

**Estado:** implementado (v1.0.0)

### Turnos
| Turno | Horario de 8 h | Minutos |
|---|---|---|
| 1 | 06:00 – 14:00 | 480 |
| 2 | 14:00 – 21:30 | 450 |
| 3 | 21:30 – 06:00 | 510 |

Además, esquema de **12 horas** (06:00 – 18:00 y 18:00 – 06:00), que usa flexo
de lunes a jueves.

### Reglas de negocio
- El **esquema** de cada máquina (3×8, 2×12, o mixto por día de la semana) es
  dato (R1). De él sale qué turnos se esperaban cada día (SPEC-010).
- La app propone turno y fecha por la hora del teléfono, como Control de
  Procesos. El supervisor los puede cambiar, porque captura después.
- La fecha es la del día en que empieza el turno (R4).

### Pasar el reporte a otro turno (v1.15.0)

Decisión del 14 de diciembre de 2026. Los supervisores a veces capturan fuera
de su horario: a las 15:00 la app propone el turno 2, y el del turno 1 que
captura tarde lo abre sin darse cuenta.

- **Lo propone el reporte.** Si las horas de todas sus OP caben en otro turno
  y no en el suyo, el reporte avisa arriba, por ejemplo: «Las horas que
  capturaste son del turno 1 (06:00 a 14:00)». Al lado pone el botón «Pasar
  al turno 1».
  - La fecha es la del reporte. Si ese turno todavía no empieza, es la del día
    anterior. Así, el turno 3 que se captura a las 7 de la mañana va al día en
    que empezó.
  - En acondicionado también se prueba la otra jornada (8 o 12 horas).
- **«Cambiar turno»** en el encabezado de un borrador permite elegir a mano la
  fecha y el turno (y la jornada, en acondicionado).
- **Qué se mueve.** El reporte pasa con todo lo capturado. Su turno anterior
  queda libre: se borran su reporte, su resumen y sus renglones en el
  acumulado de la OP, todo en un solo paso con el nuevo.
  - Si el borrador no se había enviado, solo cambia en el equipo.
  - Si no se puede enviar, el reporte se queda como estaba.
- **Cuándo no se puede:**
  - Solo se mueve un borrador. Un turno cerrado lo corrige el administrador.
  - Si el turno de destino ya tiene reporte, se avisa quién lo capturó y no
    se mueve.
  - Si ya pasó el plazo del turno de destino (el final del día siguiente; el
    del sábado, el lunes), no se mueve.
  - Si el destino estaba marcado como no trabajado, se avisa y se quita la
    marca, como al capturarlo.
- **Reglas (SPEC-017).** El supervisor ya puede borrar su propio borrador
  dentro de su plazo, y su resumen junto con él. El borrador cerrado, el de
  otro supervisor, el que pasó de plazo y el del Excel siguen sin poderse
  borrar.
- Los minutos de cada tramo salen de su hora de inicio y fin, y cruzan la
  medianoche igual que la fórmula del Excel.

---

# SPEC-005 — Conceptos de paro y de merma

**Estado:** implementado (v1.0.0)

### Alcance
Los conceptos con que se reparte el tiempo perdido y la merma, y **qué detalle
pide cada uno**. Este es el cambio de fondo respecto al Excel.

### Campos de un concepto
| Campo | Qué es |
|---|---|
| `nombre` | «Falla mecánica», «Tonalidad»… |
| `tipo` | `paro` (minutos) o `merma` (metros, o la unidad del área) |
| `areas` | Dónde aplica. Montaje de grabados y Curling solo flexo; Velo solo roto; el resto en ambas, según el uso de 2026 |
| `categoria` | A qué causa de fondo pertenece (SPEC-009): Mantenimiento, Suministro de MP, Calidad de MP, Tintas, Ausentismo, Liberación del cliente, Calidad, Cambios y ajustes, Programa, Servicios, Operación normal |
| `noRestaDisp` | En qué áreas el paro **no** resta disponibilidad ni se le exige a la máquina (SPEC-008, reglas de la empresa). De inicio: Comedor, Junta / capacitación, Falta de programa, Falta de operador, Falla de energía eléctrica, Liberación del cliente |
| `cuentaEnCambio` | Si suma al tiempo de cambio (Anexo B) |
| `pide` | Qué detalle exige al capturarlo (tabla abajo) |
| `minimoDetalle` | A partir de cuántos minutos (o metros) se exige el detalle. 0 = siempre |
| `activo` | Si aparece en la captura |

### Detalle que pide cada concepto (semilla)

| Concepto | Detalle obligatorio |
|---|---|
| Falla mecánica (paro y merma) | Qué falló (componente o sistema, de una lista por máquina que se va llenando) y folio de OT de Mantenimiento si la hubo |
| Falta de MP / insumos | Qué material (sustrato 1, 2, 3, tinta, adhesivo, cinta, core…) y si el pedido estaba programado sin MP confirmada |
| Material reventado, Curling, Empalmes del proveedor | Material y proveedor o lote, si se conoce → categoría Calidad de MP |
| Falla de tintas, Falta de tinta, Entonación arriba de su mínimo | Color o tinta y qué pasó (no entona, se bloquea, viscosidad, faltó preparar) |
| Liberación del cliente | Si estaba agendada (sí / no) y cuánto esperó la llegada del cliente. El cliente sale de la etiqueta |
| Autorización calidad | Si fue espera de auditor o rechazo |
| Falta de operador | Nómina de quien faltó (del padrón) y motivo: falta, permiso, apoyo en otra máquina, vacante |
| Falla de grabados / cilindros | Grabado o cilindro y qué pasó |
| Falta de programa, Falta de documentación | Qué faltó |
| Falla de energía eléctrica | Duración y si afectó a otras máquinas |
| **Otro** (paro y merma) | **Texto de al menos 15 caracteres.** Sin texto no se graba |

El administrador cambia esta tabla desde la app (R1).

### Reglas de negocio
- **«Otro» siempre pide descripción.** Es la regla que ataca las 790 horas sin
  causa de 2026.
- Los conceptos que no tienen detalle obligatorio (Cambio de trabajo, Cambio
  de bobina, Comedor, Cambio de cinta, Arranque…) se capturan como hoy: solo
  minutos o metros.
- Entonación pide detalle desde 60 minutos (`minimoDetalle`); los demás,
  siempre.
- Un concepto con historia no se borra; se desactiva.

---

# SPEC-006 — Reporte de turno

**Estado:** implementado (v1.4.0)

### Actor
`SUPERVISOR` o `ADMIN`.

### Precondiciones
- La máquina existe y está activa.
- El supervisor tiene el reporte en papel del operador.

### Estructura
Un **reporte de turno** es una máquina, una fecha y un turno. Adentro lleva uno
o más **tramos**: uno por cada orden de producción que corrió en el turno. Un
tramo equivale a un renglón del Excel de hoy.

| Nivel | Campos |
|---|---|
| Reporte de turno | Área, máquina, fecha, turno, supervisor (quien captura, de la sesión), estado (`borrador`, `cerrado`), explicación de no cumplimiento (SPEC-009) |
| Tramo | Operador (nómina; el nombre sale del padrón), hora de inicio y fin, OP, etiqueta (el nombre, cliente y tipo E/M/A salen de la galería de Calidad), cantidad producida, paros, merma, campos extra del área, comentarios, marca de **prueba** |

### Flujo principal
1. El supervisor elige área y máquina. La app propone fecha y turno.
2. Si ya existe un reporte de esa máquina, fecha y turno, lo abre; no se
   duplica.
3. Captura el primer tramo: operador, horas, OP, etiqueta y cantidad.
4. Captura los paros: elige concepto y minutos. Si el concepto pide detalle
   (SPEC-005), lo pide en ese momento.
5. Captura la merma igual.
6. La app muestra al instante los indicadores del tramo contra su objetivo
   (SPEC-008) y avisa si los minutos no cuadran (paros mayores que el tramo).
7. Agrega otro tramo si hubo otra OP.
8. Cierra el turno. Si algún indicador quedó debajo del objetivo, la app pide
   la explicación (SPEC-009) antes de cerrar.

### Postcondiciones
Reporte cerrado con sus tramos, sus indicadores calculados y la copia de los
objetivos usados. Resumen del día actualizado (SPEC-018).

### Reglas de negocio
- **Borrador.** Lo capturado se guarda mientras se escribe, también en el
  teléfono si se cae la red, y se envía cuando vuelve. Un borrador se ve en
  Pendientes (SPEC-010).
- **Validaciones** que hoy el Excel marca después como «error de captura»:
  - Paros mayores que los minutos del tramo.
  - Tramos que se enciman en la misma máquina.
  - Producción en cero sin paros que lo expliquen.
  - Etiqueta que no está en la galería de Calidad (avisa, no impide).
- **Horario del turno** (v1.4.0): la hora de inicio no puede ser antes ni la
  de fin después del horario del turno que se captura (1: 06:00 a 14:00;
  2: 14:00 a 21:30; 3: 21:30 a 06:00 del día siguiente). Se avisa en cuanto se
  escribe, la hora se marca en rojo y el turno no se cierra. En el Excel 2026,
  61 de 5,362 renglones (1%) tenían horas fuera de su turno; entre ellos, 5 de
  06:00 a 18:00 en turno 1. Un turno de 12 horas se captura como dos.
- **Resultados imposibles** (v1.4.0, decisión del 8 de diciembre de 2026). Se
  revisan por OP, también en corridas de prueba, y se avisan en cuanto se
  escriben:
  - Velocidad del **doble del objetivo o más**: no se captura.
  - Productividad de **más de 250%**: no se captura.
  - Productividad **de 150% a 250%**: al cerrar el turno la app pregunta si es
    real. Si el supervisor confirma, el tramo guarda el valor confirmado, quién
    y cuándo (`prodConfirmada`); si la cantidad cambia después, vuelve a
    preguntar.
  Sustituye al aviso de «más del doble» de la v1.0.0, que no impedía cerrar.
  La importación del Excel no pasa por estas reglas: el histórico entra como
  está.
- **Corrida de prueba**: el tramo marcado como corrida de prueba (hoy
  «PRUEBA = X» en comentarios) se excluye del tiempo de cambio y de los
  indicadores, como hoy. **Sus metros y paros sí se ven**: el turno los suma a
  Producido y Paros y dice cuánto fue de prueba; los indicadores del tramo se
  muestran sin verde ni rojo. Un turno que solo tuvo corrida de prueba no se
  evalúa (velocidad, disponibilidad, productividad y merma quedan en «—») y
  no pide explicación. Corrección del 8 de diciembre de 2026 (v1.1.1): antes
  el turno mostraba 0 producido.
- **El supervisor es quien captura**, tomado de la sesión. No se escribe.
- **Las etiquetas son las de la galería de Control de Procesos**
  (`cal/etiquetas/<Etiq>` en `impredimex-procesos`), con la sesión anónima que
  usa Calidad. Se buscan de una en una al capturar, con la misma clave que
  Calidad: mayúsculas, y los números de menos de cinco cifras con ceros a la
  izquierda (812 → 00812). Si no aparece el número completo, se busca por sus
  primeros cinco caracteres, como el Excel. De ahí salen nombre, cliente, tipo
  (E, M, A), desarrollo, eje, repeticiones y estatus. El tramo guarda copia de
  lo que usó, así que un cambio posterior en la galería no altera reportes
  cerrados. Sustituye al catálogo propio de la 1.0.0 (decisión del 8 de
  diciembre de 2026). Cuando Calidad pase a credencial del worker, cambia la
  forma de entrar, no el resto.
- **El tipo de etiqueta es automático** (v1.2.1): sale de la galería y el
  campo queda fijo, marcado «de la galería» (`tipoAuto`). La galería puede
  decirlo con la letra o con el nombre («Envolvente», «MANGA TERMOENCOGIBLE»,
  «Autoadherible»); la app lo traduce a E, M o A. Si cambia la etiqueta,
  cambia el tipo. Al abrir un borrador se vuelve a tomar de la galería; un
  reporte cerrado conserva el que tenía.

### Flujos alternativos
- La etiqueta no está en la galería: se graba con número y nombre escrito, el
  tipo de etiqueta se pide a mano para calcular el objetivo de merma, y la app
  sugiere avisar a Calidad para darla de alta.
- La galería tiene la etiqueta pero su tipo no es E, M ni A (vacío, «0»): el
  tipo se pide a mano, la app dice qué trae la galería y sugiere avisar a
  Calidad para corregirla.
- La galería no responde (sin red, Calidad caída): lo mismo, con un aviso
  distinto. El reporte se guarda igual.

---

# SPEC-007 — Captura rápida en teléfono

**Estado:** implementado (v1.3.0). Desde la v1.16.0 la pantalla es la de SPEC-021;
siguen vigentes el orden por uso de los conceptos, «Otro» solo en «Más
conceptos» y el teclado numérico. Ya no hay «Guardar máquina» ni OP plegadas.

### Por qué
La captura es de 20 a 25 reportes al día. Si toma más que el Excel, se deja de
hacer.

### Reglas de presentación
- Los conceptos de paro y de merma se muestran como **lista de los usados en
  esa área**, ordenada por frecuencia en la máquina; los raros quedan en
  «Más conceptos». En 2026, ocho conceptos de paro cubren el 80% del tiempo.
- **Los conceptos escogidos se apilan en el orden en que se escogen**, no en el
  del catálogo: el último queda abajo, junto a los botones. Cada uno guarda su
  lugar (`n`) y lo conserva al volver a abrir el reporte. Los importados del
  Excel, que no tienen orden, van en el del catálogo.
- Campos numéricos con teclado numérico.
- **Guardar máquina** (antes «Guardar borrador») guarda y **pliega cada OP en
  una pestaña** con solo máquina, OP y etiqueta; un clic la despliega y
  «Plegar» la vuelve a cerrar. Al agregar otra OP, las anteriores se pliegan y
  solo la nueva queda abierta. Un reporte que ya existe abre con sus OP
  plegadas. Si a una OP le falta algo para cerrar el turno, su pestaña lo dice,
  y al cerrar el turno se despliega sola. Decisión del 8 de diciembre de 2026
  (v1.3.0): que no haya tanta información abierta a la vez.
- Los indicadores se ven **solo en la barra fija de abajo**, la del turno; la
  tarjeta de la OP ya no los repite. En Reportes, el detalle sí los muestra
  por OP.
- Un tramo cabe en una pantalla de teléfono sin perder el resumen de
  indicadores, que queda fijo abajo. Los seis campos de sustrato van plegados
  («6 campos de sustrato y material») y se abren solos si tienen dato.
- **«Otro» nunca sale como botón**: está en «Más conceptos», para que se use
  solo cuando ningún concepto aplica.
- Al agregar otra OP, la nueva hereda el operador y empieza a la hora en que
  terminó la anterior.
- «Copiar del turno anterior» llena operador, OP y etiqueta si la misma OP
  sigue corriendo.

---

# SPEC-008 — Indicadores

**Estado:** implementado (v1.0.0)

### Alcance
Los mismos cinco indicadores del Excel, por tramo y por turno, con las mismas
fórmulas (R6, Anexo B):

| Indicador | En una frase |
|---|---|
| Velocidad | Cantidad entre minutos efectivos (turno menos paros) |
| Disponibilidad | Minutos efectivos entre minutos del tramo |
| Productividad | Cantidad entre lo esperado (velocidad objetivo × minutos × disponibilidad objetivo) |
| Merma | Merma de la OP menos el arranque permitido, entre lo producido en la OP |
| Cumplimiento | Promedio de los cuatro anteriores contra su objetivo |

Más **tiempo de cambio** contra el objetivo de la máquina.

### Reglas de la empresa (v1.6.0)
Decisión del 10 de diciembre de 2026: tres reglas se apartan del Excel. Se
prenden y apagan en **Catálogos → Indicadores** (`catalogos/reglas`); sin
ellas, las fórmulas son exactamente las del Excel.

1. **Paros que no se le cuentan a la máquina** (`noImputables`): los paros
   marcados en el concepto como «no resta disponibilidad» en esa área
   (`noRestaDisp`, en Catálogos → Conceptos). De inicio: Comedor, Junta /
   capacitación, Falta de programa, Falta de operador, Falla de energía
   eléctrica y Liberación del cliente, en todas sus áreas.
2. **Cambio hasta su objetivo** (`cambioHastaObjetivo`): el tiempo de cambio
   de cada OP, hasta el objetivo de tiempo de cambio de la máquina, tampoco se
   cuenta; lo que pasa del objetivo sí. Un paro que es del cambio y además no
   resta (Falta de operador en laminado) se cuenta una sola vez.
3. **Productividad en el cumplimiento contra su objetivo**
   (`cumplimientoContraObjetivo`): entra como productividad ÷ 95%, con tope de
   100% (47.5% vale 50%; 95% o más vale 100%).

Con las reglas 1 y 2, **tiempo disponible = minutos − lo que no se le cuenta
a la máquina**, y:

| Indicador | Con las reglas |
|---|---|
| Velocidad | Igual: cantidad ÷ (minutos − paros) |
| Disponibilidad | (minutos − paros) ÷ tiempo disponible |
| Productividad | Cantidad ÷ (velocidad objetivo × tiempo disponible × disponibilidad objetivo) |

- El turno suma el tiempo que no se cuenta de sus tramos (sin los de prueba).
  El resumen lo guarda en `noImp`; el tablero suma con él.
- La primera vez que entra un administrador a una base sin reglas, se activan
  las tres y se marcan los seis paros (`reglas.automatico`).
- **Recalcular indicadores** (Catálogos → Indicadores, por meses): vuelve a
  calcular los reportes guardados con las reglas, objetivos y marcas de hoy,
  para que el tablero y los reportes comparen parejo. No cambia nada
  capturado; la merma de cada OP se conserva como se calculó (depende de toda
  la OP); los anulados no se tocan. Cada reporte guarda `recalculado` (cuándo,
  quién, con qué reglas).
- Lo importado del Excel se calcula con las reglas; la comparación contra la
  productividad del archivo usa las fórmulas del Excel.

### Reglas de negocio
- **Merma por OP.** La fórmula del Excel suma todos los renglones de la OP en
  esa máquina, aunque sean de otros turnos o días, y descuenta una sola vez el
  arranque permitido. La app lleva un acumulado por OP (Anexo A, `ops`) que se
  actualiza al grabar cada tramo, para no leer el historial.
- **El indicador del turno** suma los tramos: cantidad total, minutos totales,
  paros totales; no promedia porcentajes. La merma del turno es la del turno
  (menos el arranque descontado en sus tramos) entre lo producido en el turno.
- **Qué cuenta como «debajo del objetivo»** para pedir explicación (SPEC-009):
  productividad menor a **95%**, velocidad menor a la mínima, disponibilidad
  menor a la del turno, merma mayor a la aceptada, o algún cambio más largo
  que el objetivo. Solo los indicadores que el área tiene activos.
- **Objetivo de productividad: 95%** de la producción esperada (decisión del
  10 de diciembre de 2026, v1.5.4; antes 100%). Aplica también a lo ya
  capturado: un turno cerrado antes con productividad entre 95% y 100% deja
  de contar como debajo por productividad en Pendientes, Reportes y el
  tablero (su explicación, si la tiene, se conserva). El cumplimiento sigue
  la fórmula del Excel: usa la productividad tal cual.
- El tramo de prueba no cuenta.
- Si el área no usa un indicador (SPEC-003), no se muestra ni se exige
  explicarlo.

---

# SPEC-009 — Por qué no se cumplió

**Estado:** implementado (v1.0.0). Desde la v1.16.0 se captura en el paso
Análisis y cierre de SPEC-021: la explicación es por sucesos y ya no hay causas
secundarias.

### Por qué
Es la razón de ser de la app: que cada turno debajo del objetivo diga por qué,
en el momento, cuando todavía se sabe.

### Actor
El supervisor, al cerrar el turno.

### Flujo principal
1. Al cerrar, la app compara cada indicador del turno con su objetivo.
2. Si todos se cumplen, cierra.
3. Si alguno no, muestra cuáles y **propone las causas** con los paros y la
   merma del turno, agrupados por categoría: por ejemplo, «Mantenimiento: 95
   min (Falla mecánica — rodillo de impresión, OT 000412)».
4. El supervisor confirma la **causa principal** y, si aplica, causas
   secundarias, de esta lista:

   - Productividad / velocidad del operador
   - Ausentismo (falta de personal)
   - Mantenimiento
   - Calidad de materia prima
   - Suministro de materia prima
   - Tintas
   - Liberación del cliente
   - Calidad (autorización, rechazo)
   - Cambios y ajustes
   - Programa / planeación
   - Grabados y cilindros
   - Servicios (energía, aire, agua)
   - Otra (describir)

5. Escribe una explicación breve (al menos 20 caracteres).
6. Opcional: propone una acción (SPEC-011).

### Reglas de negocio
- **No se cierra un turno debajo del objetivo sin causa principal y
  explicación.** Queda en borrador y aparece en Pendientes.
- La lista de causas es dato (R1).
- La causa principal propuesta es la categoría con más tiempo perdido, sin
  contar «Operación normal» (comedor, limpiezas, cambio de bobina), que
  ocurre en todos los turnos; si lo único fuera del objetivo es la merma, la
  de más merma. En la ventana van primero la sugerida y las categorías con
  tiempo o merma en el turno; las demás, abajo. El supervisor la puede cambiar. Si la cambia, se guardan las dos: la que
  sugirieron los paros y la que eligió.
- La velocidad baja sin paros que la expliquen se propone como
  «Productividad / velocidad», que el diagnóstico dejó por validar (cansancio,
  condición de máquina, tintas): la explicación es la que lo valida.

---

# SPEC-010 — Pendientes y turnos no trabajados

**Estado:** implementado (v1.0.0). **La pestaña Pendientes se quitó en la
v1.24.0** (decisión del 29 de diciembre de 2026: ya no era funcional). Lo que
falta por capturar se ve en Captura → Turnos por capturar (SPEC-021), con sus
estados (por capturar, en borrador, atrasado, no trabajado), y ahí se marca un
turno como no trabajado: al abrir una máquina sin datos, «Este turno no se
trabajó». Las reglas de abajo siguen: los turnos esperados, las causas, el
plazo. El papel Consulta ya no tiene esa cuadrícula; ve Tablero, Reportes y
Acciones.

### Por qué
Hoy un turno que no se trabajó simplemente no aparece. El diagnóstico tuvo que
deducir que ROTO 6 cubrió 58% de sus turnos. Meta del plan: 100% de turnos
programados con registro.

### Flujo principal
1. (Hasta la v1.23.0) La pantalla **Pendientes** mostraba una cuadrícula del día y del anterior:
   máquinas por turno esperado según su esquema (SPEC-004).
2. Cada casilla dice: capturado, en borrador, cerrado debajo del objetivo, no
   trabajado (con causa) o **sin registro**.
3. Desde una casilla sin registro el supervisor captura el reporte o marca
   **no trabajado** con su causa:
   - Falta de personal (y a quién le faltó cubrir)
   - Sin programa / sin pedidos
   - Sin materia prima
   - Mantenimiento (preventivo o correctivo, con OT si la hay)
   - Paro programado o día festivo
   - Otra (describir)

### Reglas de negocio
- Un turno no trabajado por falta de personal o sin MP **cuenta en contra**
  en el tablero; uno sin programa o festivo, no.
- Los turnos esperados salen del esquema de la máquina. El administrador puede
  marcar excepciones por día (por ejemplo, ROTO 5 que se enciende solo cuando
  la cola pasa de 15 días).
- **Plazo de captura:** un turno sin registro al terminar el siguiente turno
  se marca en rojo. No bloquea nada; se ve en el tablero como «turnos sin
  registro».

---

# SPEC-011 — Acciones

**Estado:** implementado (v1.4.0)

### Alcance
Lo que se va a hacer con una causa que se repite.

### Campos
Qué se hará, causa (categoría y, si aplica, concepto y máquina), responsable
(**nómina**; el nombre sale solo del padrón: `responsableNomina` y
`responsable`), fecha compromiso, estado (`abierta`, `cerrada`), quién la
cerró, cuándo y con qué resultado. Puede ligarse a uno o varios reportes.

### Reglas de negocio
- La crea un supervisor o un administrador, desde la explicación de un turno
  («Proponer acciones») o desde la página de Acciones. **Se pueden poner
  varias a la vez**, cada una con su responsable y su fecha.
- El responsable debe estar en el padrón y activo; si la nómina no existe o
  está dada de baja, no se guarda (v1.4.0). Las acciones anteriores, con el
  responsable escrito a mano, se siguen mostrando igual.
- La cierra quien la creó o un administrador, con comentario.
- Las acciones vencidas se marcan en el tablero.
- El plan de acción del diagnóstico (14 acciones) puede cargarse aquí como
  acciones iniciales.

---

# SPEC-012 — Correcciones y trazabilidad

**Estado:** implementado (v1.2.0)

### Reglas de negocio
- **Plazo del supervisor:** captura y modifica su propio reporte **mientras
  está en borrador**, hasta el final del día siguiente a la fecha del turno.
  **El domingo no cuenta**: lo del sábado vence el lunes a las 23:59
  (decisión del 16 de diciembre de 2026, v1.18.0). Lo mismo vale para marcar
  un turno como no trabajado. Las reglas de la base aceptan un límite de hasta
  4 días adelante, para que el sábado se pueda marcar desde el viernes.
- **Un turno cerrado queda bloqueado** (decisión del 10 de diciembre de 2026,
  v1.5.2): el supervisor ya no puede modificar nada, ni dentro del plazo; lo
  ve de solo lectura. **Solo un administrador lo corrige**, con motivo. Las
  reglas de la base lo hacen valer también fuera de la pantalla.
- Antes de la v1.5.2 el supervisor podía corregir su reporte cerrado hasta el
  fin de su plazo.
- **Cada corrección** guarda en el reporte: quién, cuándo, campo, valor
  anterior, valor nuevo y motivo. El historial se ve en el reporte.
- **Reabrir para el supervisor** (solo administrador, con motivo; v1.19.0):
  un turno cerrado por error vuelve a borrador para que **su supervisor** lo
  corrija y lo vuelva a cerrar.
  - El supervisor tiene el plazo de siempre contado desde que se reabre: hasta
    el final del día siguiente (el sábado, hasta el lunes).
  - Queda en el historial (quién, cuándo, motivo) y en el reporte
    (`reabierto`) mientras siga en borrador. Al volverlo a cerrar, el reporte
    deja de estar reabierto.
  - El supervisor lo ve en Turnos por capturar («Te reabrieron estos turnos»),
    aunque sea de otro día; abre en Producción con el motivo a la vista. No se
    pasa a otro turno.
  - El administrador ve en su lista los reabiertos que esperan corrección.
  - Lo importado del Excel no se reabre: su supervisor no lo puede
    modificar.
- **Quitar una OP desde el detalle** (v1.24.9, decisión del 30 de diciembre de
  2026; solo el administrador). En el detalle de un turno cerrado con dos o
  más OP, cada OP tiene «Quitar esta OP». Pide el motivo y se guarda como una
  corrección: se recalculan los indicadores del turno y de cada OP, el
  resumen y los acumulados de OP (los de la OP quitada se borran), y queda en
  el historial («OP 3: <OP> · <horas> · <cantidad> → quitada», con el
  motivo). El detalle se actualiza. Con una sola OP no se ofrece (para eso
  está Anular). En un turno de la app que tiene explicación, o que al
  quitarla queda debajo del objetivo o con tiempo sin OP sin explicar, la
  app pide «Corregir», donde se vuelve a explicar. Lo importado del Excel no
  tiene explicación, así que se quita directo.
- **Anular** (solo administrador, con motivo): el reporte **desaparece** de
  Captura, Reportes, indicadores y exportación, y el turno queda
  libre para capturarse otra vez (o marcarse como no trabajado). No se pierde:
  se mueve a `anulados/<mes>/<id>_<cuándo>` con quién, cuándo y por qué, junto
  con sus tramos. Se quitan su resumen y sus acumulados de OP, así la merma de
  esa OP se calcula sin él.
- **Los anulados solo los ve el administrador**: en Reportes → Mostrar:
  «Anulados», de solo lectura, y en la exportación si marca «Incluir
  anulados». Las reglas no dejan a nadie más leerlos ni escribirlos.
- Decisión del 8 de diciembre de 2026 (v1.2.0). Hasta la v1.1.1 el anulado se
  quedaba en su lugar con una marca y seguía ocupando el turno. Esos se mueven
  solos la primera vez que el administrador abre Reportes de su mes o abre ese
  turno en Captura, con su mismo motivo; mientras, nadie más los ve.
- Los registros importados del Excel (SPEC-016) se corrigen igual y conservan
  el valor original del archivo.

### La lista de Reportes (v1.12.0)

Decisión del 13 de diciembre de 2026.

- **Se consulta por mes.** La v1.24.0 lo cambió a Inicio y Fin y la v1.24.1 lo
  regresó al mes (decisión del 29 de diciembre de 2026): para sacar varios
  meses está **Exportar a Excel**, que pide Desde y Hasta.

- **Columnas:** Fecha, T, Máquina, Supervisor, **Operador**, Producido, Paros,
  Velocidad, Disp., Product., Merma, Causa principal y Estado.
- **Operador:** los operadores del turno, uno por renglón, sin las corridas de
  prueba. Salen del desglose por operador del resumen (SPEC-014). El nombre
  sale del padrón; si no está, el que se capturó. Los turnos guardados antes de
  la v1.7.0 no traen el desglose: se arma una sola vez con sus reportes del
  mes, y si lo abre el administrador se guarda en el resumen, como en el
  tablero.
- **Filtros de lista en el encabezado** de Fecha, Máquina (v1.24.3),
  Supervisor, Operador y Causa principal, como el autofiltro de Excel:
  - Cada lista trae los valores de los reportes que pasan los demás filtros
    (Área, Máquina, Mostrar y las otras columnas).
  - «(vacías)» junta los turnos sin ese dato. En Causa principal, «Sin
    explicar» es el turno debajo del objetivo que no tiene causa.
  - Un turno con dos operadores aparece con cualquiera de los dos.
  - El filtro activo se marca en azul y la cuenta dice «N de M reportes».
    «Quitar filtros» los limpia.
  - Al cambiar de mes se limpia el de Fecha; los demás se quedan. «Ver
    reportes» del tablero los limpia todos.
- **Ordenar** T (v1.24.3), Producido, Paros, Velocidad, Disp., Product. y
  Merma:
  - El primer clic en el encabezado pone el dato mayor arriba (▼).
  - El segundo pone el menor arriba (▲) (v1.24.3, decisión del 29 de
    diciembre de 2026; antes regresaba al orden original).
  - El tercero regresa al orden original (lo más reciente arriba).
  - Con el mismo dato, lo más reciente va primero.
  - Un clic en otra columna ordena por esa.
  - Los turnos sin ese dato van al final.
- Los filtros de columna y el orden no aplican a «Mostrar: Anulados» ni a la
  exportación (SPEC-015).

---

# SPEC-013 — Revisión de «Otro» y conceptos nuevos

**Estado:** en parte (v1.0.0): el administrador ya crea conceptos y los
ordena en Catálogos. Falta la pantalla de revisión de «Otro» (fase 1.1).

### Por qué
Las causas nuevas que hay que considerar salen de lo que hoy cae en «Otro».

### Flujo principal
1. El administrador abre **Revisión de «Otro»**, por mes.
2. Ve las descripciones agrupadas por palabras parecidas, con minutos o
   metros y número de veces.
3. Para un grupo elige: dejarlo en «Otro», **reclasificarlo** a un concepto
   existente, o **crear un concepto nuevo** con su categoría y su detalle.
4. Al reclasificar, cada registro guarda el concepto nuevo y conserva que
   originalmente se capturó como «Otro» con su texto (R2).

### Reglas de negocio
- Meta del plan: «Otro» < 1% del tiempo. El tablero muestra el porcentaje.
- Lo importado del Excel también se puede revisar, pero sus 191 comentarios
  dan poco; la revisión rinde sobre lo que se capture en la app.

---

# SPEC-014 — Tablero

**Estado:** implementado (v1.5.0; rechazos de calidad en v1.9.0)

### Por qué
Ver cómo avanzan las máquinas y los procesos contra sus indicadores, sin
armar tablas dinámicas en el Excel. Decisión del 9 de diciembre de 2026.

### Actor
`ADMIN`, `SUPERVISOR` y `CONSULTA` («visualizador»), todos con los mismos
datos. Del 9 al 10 de diciembre de 2026 el supervisor no lo veía; desde la
v1.8.0 (11 de diciembre de 2026) sí, y tiene «Mi reporte».

### Filtros (una fila, arriba; todo lo de abajo obedece)
- **Periodo:** esta semana, este mes, mes anterior, últimos 3 meses, este año,
  año anterior, o desde–hasta a mano.
- **Área** (proceso), **máquina** y **operador** (v1.7.0; los que trabajaron
  en el periodo, por nombre y nómina).
- **Comparar con el año anterior** (mismas fechas, un año antes).
- Todo en un renglón a partir de unos 1,200 px de ancho, con «Actualizar» y
  «Reporte operador»; en el teléfono se acomodan en varios.

### Qué muestra
1. **Tarjetas del periodo** (desde la v1.14.0, decisión del 14 de diciembre
   de 2026), en un solo bloque y en este orden:
   - Producción.
   - Velocidad, disponibilidad y merma.
   - Rechazo de calidad.
   - Tiempo de cambio y cumplimiento.
   - Turnos cerrados, con cuántos quedaron debajo del objetivo.

   Cada indicador trae su objetivo y el valor del año anterior, pero ya no
   dice si cumple: el ✓/✗ se quedó en la tabla por máquina, en Reportes y en
   los reportes impresos.

   Se quitaron las tarjetas de productividad, tiempo de paro y acciones. La
   productividad sigue en la tendencia, en «por máquina» y en los reportes.
   El tiempo de paro sigue en «¿Dónde se pierde el tiempo?». Las acciones
   siguen en su página. El tablero ya no lee las acciones.
2. **Tendencia** del indicador elegido (de inicio y primero en la lista,
   **metros producidos**, desde la v1.7.2) por día, semana o mes (según el largo
   del periodo): una línea por área si el área es «Todas», una por máquina si
   se eligió área, una sola si se eligió máquina. Línea punteada del objetivo
   cuando es el mismo para todas las líneas (productividad 95%, cumplimiento
   100%; o una sola línea). Con su tabla.
3. **Por máquina:** cada máquina como **% de su objetivo** en el indicador
   elegido (100% = cumple; en merma y cambio, menos es mejor), ordenadas de
   peor a mejor (con metros producidos, de más a menos metros), y la tabla con
   turnos, producido y todos sus indicadores (sin la columna «Debajo» desde la
   v1.7.2). Un clic en la tabla
   filtra el tablero a esa máquina; «Ver reportes» abre Reportes de esa
   máquina y mes.
4. **¿Dónde se pierde el tiempo?** Pareto de minutos de paro por concepto o
   por categoría (SPEC-005), en horas y % del total.
5. **¿Por qué no se cumplió?** Turnos debajo del objetivo por causa principal
   (SPEC-009), con «sin explicar» aparte.
6. ~~Cobertura de turnos~~ (v1.5.0 a v1.7.1): se quitó del tablero, tarjeta y
   tarjeta pequeña, el 11 de diciembre de 2026; el gerente está pensando cómo
   evidenciar faltas y retardos de otra manera. La cobertura sigue en
   Pendientes (SPEC-010).
7. **Cómo se calcula cada indicador** (v1.5.3), al final del tablero: la
   fórmula de productividad, velocidad, disponibilidad, merma, tiempo de
   cambio y cumplimiento; su objetivo; cómo se suman en el periodo; qué es un
   turno debajo del objetivo y qué no cuenta. Los conceptos del tiempo de
   cambio y del arranque descontado se listan desde el catálogo, por área.
8. **Metros producidos** (v1.7.0) en la tendencia y en «por máquina» (suma de
   metros; sin objetivo); desde la v1.7.2 es el primero y el de inicio.
9. **Rechazos de calidad** (v1.9.0): ver abajo.

### Rechazos de calidad (v1.9.0)
Decisión del 11 de diciembre de 2026: lo que Calidad captura en Merma →
«Rechazos registrados» se ve en el tablero de Producción.
- **De dónde:** `cal/merma2` de impredimex-procesos, con la misma sesión
  anónima de la galería de etiquetas (las reglas de Calidad ya permiten leer
  `cal` con cualquier sesión; **no se cambian reglas**). Se lee por mes con la
  fecha de la clave (`AAAA-MM-DD_…`), solo los meses del periodo; los
  registros de antes de la v1.8.0 de Calidad (clave de push, empiezan con
  «-») se leen una vez y se toman por su `fecha`. «Actualizar» los vuelve a
  leer. Producción no escribe nada en Calidad.
- **A quién y dónde:** al operador por su **nómina** (solo dígitos, igual que
  SPEC-014 por operador) y a la **máquina que genera** el defecto
  (`maquinaGenera`; si no la trae, la de inspección), como el foco de
  Calidad. La clave de Calidad se busca tal cual en las máquinas de
  Producción y, si no, en las claves de Catálogos → Máquinas → «Claves del
  Excel y de Calidad» (p. ej. OMEGA → OME1). Para «Mi reporte», al supervisor
  por `supervisorNomina`.
- **Qué cuenta:** solo el **rechazo** (metros de los defectos con condición
  «rechazo»; los registros viejos, de un solo defecto, son rechazo). Lo
  **condicionado** no cuenta y se dice cuánto fue; un folio que solo trae
  condicionado no cuenta como folio. Lo registrado en máquinas que Producción
  no captura (pegado, refilado, revisado…) no se suma: se avisa cuántos folios
  y metros, con sus claves.
- **Rechazo de calidad (%)** = metros rechazados ÷ metros producidos (turnos
  cerrados), con los mismos filtros. Sin objetivo (Calidad no lo ha fijado).
- **Dónde se ve:**
  - Tarjeta «Rechazo de calidad», junto a la de merma: metros, % de lo
    producido, folios y el año anterior (solo si ese año hubo folios: Calidad
    empezó a capturar en 2026).
  - Tarjeta «Rechazos de calidad»: metros rechazados por operador (o, con un
    operador elegido, por máquina que genera) y por defecto, y la tabla con
    folios, metros rechazados, producido, % de lo producido y defecto
    principal.
  - «Rechazo de calidad» al final de los indicadores de la tendencia (por
    área o máquina) y de «por máquina» (gráfica y columna en la tabla).
  - Reporte operador y «Mi reporte»: renglón «Rechazo de calidad» junto a los
    indicadores (contra la planta en esas máquinas), la lista de sus folios
    (los 12 más recientes: fecha, folio, OP, máquina, defecto, metros; en
    «Mi reporte» también el operador) con los defectos principales, y en «Sus
    operadores» los metros rechazados de cada uno.
- **Si Calidad no responde**, el tablero sigue con lo de Producción y la
  tarjeta dice que no se pudo leer (nunca 0%).

### Por operador (v1.7.0)
Decisión del 10 de diciembre de 2026.
- Con un operador elegido, todo el tablero cuenta **sus OP** (las que capturó
  a su nombre en cada turno): metros, minutos, paros, producción esperada,
  merma y cambios. Lo del turno completo se queda del turno: objetivos, si
  quedó debajo del objetivo y su causa.
- «Acciones» cuenta las que tiene a su cargo como responsable.
- El resumen de cada turno guarda `operadores` (por nómina: nombre, OP,
  renglones, metros, minutos, paros, tiempo que no se cuenta, producción
  esperada, merma, arranque descontado, objetivo de merma, cambios y paros por
  concepto). La clave es la nómina con solo sus dígitos («489|» es el 489), y
  el nombre que se enseña es el del padrón.
### Mi reporte (v1.8.0)
Decisión del 11 de diciembre de 2026. Botón a la derecha de «Reporte
operador», para supervisores y administradores (no para consulta).
- Hoja carta con los **turnos que supervisó quien tiene la sesión**, en el
  periodo y con el filtro de área y máquina (el de operador no cuenta). Son
  suyos por su nómina; lo importado del Excel no trae nómina y se reconoce por
  el nombre (sin acentos y sin importar el orden de nombres y apellidos).
- Lo mismo que el reporte del operador, con los turnos completos: metros,
  turnos supervisados (y cuántos debajo), sus operadores y cuántos turnos
  debajo quedaron sin explicar, horas, los seis indicadores contra el objetivo
  y contra la planta en esas mismas máquinas, gráficas, por máquina, paros y
  causas. En hojas siguientes: **sus operadores** (lo de cada uno en esos
  turnos) y el detalle de los turnos, y al final su firma de enterado.
- Si no tiene turnos en el periodo, lo dice y no imprime.

- **Turnos guardados antes de la v1.7.0** (v1.7.1): al abrir el tablero, el
  desglose se arma solo con lo que ya está guardado en cada reporte (no
  recalcula indicadores, así cuadra con el turno). Si lo abre el
  administrador, se guarda en el resumen y ya no se vuelve a armar; consulta
  lo arma en memoria.
- **Reporte operador** (hoja carta, para imprimir o guardar en PDF): nombre,
  nómina, periodo y máquinas; metros, turnos (y cuántos debajo), OP, horas
  trabajadas y de paro; los seis indicadores contra su objetivo (✓/✗) y
  contra la **planta en sus mismas máquinas y periodo**; gráficas por día,
  semana o mes de metros producidos, productividad, **merma y tiempo de
  cambio** (estas tres contra la planta y el objetivo). En hojas siguientes:
  por máquina, dónde se pierde el tiempo, por qué no se cumplió y el detalle
  de sus turnos; al final, **firma de enterado** de la persona (nombre,
  nómina, firma y fecha). Sin texto de pie (v1.8.1, 11 de diciembre de 2026).

### Cómo se calcula
- Con los resúmenes (SPEC-018), un mes a la vez y solo los meses del periodo
  (R5). Lo leído se recuerda mientras la app está abierta; «Actualizar» lo
  vuelve a leer.
- Solo reportes **cerrados** (de la app o importados); los borradores no
  cuentan.
- **Se suma, no se promedian porcentajes** (como SPEC-008), y cada objetivo se
  pondera por lo que pesa cada turno:
  - Velocidad = Σ cantidad ÷ Σ (minutos − paros); objetivo ponderado por
    minutos efectivos.
  - Disponibilidad = Σ (minutos − paros) ÷ Σ tiempo disponible; objetivo
    ponderado por tiempo disponible (sin las reglas de SPEC-008, el tiempo
    disponible son los minutos).
  - Productividad = Σ cantidad ÷ Σ cantidad esperada, con la esperada de cada
    turno = velocidad objetivo × tiempo disponible × disponibilidad objetivo.
  - Merma = Σ merma sin el arranque permitido ÷ Σ cantidad; objetivo
    ponderado por cantidad.
  - Tiempo de cambio = promedio de los cambios del periodo contra el promedio
    de sus objetivos.
  - Cumplimiento: la fórmula del Anexo B sobre lo anterior.
  Cada indicador usa los turnos que tienen ese objetivo; una máquina sin
  objetivos suma a la producción, pero no a los indicadores.
- El resumen guarda desde la v1.5.0 la lista de cambios del turno (`cambios`),
  la cantidad esperada (`objProd`) y el arranque descontado (`arrDesc`); en los
  anteriores se deducen de sus indicadores (del cambio, solo el más largo).

### Gráficas
- Chart.js 4.4.7 desde jsDelivr, cargado solo al abrir el tablero. Si no
  carga, se avisa y se ven las tarjetas y las tablas.
- Cada área y cada máquina tiene siempre el mismo color (orden del catálogo),
  aunque se filtre. Verde y rojo solo dicen cumple / no cumple y van con ✓/✗.
- Una sola escala por gráfica; cada gráfica tiene su tabla.

### Reglas de negocio
- Colores: cada área y cada máquina tiene siempre el mismo color, aunque se
  filtre. Verde y rojo solo significan cumple / no cumple, y van con ✓/✗.
- Las gráficas se dibujan con Chart.js (cargado de cdn.jsdelivr.net la
  primera vez que se abre el tablero, como SheetJS para Excel).

### Capacidad (v1.21.0)
Decisión del 21 de diciembre de 2026: ver la capacidad actual de producción de
cada máquina, según lo que ha producido.

- Arriba del tablero hay un selector **Tablero de indicadores | Capacidad**,
  igual al de Paros y merma. Empieza en el tablero de indicadores.
- En Capacidad se esconden los indicadores y los filtros que no usa: periodo,
  desde, operador, comparar con el año anterior y los reportes. Quedan
  **Desde** (opcional, v1.21.4), **Hasta**, Área, Máquina y Actualizar.
- **Semana | Mes | Año** elige la gráfica; empieza por semana. Cada una tiene
  su periodo, que termina en «Hasta» (sin pasar de hoy). Por día (v1.21.0) y
  por turno (v1.21.1) se quitaron en la v1.21.2:

  | Por | Se ve |
  |---|---|
  | Semana | Todas las semanas del año de «Hasta», de lunes a domingo, desde la que trae el 4 de enero (v1.21.3; antes, las últimas 26). El promedio es con todas las semanas completas del año. Abajo dice el mes |
  | Mes | Los últimos 12 meses |
  | Año | Desde 2024 |

- Hay una tarjeta por máquina, en el orden del catálogo (por área). Cada una
  trae:
  - Una gráfica de barras con los metros producidos por periodo, en el color
    de su área y con su propia escala. Una línea punteada marca el promedio.
  - La **capacidad**: el promedio por periodo trabajado. Solo cuentan los
    periodos completos y con producción; un domingo sin trabajo no baja el
    promedio por día.
  - El **mejor** periodo, el **último** trabajado y lo que da **por turno**,
    con los turnos por periodo.
- El periodo en curso (o el que corta «Hasta») se ve más claro y no cuenta en
  el promedio, el mejor ni el último.
- **Desde (opcional, v1.21.4)**: para algo muy específico. Vacío, todo es como
  arriba. Con fecha, se ve del periodo donde cae «Desde» hasta «Hasta», aunque
  sea más de un año.
  - El periodo que corta «Desde» se ve más claro y no cuenta.
  - Antes de 2024 no hay datos.
  - Si «Desde» es después de «Hasta», se avisa y no se usa.
  - «Quitar «Desde»» lo vacía.
  - Es de Capacidad; el tablero de indicadores tiene su propio «Desde».
- Al pasar el ratón o tocar una barra se ven el periodo, los metros y los
  turnos.
- Solo cuentan los turnos cerrados, de las máquinas que el usuario ve por su
  departamento (SPEC-002). Las máquinas sin producción cerrada en el periodo
  se nombran abajo.
- «Ver en tabla» resume todas las máquinas: promedio, mejor, último, por
  turno, periodos trabajados y total.

---

# SPEC-015 — Exportación a Excel

**Estado:** implementado (v1.0.0)

### Por qué
Los tableros y el análisis que hoy salen del Excel deben seguir funcionando
sin doble captura.

### Reglas de negocio
- **Formato «Base de datos»:** una hoja por área (REPORTE IMPRESIÓN, REPORTE
  LAMINADORA, REPORTE DEPURADORA y las de acondicionado), **con las mismas
  columnas y en el mismo orden que el Excel 2026**, un renglón por tramo. Los
  conceptos se ponen en su columna; los conceptos nuevos (SPEC-013) van en
  columnas agregadas **al final**, después de todas las del Excel, para no
  mover ninguna columna que usen los tableros.
- **La cantidad** es lo que se capturó como producción de la OP. En
  impresión, laminadora y depuradora se llama como en el Excel 2026 («Metros
  impresos», «Metros laminados», «Metros depurados»; en depuradora, «Metros
  impresos» son los que llegaron a depurar). En las pestañas sin formato del
  Excel 2026 (refilado, pegado, revisado, corte) lleva el nombre del área, el
  mismo que ve el supervisor al capturar: «Metros refilados», «Metros
  pegados», «Metros revisados», «Piezas cortadas» (v1.24.2; antes decía
  «Cantidad»). Si el administrador cambia ese nombre en Catálogos → Áreas, el
  Excel lo sigue. La importación de esas pestañas también reconoce ese nombre.
- Columnas nuevas al final: detalle de paros, detalle de merma, causa
  principal y explicación del turno, nómina del supervisor, origen (app o
  Excel), anulado (solo si el administrador incluye los anulados) y **Cliente**
  (v1.24.5, decisión del 30 de diciembre de 2026).
- **Cliente**: de la galería de etiquetas de Calidad, la misma de la captura.
  Una OP capturada en la app ya lo trae; para las importadas del Excel se busca
  su etiqueta en la galería al exportar, una vez por etiqueta (con el mismo
  respaldo de los primeros cinco caracteres). Si la etiqueta no está, queda
  vacío; si la galería no contesta, también, y la app avisa cuántas.
- **Nombre etiqueta** (y «Clave», que repite el nombre): el que trae la OP. Si
  viene vacío (lo importado de un Excel que no lo tenía), el de la galería de
  Calidad, con la misma búsqueda (v1.24.6).
- **Tipo de etiqueta, Pzas producidas y Metros 2** (v1.24.10, decisión del 30
  de diciembre de 2026). Salen de la etiqueta como en el Excel 2026: los datos
  que trae la OP (los capturados en la app) y, si le faltan (lo importado del
  Excel), los de la galería de Calidad, con la misma búsqueda.
  - Tipo: la letra E, M o A («Manga Flexo» → M). Si la galería trae otro tipo,
    tal cual. Solo se llena en el Excel: el reporte y sus indicadores no
    cambian.
  - Pzas producidas = metros buenos × repeticiones ÷ (desarrollo en cm ÷ 100);
    vacío si los metros buenos son negativos.
  - Metros 2 = metros de la máquina (los impresos en impresión) × (eje en cm ÷
    100) × repeticiones. Va en las pestañas que tienen la columna (impresión y
    depuradora).
  - Sin la etiqueta en la galería, o sin esos datos, quedan vacíos.
  - Revisado contra los valores del Excel 2026: las piezas coinciden en 4,188
    de 4,189 renglones y los metros² en los 11 que el Excel tenía.
- Los calculados (velocidad, disponibilidad, productividad, merma,
  cumplimiento, tiempo de cambio, metros buenos, piezas…) se escriben como
  valores con las fórmulas del Anexo B. La merma de cada OP usa los tramos de
  la OP dentro del periodo exportado, como el SUMIFS del Excel.
- Hojas adicionales: turnos no trabajados, explicaciones de no cumplimiento,
  acciones.
- Se exporta por rango de fechas, área y máquina.

---

# SPEC-016 — Importación del histórico

**Estado:** implementado (v1.1.0)

### Actor
`ADMIN`.

### Flujo principal
1. Sube el Excel de un año (2024, 2025, 2026…), o el de acondicionado.
2. La app lee las hojas REPORTE IMPRESIÓN, REPORTE LAMINADORA y REPORTE
   DEPURADORA, y desde la v1.11.0 REPORTE REFILADO, REPORTE PEGADO, REPORTE
   REVISADO y REPORTE CORTE (SPEC-020), **por nombre de columna, no por
   posición**. Cuando una columna puede llamarse de dos formas, manda la
   primera de la lista.
3. Muestra el resumen: renglones por hoja y por mes, renglones con error,
   renglones que ya existen.
4. El administrador confirma y se graba por mes.

### Reglas de negocio
- **Las columnas cambian de un año a otro.** El archivo 2025 trae cuatro
  columnas de errores al principio y no tiene las de sustrato; el 2026 sí.
  Por eso se lee por encabezado.
- **No se duplica.** La llave de un renglón es fecha + máquina + turno + OP +
  hora de inicio + número de empleado. La hoja de laminadora del archivo 2026
  trae también renglones de 2025: los que ya existen se saltan.
- **Nombres de supervisor** (v1.24.7, decisión del 30 de diciembre de 2026).
  El Excel trae al supervisor escrito a mano («Oscar», «Jared»…) y sin nómina.
  En Catálogos → Importar histórico → «Nombres de supervisor» (solo el
  administrador):
  - «Revisar los nombres» lee los resúmenes de todos los meses y junta lo
    importado por nombre (sin distinguir mayúsculas, acentos ni espacios), con
    cuántos turnos tiene. Lo capturado en la app no se toca.
  - Para cada nombre se escribe la **nómina** del supervisor; la app dice su
    nombre del padrón (si no está, no deja aplicar). Se proponen las nóminas
    de lo capturado en la app: el nombre completo igual, o el único supervisor
    que tiene esas palabras («Omar» → HERRERA DIAZ OMAR, «sugerido: revísalo»).
  - **Aplicar** pide confirmar y corrige, en el reporte y en el resumen de cada
    turno importado con ese nombre, `supervisorNombre` (el del padrón) y
    `supervisorNomina`; guarda cómo venía en `supervisorExcel`. La equivalencia
    queda en `catalogos/aliasSupervisor/<NOMBRE>` = {nomina, nombre, excel}, y
    las siguientes importaciones la usan.
  - **Nombre a mano** (v1.24.8): si no hay nómina, o la nómina ya no está en el
    padrón (alguien que ya no trabaja aquí), se escribe el nombre completo a
    mano (se guarda en mayúsculas). Se aplica con la nómina, si la hay, o sin
    ella; la equivalencia queda con `aMano: true` y no se propone a otros
    nombres. Una nómina que no está en el padrón sin nombre a mano no se aplica.
  - Si se deja vacío un nombre ya corregido (sin nómina y sin nombre a mano),
    regresa a como venía en el Excel y se borra la equivalencia.
  - Así el Excel exportado lleva «Supervisor» y «Supervisor (nómina)».
- **Hora estimada** (v1.24.4, decisión del 30 de diciembre de 2026). A un
  renglón sin hora de inicio o de fin se le estima con sus «Minutos del
  turno», en el orden del Excel:
  - Si solo falta una, sale de la otra.
  - Si faltan las dos, la OP empieza donde terminó la anterior del turno; las
    que van antes de la primera con hora terminan donde empieza la siguiente.
  - Si ninguna OP del turno tiene hora, la primera empieza a la hora en que
    inicia el turno (06:00, 14:00 o 21:30; en acondicionado de 12 horas, el de
    su jornada).
  - Sin minutos no se estima.
  - Queda marcada `horaEstimada: true`. El detalle dice «hora estimada» y la
    captura avisa «Hora estimada al importar»; si alguien la corrige, la marca
    se quita. La revisión dice cuántas se estimaron.
  - Los indicadores no cambian: salen de los minutos. Al abrir o corregir el
    reporte, la app ya calcula los minutos con esas horas; sin ellas daba 0.
  - La llave para no duplicar usa la hora como venía en el Excel (vacía), así
    que reimportar el mismo archivo no duplica.
- Se importan los **datos capturados**, no los calculados: la app recalcula
  los indicadores (R6) y guarda aparte los del Excel para comparar. Si
  difieren, se listan.
- **Claves del Excel.** El Excel escribe LAM y DEP; Mantenimiento, LAM1 y
  DEP1. Una tabla editable (`catalogos/alias`, Catálogos → Máquinas → Claves
  del Excel) traduce al importar y regresa la clave del Excel al exportar, para
  que el archivo exportado siga pareciéndose al de hoy.
- Fechas mal escritas (en 2026 hay una «01/10//2026» y una de 1900) se
  reportan y no se importan hasta corregirse. Lo mismo una máquina que no está
  en el catálogo de Mantenimiento (en 2026: FL5, FL6, FL7, L1, L3, L4) o un
  turno que no es 1, 2 o 3.
- Una columna de concepto que el catálogo no reconoce no se pierde: se importa
  como «Otro» con el nombre de la columna como descripción, y se avisa antes de
  importar.
- Se importa en el mes de la fecha escrita. La hoja de laminado del archivo
  2026 trae tres renglones con fecha de febrero de 2025; se importan ahí.
- Lo importado lleva `origen: excel` y el nombre del archivo.
- Un año importado cuenta en el tablero y en la comparación anual, pero no
  genera pendientes ni pide explicaciones.

### Deshacer una importación (v1.5.1)
Decisión del 9 de diciembre de 2026: si lo cargado se ve raro, el
administrador lo quita completo, y **lo capturado en la app siempre
prevalece**.

1. Catálogos → Importar histórico → «Cargas hechas»: cada carga con su
   archivo, fecha, quién y cuántos renglones. «Deshacer» actúa sobre el
   **archivo** (todas sus cargas).
2. Primero revisa, sin borrar nada: cuántos turnos y renglones se borrarían,
   de qué meses, cuáles se conservan y por qué, y cuántos turnos de la app hay
   (que no se tocan).
3. El administrador confirma; se borra mes por mes.

Reglas:
- Solo se borra un turno con `origen: excel` **y** `archivo` igual al que se
  deshace. Un turno de la app (`origen` distinto de `excel`, o sin `origen`)
  nunca se escribe, ni su resumen, ni sus acumulados de OP.
- De cada turno borrado se quitan su reporte, su resumen y sus acumulados de
  OP; nada más.
- Se **conserva** (y se lista) un turno importado de ese archivo que:
  se corrigió en la app (tiene historial), se explicó en la app (tiene «por
  qué no se cumplió»), tiene acciones ligadas, está anulado, o mezcla
  renglones de otro archivo. Si se quiere quitar, se anula desde Reportes.
- Antes de borrar cada mes se vuelve a leer y a revisar: si algo cambió desde
  la revisión, ese turno no se borra.
- Los indicadores ya guardados de los turnos de la app no se recalculan (por
  ejemplo, la merma acumulada de una OP que también tenía renglones del Excel):
  se quedan como se capturaron.
- La carga queda marcada como deshecha en `importaciones` (cuándo, quién,
  cuántos turnos y renglones, cuántos se conservaron).
- Se recupera volviendo a importar el mismo archivo.
- Desde la v1.5.1 cada renglón importado guarda su `archivo` y la carga guarda
  sus meses, para revisar solo esos meses; las cargas anteriores revisan
  todos los meses desde enero de 2024.

### Volumen
| Año | Impresión | Laminado | Depurado |
|---|---|---|---|
| 2025 | 4,670 | 94 | 69 |
| 2026 (al 1 dic) | 5,266 | 134 | 0 |

Medido al importar 2025 y 2026 completos: 17.4 MB los dos años (reportes 12.4,
resúmenes 3.8, acumulados de OP 1.1). El plan gratuito da 1 GB.
El tablero y Reportes leen los resúmenes de un mes (unos 150 KB), no los
reportes.

En las pruebas con esos dos archivos, la productividad que calcula la app
coincidió con la del Excel en 4,752 de 4,756 renglones de 2025.

---

# SPEC-017 — Reglas de acceso a los datos

**Estado:** implementado (v1.1.0)

### Esquema
El mismo de Mantenimiento (su SPEC-061):

```
Sesión de la suite (idToken)
   ↓  POST /credencial {idToken, app: 'produccion'}
Worker mantoapp-push
   · verifica la sesión con las llaves públicas de Google
   · lee colaboradores/<nómina>: ACTIVO y con `produccion` en apps
   · firma una credencial de impredimex-produccion con nómina y papel
   ↓
signInWithCustomToken en impredimex-produccion
   ↓
Reglas: auth.token.app == 'produccion', .nomina, .rol
```

Para el catálogo de máquinas se pide una **segunda credencial** con
`{idToken, app: 'produccion', base: 'manto'}`: el worker la firma con la
cuenta de servicio de `impredimex-mantoapp` (`SA_MANTOAPP`), con las mismas
claims. Las reglas de Mantenimiento le dejan a `app: 'produccion'` leer
`manto_db/maquinas` y nada más; no escribe. `base` solo se acepta con
`app: 'produccion'`.

La galería de etiquetas se lee con sesión anónima en `impredimex-procesos`,
como hoy la lee Calidad.

### Reglas de la base (resumen)
- Sin credencial no se lee nada. **No hay sesión anónima**, desde la v1.
- `CONSULTA` lee todo `prod/` salvo los anulados, no escribe. La lectura se
  da nodo por nodo: en Realtime Database un permiso dado en `prod/` no se
  podría quitar en `anulados/`.
- `SUPERVISOR` escribe reportes, tramos, turnos no trabajados, explicaciones
  y acciones; modifica solo los reportes que él capturó, mientras están en
  borrador y dentro del plazo (SPEC-012). Un reporte cerrado ya no lo escribe,
  ni su resumen. Desde la v1.15.0 también borra esos borradores, con su
  resumen, para pasarlos a otro turno (SPEC-004).
- `ADMIN` escribe todo, incluidos catálogos e importación.
- Los resúmenes y acumulados por OP solo se escriben junto con su reporte
  (escritura en un solo paso).

### Cambios fuera de esta app
1. **Worker:** aceptar `app: 'produccion'`, con un secreto nuevo
   `SA_PRODUCCION` (cuenta de servicio de `impredimex-produccion`), y
   `base: 'manto'` para el catálogo de máquinas (Mantenimiento 2.20.1).
2. **Reglas de Mantenimiento:** `manto_db/maquinas` legible para
   `app: 'produccion'` (Mantenimiento 2.20.1).
3. **RRHH:** agregar Producción a `APPS_SUITE`.
4. **Portal:** agregar Producción al catálogo (respaldo y colección `apps`).

---

# SPEC-018 — Consumo de datos

**Estado:** implementado (v1.0.0)

### Reglas de negocio
- Los reportes se guardan **por mes** (`prod/reportes/<AAAA-MM>/…`).
- Al abrir, la app escucha solo el día en curso y el anterior.
- Cada reporte cerrado actualiza **en la misma escritura**:
  - `prod/resumen/<AAAA-MM>/<fecha>_<máquina>_<turno>`: totales del turno
    (cantidad, minutos, paros por concepto, merma por concepto, indicadores,
    causa principal). Es lo que lee el tablero. `L`, `M`, `P`, `merma` y los
    indicadores son sin corridas de prueba; lo de prueba va aparte en
    `prueba: {tramos, L, M, P, merma}`, y Reportes lo suma al mostrar.
  - `prod/ops/<OP>_<máquina>`: acumulado de la OP para la merma (SPEC-008).
- Un año de resúmenes pesa una fracción de los reportes; un año de reportes,
  unos 4 MB. El tablero de un año descarga los resúmenes, no los reportes.
- Catálogos: se descargan una vez por sesión. Las máquinas de Mantenimiento,
  una vez al abrir (unos 5 KB). Las etiquetas de Calidad, de una en una al
  capturar, y cada una se recuerda mientras la app está abierta.
- Respaldo: el mismo mecanismo de Mantenimiento (script diario a Drive y botón
  para el administrador), ver «Trabajo pendiente de definir».

---

# SPEC-019 — Encabezado, instalación y aspecto

**Estado:** implementado (v1.0.0)

- Encabezado estándar de la suite (SPEC-035 de RRHH): «IMPREDIMEX /
  PRODUCCIÓN», nombre y puesto desde 760 px, panel de nómina con Ir al portal
  y Cerrar sesión. 56 px de alto en el teléfono.
- Colores de la suite: azul `#003580`, `#002060`, `#1A4D9A`, `#E8EEF8`; rojo
  `#C8102E`; fondo `#F4F7FC`.
- Instalable como aplicación (manifest, íconos, service worker con caché por
  versión).
- Pantalla de marca mientras se confirma la sesión compartida, como Control de
  Procesos.

---

# SPEC-020 — Acondicionado

**Estado:** implementado (v1.10.0, fase 1: captura; v1.11.0, fase 2: importación del Excel 2026)

### Por qué
Refilado, Pegado, Revisado y Corte se capturan en «Captura acondicionado
2026.xlsx», una pestaña por área. En 2026 son 9,155 renglones, unos 17
reportes de máquina y turno al día. En las cuatro pestañas se borró la
columna de metros recibidos: el Excel no da merma de ningún área en 2026, ni
velocidad, productividad o cumplimiento de refilado. Decisiones del 12 y 13
de diciembre de 2026 (propuesta en el doc «Propuesta: captura de
Acondicionado en la app de Producción»).

### Qué queda igual que en impresión
El reporte de turno (SPEC-006): máquina, fecha y turno, con un tramo por OP;
operador por nómina, etiqueta de la galería, paros con su detalle, borrador,
cierre con explicación, correcciones, Pendientes, tablero y reportes. Los
objetivos son por máquina, con vigencia, y la disponibilidad objetivo sale
como en impresión: metros por turno ÷ (velocidad × minutos del turno). Las
reglas de la empresa de disponibilidad (SPEC-008) aplican igual.

### Las cuatro áreas
| Área | Qué se captura | Merma | Objetivos (Excel 2026) |
|---|---|---|---|
| Refilado (REF1–REF3) | Metros refilados | Metros por concepto; se evalúa | 210 m/min, 55,000 m por turno, merma 0.8% |
| Pegado (PEG1–PEG3) | Metros pegados | kg por concepto | 350 m/min, 125,000 m (PEG3: 30,000), merma 1.4% |
| Revisado (REV1–REV4, REV6, REV8) | Metros revisados | kg por concepto | 150 m/min, 45,000 m, merma 1% |
| Corte (COR1–COR3) | Piezas cortadas | kg por concepto | 22 m/min, 7,000 m, merma 1% |

Indicadores: velocidad, disponibilidad, productividad, merma y cumplimiento.
Sin tiempo de cambio, como su Excel. Turnos esperados: 1 y 2 de lunes a
sábado.

### Corte: piezas a metros
Los metros son piezas × desarrollo de la etiqueta (cm) ÷ 100, como el Excel.
El desarrollo sale de la galería de Calidad; si no lo trae, el supervisor lo
escribe en el tramo y la app dice que fue a mano. Todos los indicadores de
corte van en metros.

### Merma
- **Fórmula:** conceptos de merma ÷ metros procesados, igual que impresión.
- **Unidad por área:** `mermaUnidad` = `kg` o `metros`, y `mermaMetrosDesde`
  (fecha) cuando pasa a metros; se cambia en Catálogos → Áreas. Cada reporte
  guarda la unidad con que se creó (`mermaUnidad`), así un cambio no altera los
  anteriores. Pegado, revisado y corte la pesan en kg y deben pasar a metros a
  corto o mediano plazo.
- **Mientras sea en kg no se evalúa:** sin % de merma, no cuenta como
  incumplida, y el **cumplimiento sale de velocidad, disponibilidad y
  productividad** (promedio de tres). El tablero no la suma en la merma.
- **Merma estimada en metros** (solo se muestra): metros = kg × 1000 ÷
  (micras × densidad × eje en m). El tramo guarda de la galería el eje
  (`Med_eje`) y los sustratos (`Sustrato1`–`3`); las micras salen del código
  (PETG40H = 40). La densidad está en Catálogos → Áreas → Materiales (PETG
  1.30, PVC 1.38; PETG240 se toma como 40 micras, por confirmar). Si falta un
  dato, la app dice cuál. Con la galería de 2026 se convierten 9 de cada 10
  renglones.
- **Merma de otro proceso:** un concepto puede tener `origen` por área (a quién
  se le carga cuando se captura ahí): IMPRESION, REFILADO, PEGADO o ANTERIOR.
  Se ve en el reporte, en su propio grupo, pero no cuenta en la merma del área
  que la encontró. Ejemplos: defectos de pegado en revisado → pegado; mal
  refilado en pegado → refilado; falla de adhesivo en corte → pegado; defectos
  de impresión en refilado, revisado y corte → impresión. El arranque de corte
  sí es de corte. Cargarla a la máquina que la generó, por OP, es la fase 3.

### Turnos de 12 horas
En 2026 el 22% de los días-máquina fueron de 12 horas, solo de lunes a
viernes, y no se decide por área ni por semana. Por eso la **jornada se elige
en cada reporte** (`jornada`: 8 o 12):

| Turno | 8 horas | 12 horas |
|---|---|---|
| 1 | 06:00 a 14:00 | 06:00 a 18:00 |
| 2 | 14:00 a 21:30 | 18:00 a 06:00 |

- Al elegir máquina y fecha, la app propone la jornada que tuvo esa máquina el
  último día de lunes a viernes antes; el sábado propone 8 horas. Si el
  supervisor ya eligió turno, no lo cambia.
- Las horas de cada OP se revisan contra la ventana de esa jornada
  (`fueraDeTurno` con jornada). Dentro del reporte se puede cambiar.
- La producción esperada sale de los minutos capturados; la disponibilidad
  objetivo es la del turno 1 o 2.
- Turnos por capturar (antes Pendientes): si el viernes la máquina trabajó
  de 12 horas, el sábado solo espera el turno 1.
- Impresión no cambia: un turno de 12 horas se captura como dos reportes.

### Catálogo
- Semilla: las cuatro áreas (apagadas), 17 conceptos nuevos (5 de paro y 12 de
  merma), 28 existentes que se abren a estas áreas, el orden de los botones por
  área según el uso de 2026 (`ordenEn`), la columna del Excel de cada concepto
  en cada pestaña, los objetivos de las 15 máquinas y los materiales.
- **«Cargar catálogo de acondicionado»** (Catálogos → Áreas): agrega todo eso a
  una base que ya tiene catálogos sin pisar lo editado. Los conceptos que ya
  existen solo se abren a estas áreas; las máquinas que ya tienen objetivos o
  turnos los conservan; las áreas quedan activas o apagadas como estén.
- Los auditores de Calidad («Auditor 1» y «Auditor 2» de corte) no se llevan:
  son del rol de Calidad.

### Resumen del turno
Además de lo de SPEC-018: `jornada`, `mermaUnidad`, `mermaKg` (merma propia en
kg), `mermaEst` ({m, L, kgSin}: metros estimados, metros producidos de los
tramos que se pudieron estimar y kg que no) y `mermaPrevia` (por origen, en la
unidad del área).

### Importación del Excel (fase 2, v1.11.0)
Con el mismo flujo de SPEC-016 (Catálogos → Importar histórico, por nombre
de columna, sin duplicar, `origen: excel`, «Deshacer importación»), más:
- **Antes, el catálogo de acondicionado.** Sin él (`catalogos/acondicionado`)
  no se importa ninguna de las cuatro pestañas: no se sabría que la merma de
  pegado, revisado y corte viene en kg.
- **Encabezados:** cada pestaña tiene el suyo en otro renglón (4, 8, 7 y 7);
  se busca el renglón con «Fecha» y «Máquina». La cantidad es «Metros
  procesados» (refilado y revisado), «Metros pegados» (pegado) y «Total de
  piezas» (corte). «# empleado», «Cometarios» y «Comentarios» se reconocen.
- **Columnas:** cada concepto guarda su columna en cada pestaña. Si la base
  tiene un catálogo anterior, también vale la columna de la semilla. Dos
  columnas pueden ir al mismo concepto y se suman: «Falta de MP» y «Falta de
  Core» de pegado, y su «Mal refilado» con el «Mal refilado previo a pegar».
  Los «eventos de impresión no registrados» de refilado y Manchas, Registro
  movido y Velo de pegado son merma que se le carga a impresión; «Arranque de
  impresión» de refilado también. Una columna sin concepto solo se avisa si
  trae datos.
- **Máquina:** se quitan los espacios («PEG 1» → PEG1); «ref1» entra como
  REF1. «RFE3», «CO1» o vacía no se importan.
- **Corte:** el desarrollo es metros procesados ÷ piezas × 100 del mismo
  renglón; si no hay metros, el de la pestaña «BASE DE DATOS».
- **Etiqueta:** de «BASE DE DATOS» salen el eje y los sustratos (para la
  merma estimada) y el tipo cuando la pestaña no lo trae.
- **Jornada:** de 12 horas si el turno 1 termina después de las 14:40 o el
  turno 2 empieza a las 17:30 o después; si no, de 8.
- **Unidad:** cada turno guarda la de su área en su fecha (`mermaUnidad`).
- **Avisos** (se importa, pero hay que revisarlo en el Excel): texto en una
  celda de número («.316.20»), que no se importa, y más de 720 minutos en un
  renglón, que se importa como está.
- No se compara con lo que calculó el Excel: en 2026 perdió la columna de
  metros recibidos.
- **Recalcular** (SPEC-008) también pasa por la conversión: piezas a metros,
  solo la merma propia y sin evaluar la de kg.

Con el archivo de 2026 (al 11 de diciembre): 9,152 renglones en 4,957 turnos,
1,101 de ellos de 12 horas, en 10 segundos en las pruebas. No entran 8: 5
fechas escritas como texto («2108/2026», « 03/08/2026»), RFE3, CO1 y uno sin
máquina. Avisos: 8 textos en celdas de número y 49 renglones de más de 720
minutos. La merma de refilado de 2026 da 0.25%, contra 0.8% de objetivo.

### Pendiente (fase 3)
- Tablero y reportes con el grupo Acondicionado y la merma de otro proceso
  cargada, por OP, a la máquina que la generó.

---

# SPEC-021 — Captura en tres pasos

**Estado:** implementado (v1.16.0; indicadores y análisis por OP, merma en 0
y Comedor en v1.23.0). Sustituye la pantalla de captura de
SPEC-006 y SPEC-007, y la ventana de SPEC-009. Lo que se guarda, las fórmulas,
las reglas de la empresa, el tablero y los reportes no cambian.

### Por qué
Decisión del 16 de diciembre de 2026, sobre un prototipo probado por el
gerente de operaciones: la captura tenía muchos pasos y particularidades donde
el supervisor se confundía u omitía algo. La captura de datos debe ser muy
sencilla para que el supervisor se enfoque en las causas y el análisis.

### Turnos por capturar
- Al entrar a Captura, el supervisor ve **las máquinas del turno que va por la
  hora**, en lugar de elegir área, máquina, fecha y turno. Salen del esquema de
  cada máquina (SPEC-004) y de lo que puede ver por su departamento (SPEC-002).
  Una máquina sale si tiene ese turno en sus turnos esperados (Catálogos →
  Turnos esperados) o si ese turno ya tiene reporte o marca de no trabajado.
- El encabezado dice el turno, la **fecha escrita** («Turno 2 · Miércoles
  16/12/2026, 14:00 a 21:30»), nunca «hoy» ni «ayer», y cuántas máquinas están
  listas. **Para otro turno u otro día se toca el turno o la fecha** (v1.17.0).
  El supervisor elige los días que siguen en plazo (desde ayer; el lunes,
  desde el sábado); el administrador, cualquier día. Un turno que
  todavía no empieza no se captura.
- Cada máquina dice su estado: por capturar o atrasado (con su plazo),
  borrador (y de quién, si no es suyo), cerrado (en objetivo o explicado) o no
  trabajado. Pasado el plazo (SPEC-012), lo que falta se ve pero el supervisor
  ya no lo abre.
- Tocar una máquina abre su reporte. Desde esta lista no se puede abrir un
  turno equivocado. Una máquina en no trabajado abre su registro, con «Sí se
  trabajó: capturar el reporte».
- **Otra máquina** abre una que no tiene ese turno programado (por ejemplo
  RT5), en el turno que se ve.
- Al volver de un reporte con ‹, la lista es la del turno de ese reporte; al
  entrar de nuevo a Captura, la del turno que va por la hora.
- Laminadora 1 y Depuradora 1 se programan como las flexos (lunes a viernes
  tres turnos, sábado turnos 1 y 2; decisión del 16 de diciembre de 2026). En
  una base de antes, el primer administrador que entra con la v1.17.0 las
  programa, una sola vez y solo si no tenían ningún turno
  (`catalogos/migraciones/esquemaLamDep`). Después se ajustan en Catálogos.
- Arriba de la lista, los turnos **reabiertos** para corregir (SPEC-012,
  v1.19.0): el supervisor ve los suyos; el administrador, todos los que
  esperan corrección. Cada uno dice el motivo y cuándo vence.

### Los tres pasos
El reporte se captura en tres pasos, con un botón por paso arriba:
**Producción → Paros y merma → Análisis y cierre**. El de Paros y merma se
abre cuando la producción está completa; el de Análisis, cuando **todas las
OP están guardadas**. Lo capturado se guarda solo en el equipo y se envía; ya
no hay «Guardar máquina».

**1. Producción.** Solo lo que trae el reporte del operador: nómina, OP,
etiqueta, cantidad y horario. El horario de la primera OP viene con el del
turno. «+ Corrió otra OP en este turno» agrega una OP que termina cuando
termina el turno: al escribir a qué hora empezó, la OP anterior termina a esa
hora. Minutos y tipo de etiqueta se calculan solos; el tipo se pide a mano solo
si la galería no lo dice. Sustrato, comentarios y corrida de prueba quedan
plegados. «Sigue la OP del turno anterior» llena operador, OP y etiqueta con la
última OP del turno anterior de esa máquina. «Este turno no se trabajó» marca
el turno con su causa (SPEC-010) mientras no tenga reporte. En acondicionado,
cambiar la jornada mueve el horario propuesto de una OP en blanco; lo
capturado no se mueve.

**2. Paros y merma, por OP.** Si corrió más de una OP, primero se elige la OP;
luego «Paros» o «Merma». La lista, la barra del tiempo de la OP y los botones
para agregar son de esa OP. Los paros se comparan contra el tiempo de esa OP.
Cada concepto se agrega en una ventana que pide la cantidad y, en ese momento,
el detalle que exige (SPEC-005, con su mínimo): el botón no deja agregarlo
hasta tenerlo y dice qué falta. Tocar un concepto de la lista lo corrige o lo
quita.
- **La ventana siempre agrega lo capturado** (v1.23.0). La app guarda sola
  unos 4 segundos después de cada cambio y, al terminar, cambia los datos del
  reporte por los que se enviaron. Antes, si eso pasaba con la ventana abierta,
  «Agregar» anotaba en la copia vieja y el paro o la merma se perdía. Ahora la
  ventana busca la OP en los datos vigentes al dar «Agregar» o «Quitar de la
  lista». Lo mismo al poner el nombre del operador y lo que dice la galería de
  etiquetas.
- **Comedor** (v1.23.0, decisión del 29 de diciembre de 2026): los botones
  rápidos son 15, 30 y 45 minutos. La caja para escribir otro tiempo se queda
  para casos especiales. Los demás paros siguen con 5, 10, 15, 20, 30, 45, 60
  y 90.
- **Guardar OP.** Cada OP se guarda con el botón de abajo cuando no le falta
  nada (producción, detalle de cada concepto, paros dentro de su tiempo); la
  app pasa a la siguiente sin guardar. En la última, el botón guarda y pasa al
  análisis. Una OP guardada lleva `guardada: true`; **cualquier cambio en ella
  la deja sin guardar**, y el análisis se vuelve a cerrar hasta guardarla.
- **Merma en 0** (v1.23.0): al guardar una OP sin merma, la app pregunta «La OP
  no tiene merma. ¿Es correcto que la merma quede en 0?». **Sí, no hubo
  merma** la guarda y anota `mermaCero: true` en la OP, para no volver a
  preguntar aunque se guarde otra vez. **No, capturar merma** no la guarda y
  abre la pestaña Merma de esa OP. Agregar merma quita la marca; si después se
  quita toda, vuelve a preguntar. En todas las áreas.
- En acondicionado la merma se captura igual, con lo propio del área y lo que
  viene de otro proceso por separado, en kg o metros según el área (SPEC-020).

**3. Análisis y cierre.** El resultado del turno contra el objetivo (solo los
indicadores que el área usa) y dónde se perdió el tiempo, por categoría y con
la OP de cada paro.
- **Pestañas por OP** (v1.23.0): con dos o más OP que cuentan, la tarjeta de
  indicadores tiene «Turno completo» (abierta al entrar) y una pestaña por OP
  («OP 1 · 8», «OP 2 · 6»), con ✓ o ✗. Cada OP muestra sus indicadores contra
  su objetivo, con «Cumple / Debajo». Es solo para verlas por separado: el
  turno se evalúa completo. Cuenta solo lo que esa OP hizo en este turno; el
  tiempo sin OP no es de ninguna OP y solo está en «Turno completo». Las
  corridas de prueba no tienen pestaña. «¿Dónde se perdió el tiempo?» muestra
  lo de la pestaña que se ve.

Si el turno quedó debajo del objetivo, **«¿Por qué no se cumplió?» se explica
por OP** (v1.23.0, decisión del 29 de diciembre de 2026):
- Cada OP con algún indicador debajo (los suyos, en este turno) es un
  apartado, aunque el turno cumpla ese indicador. Si el turno cumple, no se
  pide nada, aunque una OP haya quedado debajo.
- Lo que el turno tiene debajo y ninguna OP (lo bajó el tiempo sin OP) va en
  un apartado **Turno completo**.
- Con dos o más apartados, van en pestañas con • (falta) o ✓ (listo). Elegir
  una OP en la tarjeta de indicadores abre su apartado, y al revés.
- Cada apartado lleva su causa principal, sus sucesos y sus indicadores, con
  las mismas reglas de abajo. La causa sugerida es la de esa OP.
- Al intentar cerrar, la barra dice qué falta en cada OP («OP 2 · 6:
  registrar al menos un suceso») y abre la primera a la que le falta.
- **La causa del turno**, la que usa el tablero, es la del apartado donde se
  perdió más tiempo: los paros de la OP; en «Turno completo», el tiempo sin OP.

En cada apartado:
- **Causa principal**: la sugerida (SPEC-009) y las categorías con tiempo en el
  turno como botones; las demás en «Otra causa…».
- **Sucesos.** Cada cosa que pasó se registra por separado: **tipo de suceso**
  (lista), **comentario** (al menos 35 caracteres) y **a qué indicador
  incumplido le pegó** (uno o más; casillas «Prod.», «Vel.», «Disp.»,
  «Merma», «Cambio» en una línea). Se pueden agregar varios por turno. Así se
  pueden agrupar causas parecidas, que en un texto libre no se podía.
- **Cada indicador incumplido debe quedar explicado por al menos un suceso.**
  Si alguno no lo está, la app lo dice y no deja cerrar.
- Acciones (SPEC-011), opcional, como antes.
- La productividad de 150% a 250% se confirma aquí, antes de cerrar (SPEC-006).
- Si todo cumple, solo se cierra.

Al cerrar, el turno queda de solo lectura y la app ofrece la siguiente máquina
por capturar del mismo turno.

El administrador que corrige un turno cerrado (SPEC-012) entra al análisis,
con todas las OP guardadas y lo que se explicó. «Guardar corrección» se
activa con un cambio y pide el motivo.

### Tipos de suceso
Catálogo `catalogos/tiposSuceso` (R1), que el administrador edita en
Catálogos → Causas. Semilla: Falla de materia prima · Fallo no permite correr a
velocidad ideal · Sin personal auxiliar · Falla de grabados / rodillos ·
Surtimiento de materia prima · Falta de muestra para liberar · Falta o fallo de
herramental · Abastecimiento de tintas · Falla de condiciones de tintas. Si la
base no lo tiene, la app usa la semilla y la graba la primera vez que entra un
administrador.

### Datos
`noCumplimiento` agrega `sucesos: [{tipo, tipoNombre, comentario,
indicadores: [ids]}]`. `explicacion` se sigue llenando, con los sucesos en
texto, para la exportación y los reportes de antes; `secundarias` ya no se
captura. El borrador del análisis se guarda en el reporte como `analisis`
mientras el turno está en borrador. Un reporte de antes de esta versión se
corrige con el formato nuevo: su explicación entra como primer suceso. La
exportación agrega la hoja **SUCESOS**, un renglón por suceso.

Desde la v1.23.0 (por OP):
- `noCumplimiento.secciones: {<OP o 'turno'>: {titulo, orden, op,
  indicadores, causaPrincipal, causaSugerida}}`.
- Cada suceso lleva `seccion` (la OP o `turno`) y `de` («OP 1 · 8»).
- `causaPrincipal` y `causaSugerida` de arriba siguen siendo las del turno,
  para el tablero y los reportes. Con varias OP, `explicacion` dice de qué OP
  es cada parte.
- El borrador es `analisis: {sec: {<OP o 'turno'>: {causa, sucesos}}}`. Uno de
  antes (un solo análisis del turno) pasa al primer apartado.
- La exportación: NO CUMPLIMIENTO lleva un renglón por OP explicada y SUCESOS
  dice de qué OP es cada suceso. La columna **OP** va al final de las dos,
  para no mover las de antes.

### Pantalla
Misma captura en teléfono, tableta y computadora. En computadora cada OP va en
una fila (se pasa de campo con Tab), la lista de paros y los botones para
agregar quedan lado a lado, el análisis va en dos columnas y la ventana de un
concepto aparece al centro.

---

# SPEC-022 — Jornadas de 12 horas y dónde se pierde la productividad

**Estado:** implementado (v1.20.0; turno de 12 horas en v1.22.0; el tiempo sin
OP se pregunta al dar «Siguiente» desde v1.23.0).

### Por qué
Decisión del 21 de diciembre de 2026. Se dio de baja un supervisor de
impresión y los supervisores quedaron en jornadas de 12 horas, mientras unas
máquinas trabajan con operadores de 12 horas y otras en los turnos 1, 2 y 3.
Un supervisor puede tener un turno completo y parte de otro. Es temporal, pero
puede volver a pasar.

Para subir la productividad en 2027, el gerente de operaciones divide lo que
se pierde en tres:

1. **Falta de personal**: máquinas paradas.
2. **Tiempo muerto por fallas**, sin contar la falta de personal.
3. **Velocidad**: no mantener o subir la velocidad contra el objetivo.

### Los turnos siguen siendo de 8 horas
Aunque el supervisor o el operador trabajen 12 horas, los reportes se siguen
capturando por turno 1, 2 y 3. Así los objetivos y la estadística se comparan
con lo de antes. Un operador de 12 horas queda en dos turnos. Cada OP ya lleva
su operador y su horario.

### Mi jornada (Turnos por capturar)
- Arriba de la lista, **Mi jornada**: turno normal, 12 h de 06:00 a 18:00, o
  12 h de 18:00 a 06:00. La app la recuerda en el equipo, por supervisor.
  Quien solo ve acondicionado no la tiene: acondicionado tiene su propia
  jornada de 12 horas (SPEC-020).
- **Turno normal**: como antes, un turno a la vez; se cambia tocándolo.
- **De día**: el turno 1 completo y el turno 2 con «Tu parte: 14:00 a 18:00».
- **De noche**: el turno 2 con «Tu parte: 18:00 a 21:30» y el turno 3 completo.
- Con 12 horas no se elige turno, solo la fecha de la jornada. La que va por la
  hora: la de día empieza a las 06:00 y la de noche a las 18:00. A las 17:00,
  la de noche es la de la noche anterior.
- Cada turno tiene su «Otra máquina» y cuántas están listas.
- Si el supervisor abre una máquina de su parte, la primera OP trae su horario:
  14:00 a 18:00 de día, 18:00 a 21:30 de noche.
- El de día ve: «Tu parte de este turno es de 14:00 a 18:00: guarda tus OP y
  déjalo abierto. El supervisor de noche lo continúa desde las 18:00 y lo
  cierra».

### Lo que falta lo captura otro supervisor (v1.22.0; desde v1.23.0 en el paso 1)
Decisión del 21 de diciembre de 2026, para no depender de que el supervisor
elija bien «Mi jornada». Los casos son:

- **Caso 1**: tres supervisores; cada uno captura su turno completo.
- **Caso 2**: dos supervisores en turnos de 12 horas. El supervisor 1 hace el
  turno 1 completo y el turno 2 de 14:00 a 18:00. El supervisor 2 termina el
  turno 2 de 18:00 a 21:30 y hace el turno 3 completo.

Comportamiento:

- **Turno completo**: se cierra como siempre.
- **Las OP no llegan al inicio o al fin del turno** (por los horarios de cada
  turno). Desde la v1.23.0 se contesta en el paso 1, al dar «Siguiente», en el
  rato sin OP. Antes se preguntaba con una ventana al cerrar.
  - **Lo captura otro supervisor (turno de 12 horas)**: el supervisor guarda
    sus OP y, en el análisis, el botón dice **Dejar el turno al otro
    supervisor**. La tarjeta «Lo cierra el otro supervisor» reemplaza a
    «¿Por qué no se cumplió?», y los indicadores dicen «Así va el turno». Al
    darlo, se guarda **sin cerrar**, marcado en
    `continua: {porNomina, porNombre, en}`, sin volver a preguntar. Regresa a
    la lista con «Listo: queda abierto para que otro supervisor capture de
    18:00 a 21:30 y lo cierre». El análisis lo hace quien cierre el turno
    completo.
  - **La máquina estuvo parada**: se elige la causa, como en cualquier rato
    sin OP, y se cierra con eso.
- Uno reabierto (SPEC-012) es solo de su supervisor: no tiene esa opción y
  todo rato se explica.
- **En Turnos por capturar**:
  - Quien lo dejó ve «Esperando a otro supervisor: falta de 18:00 a 21:30»,
    y no se le propone como siguiente. Si lo abre, le recuerda que lo dejó
    para otro, y que si lo va a completar él, lo capture y lo cierre.
  - Los demás ven «Falta de 18:00 a 21:30 · lo dejó Ricardo · Continuar»
    (en ámbar, como por capturar), sin importar su jornada.
- Quien lo continúa tiene su OP con lo que falta y «Sigue la OP de…», captura
  su información y lo cierra. Al cerrar se quita `continua`.
- **Resumen**: `continua: {falta, porNomina, porNombre}` mientras falte algo.
- **«Mi jornada»** ya no es necesaria para esto. Solo acomoda la lista de los
  dos turnos y la hora de la OP de su parte.
- **Reglas**: sin cambios (las de la v1.20.0).

### El turno que continúa otro supervisor
- Un supervisor puede continuar el borrador de otro mientras siga en plazo.
  Uno reabierto para corregir (SPEC-012) sigue siendo solo de su supervisor.
- En Turnos por capturar, la tarjeta dice «Borrador de Ricardo · capturó hasta
  las 18:00» y el botón dice **Continuar**.
- Al abrirlo:
  - Ve quién capturó y desde dónde sigue.
  - Las OP del otro se ven cerradas («Capturó Ricardo · Ver o corregir»).
  - Ya tiene su OP, desde la hora en que terminó la última hasta el fin del
    turno, con «Sigue la OP de Ricardo» (misma OP y etiqueta, otro operador).
    Esa OP se envía cuando escribe algo.
- Cada OP guarda quién la capturó (`porNomina`, `porNombre`). El reporte sigue
  siendo de quien lo abrió (`supervisorNomina`). En `supervisores` quedan
  todos los que lo capturaron, y en `cerradoPor`, quien lo cerró.
- Quien continúa no cambia el turno de lugar ni lo marca como no trabajado.
  Eso queda para el que lo abrió.
- **Reglas** (SPEC-017): otro supervisor escribe un borrador en plazo si se
  anota en `supervisores/n<nómina>`. No puede cambiar quién lo abrió ni el
  plazo, no puede borrarlo, no puede anularlo, y no toca uno reabierto. Su
  resumen se escribe igual.

### Tiempo del turno sin OP
- **Se pregunta al dar «Siguiente: paros y merma»** (v1.23.0, decisión del 29
  de diciembre de 2026). Mientras se captura no sale nada: antes, la barra y
  las causas salían mientras se escribían las horas. Al dar «Siguiente» (o un
  paso de arriba) con un rato sin explicar, la app no avanza: muestra la barra
  y las preguntas, lleva al primer rato y la barra de abajo dice «Falta decir
  por qué no trabajó la máquina de 13:00 a 14:00». Un rato ya explicado se
  sigue viendo.
- La barra **Cómo se cubrió el turno** muestra cada OP y cada rato sin OP. Si
  capturaron dos supervisores, también dice quién capturó cada OP.
- Cada rato sin OP de 10 minutos o más pregunta **¿Por qué no trabajó?**:

  | Causa | Pide | Cuenta como | Disponibilidad |
  |---|---|---|---|
  | Falta de personal | Qué pasó (Llegó tarde, Falta, Permiso, Incapacidad, Apoyo en otra máquina, Vacante sin cubrir, Otro) y, opcional, la nómina de quien debía trabajar | Falta de personal | No se le cuenta |
  | Sin programa | — | No es pérdida | No se le cuenta |
  | Mantenimiento | Folio de OT (opcional) | Tiempo muerto por fallas | Se le cuenta |
  | Sin materia prima | Qué faltó (opcional) | Tiempo muerto por fallas | Se le cuenta |
  | Otra | Qué pasó (10 letras o más) | Tiempo muerto por fallas | Se le cuenta |

- **El del inicio o el final del turno** pregunta «¿Lo captura otro supervisor
  o por qué no trabajó?» y tiene una opción más: **Lo captura otro supervisor
  (turno de 12 horas)** (v1.23.0, abajo). Se guarda como `otro: true`, no se
  cuenta en los indicadores ni en la estadística, y deja avanzar.
- Un turno cerrado no guarda esa marca. Una corrección de un turno cerrado no
  pide los ratos sin OP. Si un borrador abre directo en paros o en el análisis
  con un rato sin explicar, se pide al cerrar.
- **Cálculo** (SPEC-008): el rato explicado es tiempo de la máquina parada.
  Entra al tiempo del turno y a los paros del turno, no a los de una OP.
  - Si no se le cuenta (falta de personal o sin programa), va en lo que no se
    le cuenta a la máquina, como los paros «no resta disponibilidad».
  - Si se le cuenta, baja la disponibilidad y entra en la producción esperada
    (velocidad objetivo × minutos × disponibilidad objetivo).
  - La velocidad no cambia.
  - Ejemplo: RT7, OP de 08:00 a 14:00 sin paros. Con falta de personal de
    06:00 a 08:00, la disponibilidad queda en 100%; con mantenimiento, en 75%.
- El análisis lo suma en «¿Dónde se perdió el tiempo?» y en la causa sugerida.
- Lo importado del Excel no lo trae.

### Falta de programa y falta de operador
Decisión del 21 de diciembre de 2026: no se le cuentan a la máquina. Los paros
«Falta de programa» y «Falta de operador» ya estaban marcados «no resta
disponibilidad» desde la v1.6.0 (SPEC-008). El tiempo sin OP por falta de
personal o sin programa sigue la misma regla.

### Motivo «Llegó tarde»
Se agrega al motivo de la ausencia, en el paro «Falta de operador» y en el
tiempo sin OP.

### Tablero: ¿Dónde se pierde la productividad?
Con los turnos cerrados del periodo y del filtro, más los turnos no
trabajados. Cada minuto cae en un solo grupo:

| Grupo | Qué suma |
|---|---|
| Productivo | Lo producido, en minutos a la velocidad objetivo (metros ÷ velocidad objetivo) |
| Velocidad | Lo que la máquina corrió de más por ir debajo de su velocidad objetivo: tiempo corriendo − metros ÷ velocidad objetivo (si es positivo) |
| Tiempo muerto por fallas | Los paros que se le cuentan a la máquina, sin los de ausentismo. Del cambio, solo lo que pasa de su objetivo. Más el tiempo sin OP y los turnos no trabajados por mantenimiento, materia prima u otra causa que cuenta en contra |
| Falta de personal | Turnos no trabajados por falta de personal (los minutos del turno), tiempo sin OP por falta de personal y paros de ausentismo («Falta de operador») |
| Operación normal | Lo demás que no se le cuenta a la máquina: comedor, juntas, falla de energía, liberación del cliente y el cambio hasta su objetivo |

- **Sin programa** queda aparte y no cuenta en lo programado: paros «Falta de
  programa», tiempo sin OP y turnos sin programa. Un paro programado o día
  festivo no cuenta.
- Debajo hay tres tarjetas:
  - **Falta de personal**: turnos no trabajados, tiempo sin OP y paros, más el
    reparto por motivo.
  - **Fallas**: por categoría; el cambio sale como «Cambios arriba de su
    objetivo».
  - **Velocidad**: por tipo de suceso del análisis marcado con «Vel.». Si un
    turno tiene varios, se reparte entre ellos; si no tiene, va a «Sin suceso
    registrado». También dice cuántos metros faltaron.
- También hay una tabla con las cinco máquinas que más pierden y una sección
  «Cómo se calcula».
- Es de las máquinas, no del operador: con el filtro de operador, la tarjeta
  pide quitarlo.
- El pareto «¿Dónde se pierde el tiempo?» suma el tiempo sin OP como «Sin OP ·
  <causa>».
- Los resúmenes de antes de esta versión no traen tiempo sin OP ni ausencias
  por motivo. Sus paros y su velocidad sí cuentan.

### Datos
- **Reporte**:
  - `sinOP: {<HHMM de inicio>: {causa, det, ini, fin, min}}`: solo los ratos
    explicados que siguen existiendo.
  - `supervisores: {n<nómina>: {nomina, nombre, en}}`.
  - `cerradoPor: {nomina, nombre}`.
- **Tramo**: `porNomina` y `porNombre`.
- **Resumen** (SPEC-018):
  - `sinOP: {<causa>: min}`.
  - `ausencias: {<motivo>: min}`, del paro «Falta de operador» y del tiempo
    sin OP.
  - `sucesosVel: {<tipo de suceso>: n}`, los sucesos marcados con «Vel.».
  - `hasta`: la hora de fin de la última OP.
  - `M`, `P` y `noImp` incluyen el tiempo sin OP explicado.
- **Exportación** (SPEC-015): hoja **TIEMPO SIN OP**, un renglón por rato.

---

# Anexo A — Modelo de datos

Raíz `prod/` en `impredimex-produccion`.

| Ruta | Qué guarda |
|---|---|
| `catalogos/areas/<id>` | SPEC-003 |
| `catalogos/maquinas/<clave>` | Lo propio de una máquina de Mantenimiento: `esquema`, `captura` (`false` si no se captura aquí), `objetivos/<desde AAAA-MM-DD>` |
| `catalogos/familias/<familia>` | Área de cada familia de Mantenimiento; la llave es la familia sin acentos ni mayúsculas (`depuracion: DEPURADO`) |
| `catalogos/alias/<clave del Excel>` | Clave de Mantenimiento (`LAM: LAM1`) |
| `catalogos/conceptos/<id>` | SPEC-005 |
| `catalogos/causasNoCumplimiento/<id>` | SPEC-009 |
| `catalogos/causasNoTrabajado/<id>` | SPEC-010 |
| `catalogos/tiposSuceso/<id>` | SPEC-021: `nombre`, `orden`, `activa` |
| `catalogos/migraciones/<nombre>` | Cuándo se hizo un ajuste de una sola vez a los catálogos (`esquemaLamDep`, v1.17.0) |
| `catalogos/reabiertos/<fecha>_<máquina>_<turno>` | v1.19.0: turno reabierto para su supervisor (`mes`, `fecha`, `maquina`, `turno`, `supervisorNomina`, `motivo`, `limite`). Lo escribe el administrador; se quita al entrar un administrador cuando ya se volvió a cerrar |
| `componentes/<máquina>/<id>` | Lista de «qué falló» que se va llenando con la captura: `nombre`, `porNomina`, `en`. Fuera de `catalogos` para que el supervisor pueda agregar |
| `reportes/<AAAA-MM>/<fecha>_<máquina>_<turno>` | Reporte de turno: área, máquina, fecha, turno, `supervisorNomina`, `supervisorNombre`, `estado`, `tramos: {<id>: {…}}`, `indicadores`, `objetivos` (copia), `noCumplimiento: {causaSugerida, causaPrincipal, sucesos, explicacion, acciones}` (`secundarias` hasta la v1.15), `analisis` (borrador del análisis, SPEC-021), `historial`, `anulado`, `origen`, `archivo`, `limite`, `reabierto: {en, porNomina, porNombre, motivo}` (v1.19.0, mientras siga en borrador), `sinOP`, `supervisores`, `cerradoPor` (SPEC-022) |
| Tramo | `operadorNomina`, `operadorNombre`, `inicio`, `fin`, `minutos`, `op`, `etiqueta`, `etiquetaNombre`, `cliente`, `tipoEtiqueta`, `cantidad`, `extra: {…}`, `paros: {<concepto>: {min, detalle}}`, `merma: {<concepto>: {cant, detalle}}`, `comentarios`, `prueba`, `guardada` (SPEC-021), `porNomina`, `porNombre` (SPEC-022), `indicadores`, `excel` (valores del archivo, si se importó) |
| `noTrabajados/<AAAA-MM>/<fecha>_<máquina>_<turno>` | Causa, detalle, quién y cuándo |
| `resumen/<AAAA-MM>/<fecha>_<máquina>_<turno>` | SPEC-018 |
| `ops/<OP>_<máquina>/t/<reporte>_<tramo>` | Por tramo: `cant`, `merma`, `arrTon` (merma que cuenta para el arranque), `ts`, `fecha` |
| `acciones/<id>` | SPEC-011 |
| `importaciones/<id>` | Archivo, año, quién, cuándo, renglones importados, saltados y con error |
| `anulados/<AAAA-MM>/<fecha>_<máquina>_<turno>_<cuándo>` | Copia del reporte anulado, con `anulado: {en, porNomina, porNombre, motivo}`. Solo el administrador (SPEC-012) |
| `respaldo` | Fecha del último respaldo |

Fuera de `prod/`, solo lectura: `manto_db/maquinas` en `impredimex-mantoapp`
(`clave`, `descripcion`, `familia`, `activo`) y `cal/etiquetas/<Etiq>` en
`impredimex-procesos` (`Nombre_etiq`, `Cliente`, `Tipo`, `Med_des`,
`Med_eje`, `Repeticiones`, `Estatus`).

---

# Anexo B — Fórmulas del Excel 2026

Tomadas de la hoja REPORTE IMPRESIÓN. `M` = minutos del tramo, `L` = metros,
`P` = suma de paros que cuentan como tiempo muerto.

| Indicador | Fórmula |
|---|---|
| Minutos del tramo | fin − inicio; si fin < inicio, se suma un día |
| Velocidad | `L / (M − P)`; 0 si toda la producción fue merma; vacía si `P ≥ M` |
| Disponibilidad | `(M − P) / M`, mínimo 0 |
| Objetivo de productividad | velocidad objetivo × `M` × disponibilidad objetivo del turno |
| Productividad | `L / objetivo de productividad` |
| Merma | `(merma total − arranque descontado) / metros totales de la OP` |
| Arranque descontado | Merma de Arranque + Tonalidad de la OP en esa máquina, hasta el tope de `mermaArranque`; lo que ya se descontó en renglones anteriores de la OP se resta del tope |
| Objetivo de merma | 4.8% si la etiqueta es Manga (M); 5.2% si no |
| Tiempo de cambio | Si hubo cambio de trabajo, o autorización de calidad con entonación o con arranque: cambio de trabajo + entonación + autorización calidad + montaje de grabados |
| Cumplimiento | Promedio de: disponibilidad/objetivo (tope 1), productividad, merma (1 si objetivo/resultado > 1 o sin merma), velocidad/objetivo |
| Metros buenos | metros − merma total |
| Piezas | metros buenos × repeticiones de eje / (desarrollo / 100) |

Comprobado contra los 5,266 renglones de REPORTE IMPRESIÓN 2026: velocidad,
productividad, merma y tiempo de cambio coinciden salvo en dos o tres
renglones con datos inusuales.

**Dos fallas del Excel que la app no copia** (decisión del 8 de diciembre de
2026; si se prefiere copiar el Excel, se cambia aquí y en `Calculo`):
- En REPORTE LAMINADORA, «Resultado Disponibilidad» busca el **objetivo** en
  lugar de calcular el resultado: el resultado siempre es igual al objetivo.
  La app calcula la disponibilidad real.
- El cumplimiento queda **vacío en el Excel cuando la merma es cero**: la
  fórmula divide entre la merma dentro de un O(), y Excel evalúa las dos
  partes. Pasa en 1,342 renglones de 2026. La app cuenta la merma como
  cumplida y calcula el cumplimiento.

**Diferencias que se conservan como en el Excel, para decidir:**
- «Tiempo de cambio» en laminado usa Falta de operador en lugar de Entonación.
- El arranque que se descuenta de la merma incluye la merma por **Tonalidad**,
  no solo la de Arranque.
- Productividad y velocidad no tienen tope en el cumplimiento; disponibilidad
  sí.
- «Tiempo total de turno» usa 480/450/510 por número de turno, también en los
  turnos de 12 horas.

---

# Anexo C — Semilla

### Objetivos por máquina (Excel 2025 y 2026, iguales)

Por clave de Mantenimiento. Las máquinas mismas no van en la semilla: salen
del catálogo de Mantenimiento. Vigentes desde el 1 de enero de 2024, para que el histórico importado se
evalúe contra ellos. La disponibilidad objetivo es metros por turno entre lo
que la máquina haría a su velocidad mínima en los minutos de cada turno (480,
450 y 510), como en el Excel.

| Máquina | Área | Vel. mín. | Disp. T1 | Disp. T2 | Disp. T3 | Merma E / M / A | Arranque (m) | Cambio (min) |
|---|---|---|---|---|---|---|---|---|
| FL1 | FLEXO | 95 | 54.8% | 58.5% | 51.6% | 5.2 / 4.8 / 5.2% | 160 | 90 |
| FL2 | FLEXO | 120 | 60.8% | 64.8% | 57.2% | 5.2 / 4.8 / 5.2% | 125 | 90 |
| FL3 | FLEXO | 120 | 60.8% | 64.8% | 57.2% | 5.2 / 4.8 / 5.2% | 105 | 90 |
| FL4 | FLEXO | 100 | 52.1% | 55.6% | 49.0% | 5.2 / 4.8 / 5.2% | 125 | 90 |
| RT5 | ROTO | 100 | 62.5% | 66.7% | 58.8% | 5.2 / 4.8 / 5.2% | 525 | 120 |
| RT6 | ROTO | 125 | 58.3% | 62.2% | 54.9% | 5.2 / 4.8 / 5.2% | 525 | 120 |
| RT7 | ROTO | 110 | 56.8% | 60.6% | 53.5% | 5.2 / 4.8 / 5.2% | 525 | 120 |
| LAM1 | LAMINADO | 280 | 50.0% | 53.3% | 47.1% | 4.8% | — | — |
| DEP1 | DEPURADO | por definir | | | | | | |

### Familias y claves del Excel
Familias: la tabla de SPEC-003. Claves del Excel: LAM → LAM1, DEP → DEP1.

### Conceptos de impresión
**Paro (minutos):** Cambio de trabajo, Cambio de bobina, Falta de
documentación, Falta de MP insumos, Autorización calidad, Falla mecánica,
Junta/Capacitación, Entonación, Falla de tintas, Reajustes, Falta de programa,
Falla de grabados / cilindros, Falta de operador, Comedor, Liberación del
cliente, Limpieza general, Montaje de grabados (flexo), Limpieza de rodillos,
Otro, Falla de energía eléctrica.

**Merma (metros):** Arranque, Manchas, Nubes, Registro movido, Rayas, Repinte,
Velo (roto), Empalmes del proveedor, Limpieza de rodillos / cilindros, Cambio de
cinta / rollo, Tonalidad, Falta de tinta, Material reventado, Falla mecánica,
Falta de presión por gomas, Curling (flexo), Cambio de rasquetas, Otro.

### Conceptos de laminado
**Paro:** Cambio de trabajo, Cambio de bobina, Falta de documentación, Falta de
MP insumos, Autorización calidad, Falla mecánica, Junta/Capacitación, Falta de
operador, Comida, Reajustes, Limpieza, Empalmes, Falla de energía eléctrica.

**Merma:** Arranque, Cambio de bobina, Curling, Aporte adhesivo, Rayas, Falta
de presión, Empalmes, Material reventado, Reajuste, Falla mecánica.

### Conceptos de depurado
**Paro:** Cambio de trabajo, Cambio de bobina, Falta de documentación, Falta de
MP insumos, Empalmes depuración, Autorización calidad, Falla mecánica,
Junta/Capacitación, Reajustes, Falta de programa, Falla de energía eléctrica,
Falta de operador, Comedor.

**Merma:** Arranque, Manchas, Nubes, Registro movido, Rayas, Repinte, Mal
suajado, Velo, Empalmes, Cambio de cinta / rollo, Tonalidad, Falta de tinta,
Material reventado, Falla mecánica, Falta de presión por gomas, Curling, Mal
laminado.

### Refilado, Pegado, Revisado, Corte, Digital
Sin semilla de conceptos ni objetivos: se definen con cada área antes de
activarlas. Sus máquinas ya existen en Mantenimiento (REF, PEG, REV, COR y la
Omega OME1 en Digital).

---

# Fases

| Fase | Qué entra | Para cuándo |
|---|---|---|
| 1.0 | SPEC-001 a 012, 015, 016, 017, 018, 019 con Flexo, Roto, Laminado y Depurado. Importación 2024–2026 | **Hecha** (v1.0.0, 8 dic 2026). Arranque en enero 2027 |
| 1.1 | Tablero (SPEC-014), revisión de «Otro» (SPEC-013) | Febrero 2027 |
| 1.2 | Refilado, Pegado, Revisado y Corte activados con sus catálogos | Conforme cada área los defina |
| 1.3 | Ligas: OT de Mantenimiento desde la falla mecánica, auditores de calidad por turno desde Control de Procesos, personal programado desde el rol de turnos de RRHH | Por definir |

---

# Trabajo pendiente de definir

- **Fórmulas con diferencias** (Anexo B): si el tiempo de cambio de laminado
  lleva Entonación o Falta de operador, si el arranque descontado debe incluir
  Tonalidad, y si productividad y velocidad llevan tope en el cumplimiento.
  Mientras no se decida, se calcula igual que el Excel.
- **Renglones del Excel 2026 que no se importan** hasta corregirlos: máquinas
  FL5, FL6, FL7 (23 sep) y L1, L3, L4 (21 a 29 oct), y fechas «01/10//2026» y
  27/01/1900. Si L1, L3 o L4 son máquinas de verdad, se dan de alta en
  Mantenimiento antes de importar.
- **Depurado:** objetivos (velocidad, disponibilidad, merma) y si se mide en
  metros depurados o recibidos.
- **Refilado, Pegado, Revisado y Corte:** máquinas, unidad, conceptos y
  objetivos de cada una.
- **Esquema de turnos por máquina** para saber qué turnos se esperaban cada
  día (SPEC-010).
- **Componentes por máquina** para «qué falló» (se puede arrancar vacío y que
  se llene con la captura).
- **Plazo de corrección** del supervisor (propuesto: hasta el final del día
  siguiente).
- **Archivo 2024:** confirmar que tiene las mismas hojas y los mismos
  objetivos.
- **Respaldo diario:** en qué cuenta de Google se instala.
- **Cuenta dueña del proyecto `impredimex-produccion`:** propuesto
  `impredimexys@gmail.com`, la de la suite, para no sumar otro servicio a una
  cuenta personal antes del traspaso a TI.
