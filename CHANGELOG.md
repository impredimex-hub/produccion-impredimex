# Changelog

Todos los cambios notables de esta aplicación se documentan aquí.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

---

## [1.24.10] — 2026-12-30

### Corregido

- **Excel: Tipo de etiqueta, Pzas producidas y Metros 2.** Venían vacíos en
  lo importado del Excel (el tipo) y en casi todo (piezas y metros², que
  nunca se calculaban). Ahora salen de la etiqueta como en el Excel 2026: los
  datos de la OP o, si le faltan, los de la galería de Calidad (tipo E, M o
  A; desarrollo, eje y repeticiones).
  - Pzas producidas = metros buenos × repeticiones ÷ (desarrollo ÷ 100).
  - Metros 2 = metros × (eje ÷ 100) × repeticiones.
  - Coinciden con los valores del Excel 2026.

### Pruebas

- `importar-horas` con tipo, piezas y metros² (18 casos). `importar` con los
  Excel reales: 15 de 15 (con copias sin acentos en el nombre). Todas pasan.

---

## [1.24.9] — 2026-12-30

### Agregado

- **Quitar una OP desde el detalle del reporte** (solo el administrador). En
  un turno cerrado con dos o más OP, cada OP tiene «Quitar esta OP». Pide el
  motivo, recalcula los indicadores, el resumen y los acumulados de OP, y
  deja la corrección en el historial. Si el turno es de la app y tiene
  explicación (o al quitarla quedaría debajo del objetivo o con tiempo sin
  OP), pide usar «Corregir» para volver a explicarlo.

### Pruebas

- Nueva `quitar-op` (15 casos). Todas pasan.

---

## [1.24.8] — 2026-12-30

### Agregado

- **Nombres de supervisor: nombre a mano.** Si no hay nómina, o la nómina ya
  no está en el padrón (supervisores que ya no trabajan aquí), se escribe el
  nombre completo a mano y se aplica con la nómina, si la hay, o sin ella.
  Las siguientes importaciones también lo usan.

### Pruebas

- `supervisores-excel` llega a 32 casos. Todas pasan.

---

## [1.24.7] — 2026-12-30

### Agregado

- **Nombres de supervisor** (Catálogos → Importar histórico, solo el
  administrador). Junta lo importado por cómo venía escrito el supervisor
  («Oscar», «Jared»…), con cuántos turnos tiene. Para cada nombre se escribe la
  nómina y la app muestra su nombre del padrón (propone las de lo capturado en
  la app). Al aplicar, corrige el nombre y la nómina del supervisor en todo lo
  importado (reporte y resumen), guarda cómo venía y recuerda la equivalencia
  para las siguientes importaciones. Borrar la nómina lo regresa a como venía.
  Lo capturado en la app no se toca.

### Pruebas

- Nueva `supervisores-excel` (22 casos). Todas pasan.

---

## [1.24.6] — 2026-12-30

### Corregido

- **Excel: «Nombre etiqueta» vacío.** Lo importado de un Excel que no traía el
  nombre de la etiqueta salía vacío aunque la galería de Calidad sí lo tiene.
  Ahora, si la OP no trae el nombre, el Excel pone el de la galería (también en
  «Clave»), con la misma búsqueda del cliente. El nombre que sí trae la OP no
  cambia.

### Pruebas

- `importar-horas` llega a 14 casos. Todas pasan.

---

## [1.24.5] — 2026-12-30

### Agregado

- **Excel: columna Cliente**, al final de cada pestaña de área. Sale de la
  galería de etiquetas de Calidad: la OP capturada en la app ya lo trae; para
  lo importado del Excel se busca su etiqueta al exportar (una vez por
  etiqueta). Si la etiqueta no está en la galería, queda vacío; si la galería
  no contesta, la app avisa cuántas etiquetas quedaron sin cliente.

### Pruebas

- `importar-horas` (13) y `analisis-op` (52) revisan la columna. Todas pasan.

---

## [1.24.4] — 2026-12-30

### Agregado

- **Importar histórico: hora estimada.** A los renglones del Excel sin hora de
  inicio o de fin se les estima con sus «Minutos del turno», en el orden del
  Excel: la primera OP del turno empieza a la hora en que inicia el turno y
  cada una donde terminó la anterior; si solo falta una hora, sale de la otra.
  Quedan marcadas como «hora estimada» (en el detalle y en la captura); si
  alguien la corrige, la marca se quita. Los indicadores no cambian, y al abrir
  o corregir esos reportes la app ya calcula bien los minutos (sin hora daba
  0). Reimportar el mismo archivo no duplica.

### Pruebas

- Nueva `importar-horas` (11 casos). Todas pasan.

---

## [1.24.3] — 2026-12-29

### Cambiado

- **Reportes: filtro de lista en Máquina**, como el de Fecha (cada máquina del
  mes una vez; se acota con los demás filtros).
- **Reportes: ordenar por T.** Y en todas las columnas que se ordenan: el
  primer clic pone el mayor arriba, el segundo el menor arriba y el tercero
  regresa al orden original.

### Pruebas

- `reportes` llega a 58 casos. Todas pasan.

---

## [1.24.2] — 2026-12-29

### Cambiado

- **Excel: la cantidad con el nombre del área.** En las pestañas que no
  tenían formato en el Excel 2026 (refilado, pegado, revisado y corte), la
  columna «Cantidad» ahora se llama como el área: «Metros refilados»,
  «Metros pegados», «Metros revisados» y «Piezas cortadas». Impresión,
  laminadora y depuradora no cambian. La importación de esas pestañas también
  reconoce esos nombres.

### Pruebas

- `acondicionado` llega a 56 casos. Todas pasan.

---

## [1.24.1] — 2026-12-29

### Cambiado

- **Reportes regresa al filtro de un mes** (se quitan Inicio y Fin de la
  v1.24.0). Para sacar varios meses se usa «Exportar a Excel», que pide Desde
  y Hasta; esa ventana no cambia.
- Pendientes sigue quitada.

### Pruebas

- `reportes` vuelve a 51 casos. Todas pasan.

---

## [1.24.0] — 2026-12-29

### Quitado

- **La pestaña Pendientes** (ya no era funcional). Lo que falta por capturar
  se ve en Captura → Turnos por capturar, con sus estados, y ahí se marca un
  turno como no trabajado («Este turno no se trabajó»). El papel Consulta ve
  Tablero, Reportes y Acciones.

### Cambiado

- **Reportes: Inicio y Fin en lugar del mes.** Dos fechas; al entrar, del
  primer día del mes a hoy. Un periodo puede cruzar meses (12 meses o menos)
  y se leen solo esos días. Si «Inicio» es después de «Fin», lo dice. La
  cuenta dice el periodo; «Mostrar: Anulados» trae los del periodo; «Ver
  reportes» del tablero pone el mes completo; Exportar propone los meses del
  periodo.

### Reglas

- Sin cambios.

### Pruebas

- `reportes` llega a 59 casos (periodo de dos meses, fecha que se queda o se
  quita, Inicio después de Fin, más de 12 meses, exportar). `app` (203),
  `departamentos` y `acondicionado` ya no usan Pendientes: el turno no
  trabajado y el sábado de 12 horas se prueban en Turnos por capturar. Todas
  pasan.

---

## [1.23.0] — 2026-12-29

Cambios en Captura pedidos al probar la versión de prueba (29 de diciembre de
2026).

### Corregido

- **A veces «Agregar» no agregaba el paro o la merma.** La app guarda sola unos
  4 segundos después de cada cambio y, al terminar, cambia los datos del
  reporte por los que envió. Si eso pasaba con la ventana de «¿Cuántos
  minutos?» abierta, lo capturado se anotaba en la copia vieja y se perdía.
  Ahora la ventana escribe en los datos vigentes, también al quitar un
  concepto. Lo mismo al poner el nombre del operador y lo que dice la galería
  de etiquetas.

### Cambiado

- **Tiempo sin OP (paso 1).** La barra «Cómo se cubrió el turno» y las
  preguntas de por qué no trabajó ya no salen mientras se escriben las horas.
  Salen al dar «Siguiente: paros y merma», y la app no avanza hasta que cada
  rato tenga su causa. Lo mismo con los pasos de arriba.
- **Turno de 12 horas.** En el rato sin OP del inicio o del final del turno
  hay una opción más: «Lo captura otro supervisor (turno de 12 horas)». Deja
  avanzar, no se cuenta, y en el análisis el botón dice «Dejar el turno al otro
  supervisor»: lo deja abierto sin volver a preguntar. Ya no sale la ventana
  de la v1.22.0 al cerrar.
- **Comedor**: los botones rápidos son 15, 30 y 45 minutos. Se puede escribir
  otro tiempo en la caja.
- **Merma en 0.** Al guardar una OP sin merma, pregunta si es correcto. «Sí, no
  hubo merma» la guarda y no vuelve a preguntar por esa OP; «No, capturar
  merma» abre la pestaña Merma.

### Agregado

- **Indicadores por OP.** En Análisis y cierre, la tarjeta de indicadores tiene
  pestañas: «Turno completo» y una por OP, con ✓ o ✗. Son solo para ver cada
  OP por separado; el turno se evalúa completo. «¿Dónde se perdió el tiempo?»
  sigue a la pestaña.
- **«¿Por qué no se cumplió?» por OP.** Si el turno quedó debajo, se explica
  cada OP que quedó debajo, con su causa principal, sus sucesos y sus
  indicadores, en pestañas. Si el turno cumple, no se pide nada. Lo que bajó
  el tiempo sin OP va en «Turno completo». La causa del turno (la del tablero)
  es la de la OP donde se perdió más tiempo.
- La explicación guarda `secciones` y cada suceso su OP. El detalle del
  reporte, la pantalla de turno cerrado y el Excel (NO CUMPLIMIENTO y SUCESOS,
  con la columna OP al final) lo muestran por OP.

### Reglas

- Sin cambios (las de la v1.20.0).

### Pruebas

- Nueva `analisis-op` (51 casos). `app` (208), `captura` (74) y `jornada12`
  (69) se ajustan a los cambios. Todas pasan.

---

## [1.22.0] — 2026-12-21

### Cambiado (SPEC-022: blindar la captura de los turnos de 12 horas)

- **Al cerrar un turno que las OP no cubren al inicio o al final**, la app
  pregunta: «¿Lo que falta del turno lo captura otro supervisor?».
  - **Sí, es turno de 12 horas**: se guarda sin cerrar, marcado para que el
    otro supervisor capture lo que falta con su información y cierre el turno.
  - **No, completar el turno**: regresa a la OP a corregir las horas o a decir
    por qué estuvo parada la máquina. Si ya lo dijo: «No, la máquina estuvo
    parada» cierra con eso.
  - Ya no depende de que el supervisor elija bien «Mi jornada».
- **Turnos por capturar**:
  - Quien lo dejó ve «Esperando a otro supervisor: falta de 18:00 a 21:30».
  - Los demás ven «Falta de 18:00 a 21:30 · lo dejó… · Continuar».
- Un rato sin OP en medio del turno se sigue explicando antes de cerrar.

### Reglas

- Sin cambios (las de la v1.20.0).

### Pruebas

- `jornada12` llega a 65 casos, con el caso 2 completo: el de día deja el
  turno 2 desde las 18:00 y el de noche, con «Turno normal», lo continúa y
  lo cierra. Todas pasan.

---

## [1.21.4] — 2026-12-21

### Agregado

- **Capacidad → Desde (opcional)**, que se complementa con «Hasta», para
  algo muy específico.
  - Vacío, todo se ve como siempre.
  - Con fecha, se ve del periodo donde cae «Desde» hasta «Hasta», aunque sea
    más de un año. El periodo que corta «Desde» se ve más claro y no cuenta.
  - Si es después de «Hasta», avisa y no se usa. «Quitar «Desde»» lo vacía.
  - Es aparte del «Desde» del tablero de indicadores.

### Pruebas

- `capacidad` llega a 32 casos y `tablero` a 155. Todas pasan.

---

## [1.21.3] — 2026-12-21

### Cambiado

- **Capacidad por semana: todas las semanas del año**, no solo las últimas
  26. Se ven y se promedian todas las semanas del año de «Hasta», desde la
  primera de enero (la que trae el 4 de enero, como en el calendario ISO).
  - Abajo de la gráfica dice el mes.
  - La nota dice que el promedio es con todas las semanas completas del año.
- Las gráficas de las tarjetas quedan a la misma altura aunque el texto de
  una ocupe más renglones.

### Pruebas

- `capacidad` llega a 23 casos y `tablero` a 150. Todas pasan.

---

## [1.21.2] — 2026-12-21

### Cambiado

- **Capacidad: solo Semana | Mes | Año**, y empieza por semana. Se quita por
  turno. Cada máquina sigue diciendo lo que da por turno.

### Pruebas

- `capacidad`: 22 casos. Todas pasan.

---

## [1.21.1] — 2026-12-21

### Cambiado

- **Capacidad por turno en lugar de por día**: Turno | Semana | Mes | Año.
  - Por turno se ven los turnos 1, 2 y 3 de los últimos 14 días, agrupados
    por día. La capacidad es el promedio por turno trabajado, con el mejor y
    el último turno.
  - Un turno cuenta cuando ya pasó su hora de salida. El que está en curso se
    ve más claro.

### Pruebas

- `capacidad` llega a 26 casos y `tablero` a 149. Todas pasan.

---

## [1.21.0] — 2026-12-21

### Agregado

- **Tablero → Capacidad** (SPEC-014): la capacidad actual de producción de
  cada máquina, según lo que ha producido.
  - Arriba del tablero, **Tablero de indicadores | Capacidad**, con el mismo
    selector de Paros y merma.
  - **Día | Semana | Mes | Año**: una gráfica por máquina con los metros
    producidos. Se ven los últimos 31 días, las últimas 26 semanas, los
    últimos 12 meses o desde 2024, hasta la fecha de «Hasta».
  - Cada máquina trae su promedio por periodo trabajado (la capacidad), el
    mejor periodo, el último y lo que da por turno.
  - El periodo en curso se ve más claro y no cuenta.
  - Al pasar el ratón o tocar una barra se ven el periodo, los metros y los
    turnos.
  - Las máquinas se pueden filtrar por área y máquina, y hay una tabla con el
    resumen.

### Reglas

- Sin cambios. Las de la v1.20.0 sí hay que publicarlas, si no se ha hecho.

### Pruebas

- Nueva `capacidad` (24 casos). `tablero` llega a 146 casos.
- Todas pasan; `importar` necesita los Excel reales.

---

## [1.20.0] — 2026-12-21

### Agregado (SPEC-022: jornadas de 12 horas)

- **Mi jornada** en Turnos por capturar: turno normal, 12 h de 06:00 a 18:00
  o 12 h de 18:00 a 06:00. La app la recuerda.
  - Con 12 horas, el supervisor ve su turno completo y su parte del otro
    («Tu parte: 14:00 a 18:00»), cada uno con su lista y su «Otra máquina».
  - Su OP del turno compartido trae el horario de su parte.
  - Los reportes siguen siendo por turno 1, 2 y 3 (8 horas), para comparar
    con lo de antes.
- **Turno que continúa otro supervisor**: el de noche continúa el borrador que
  dejó el de día.
  - La tarjeta dice «Borrador de… · capturó hasta las 18:00 · Continuar».
  - Al abrirlo, las OP del otro se ven cerradas, con quién las capturó y «Ver
    o corregir».
  - Ya tiene su OP desde donde se quedó el otro, con «Sigue la OP de…».
  - Cada OP guarda quién la capturó. El reporte guarda quiénes lo capturaron
    y quién lo cerró.
- **Tiempo del turno sin OP**: si las OP no cubren el turno, el paso 1 muestra
  cómo se cubrió el turno y pregunta por qué no trabajó la máquina (de 10
  minutos en adelante).
  - Las causas son falta de personal (con qué pasó), sin programa,
    mantenimiento, sin materia prima u otra.
  - El turno no se cierra sin explicarlo.
  - Falta de personal y sin programa no bajan la disponibilidad; las demás sí,
    y entran en la producción esperada.
- **Tablero → ¿Dónde se pierde la productividad?**: cada hora programada cae
  en productivo, velocidad, tiempo muerto por fallas, falta de personal u
  operación normal. Sin programa queda aparte.
  - Tarjetas de falta de personal (incluye los turnos no trabajados), fallas
    por categoría y velocidad por tipo de suceso.
  - Las cinco máquinas que más pierden.
- Motivo de ausencia **«Llegó tarde»**.
- Exportación: hoja **TIEMPO SIN OP**.
- El pareto «¿Dónde se pierde el tiempo?» incluye el tiempo sin OP.

### Sin cambio

- «Falta de programa» y «Falta de operador» ya no restaban disponibilidad
  (desde la v1.6.0). El tiempo sin OP por esas causas sigue la misma regla.

### Reglas

- **Hay que publicarlas.** Otro supervisor puede escribir un borrador en
  plazo si se anota en `supervisores/n<nómina>`. No cambia quién lo abrió ni
  el plazo, no lo borra y no toca uno reabierto. Su resumen se escribe igual.

### Pruebas

- Nueva `jornada12` (51 casos).
- `reglas` llega a 99 casos, `tablero` a 135 y `app` a 202 (hoja TIEMPO SIN OP).
- Todas pasan; `importar` necesita los Excel reales.

---

## [1.19.0] — 2026-12-17

### Agregado

- **Reabrir para el supervisor** (SPEC-012): un turno cerrado por error se
  puede reabrir para que su supervisor lo corrija y lo vuelva a cerrar.
  - Lo hace un administrador, con el botón «Reabrir para el supervisor» del
    turno cerrado. Pide un motivo.
  - El turno vuelve a borrador. El supervisor tiene el plazo de siempre,
    contado desde que se reabre: hasta el final del día siguiente (el
    sábado, hasta el lunes).
  - Queda en el historial con quién, cuándo y el motivo.
  - El supervisor lo encuentra arriba de Turnos por capturar («Te reabrieron
    estos turnos»), aunque sea de otro día. Abre en Producción con el motivo
    a la vista.
  - Al volverlo a cerrar deja de estar reabierto. El administrador ve en su
    lista los que siguen esperando.
  - Lo importado del Excel no se reabre, porque su supervisor no lo puede
    modificar.
- El resumen de cada turno guarda su plazo (`limite`). Turnos por capturar
  lo usa para decir cuándo vence un reabierto.

### Reglas

- Sin cambios: no hay que publicar reglas.

### Pruebas

- `captura`: 74 casos. Todas pasan; `importar` necesita los Excel reales.

---

## [1.18.0] — 2026-12-16

### Cambiado

- **El plazo del supervisor no cuenta el domingo** (SPEC-012). Lo del sábado
  vence el lunes a las 23:59; los demás días siguen hasta el final del día
  siguiente. Vale para capturar, para marcar un turno como no trabajado y
  para «Cambiar turno».
- En Turnos por capturar, el lunes el supervisor puede elegir desde el
  sábado.
- Los avisos de plazo vencido lo dicen.

### Reglas — hay que publicarlas

- El límite que pone el supervisor puede ser de hasta 4 días adelante (antes
  3). Sin esto, la base rechaza marcar el sábado como no trabajado desde el
  viernes (`pruebas/reglas.test.js`, 86 casos).
- Hasta que se publiquen, eso es lo único que falla. Capturar lo del sábado
  el lunes ya funciona.

### Pruebas

- `captura`: 55 casos. `reglas`: 86. Todas pasan; `importar` necesita los
  Excel reales.

---

## [1.17.0] — 2026-12-16

### Cambiado

- **Turnos por capturar muestra un solo turno** (SPEC-021).
  - Al entrar se ven solo las máquinas del día y del turno que van por la
    hora.
  - Para otro turno u otro día se toca el turno o la fecha en el
    encabezado. El supervisor elige desde ayer; el administrador, cualquier
    día.
  - Ya no hay otros turnos en la lista ni el selector «¿Otro día o turno?».
  - **Otra máquina** abre una que no tiene ese turno programado.
  - Un turno que todavía no empieza no se captura. Pasado el plazo, lo que
    falta se ve pero el supervisor ya no lo abre.
  - Al volver de un reporte, la lista es la del turno de ese reporte.
  - Cuando llegan datos nuevos, se actualiza solo la lista: el turno o la
    fecha que se está eligiendo no se cierran.
- En acondicionado, la jornada de 8 o 12 horas se propone al abrir el
  reporte, como antes, y se cambia en su encabezado.
- El registro de un turno no trabajado ofrece «Sí se trabajó: capturar el
  reporte».

### Agregado

- **Laminadora 1 y Depuradora 1 se programan como las flexos**: lunes a
  viernes tres turnos, sábado turnos 1 y 2. Salen en la lista y en
  Pendientes.
  - En la base actual las programa el primer administrador que entre con esta
    versión. Es una sola vez, y solo si no tenían ningún turno.
  - Después se ajustan en Catálogos → Turnos esperados.

### Reglas

- Sin cambios: no hay que publicar reglas.

### Pruebas

- `captura`: 48 casos. `app`: 201. `acondicionado`, `departamentos` y
  `cambiar-turno` usan el turno y la fecha de la lista.
- Todas pasan. `importar` necesita los Excel reales.

---

## [1.16.0] — 2026-12-16

### Cambiado

- **La captura ahora es en tres pasos** (SPEC-021, en lugar de SPEC-007 y
  SPEC-009). La meta es que el supervisor capture rápido y dedique su tiempo a
  las causas.
  - **Turnos por capturar.** Es lo primero que ve el supervisor. Lista los
    turnos que ya empezaron y siguen en plazo, del más nuevo al más viejo, con
    la fecha escrita («Turno 1 · Miércoles 16/12/2026, 06:00 a 14:00»).
    - Cada máquina de su departamento dice en qué va: por capturar o
      atrasado, con su vencimiento; borrador (y de quién, si no es suyo);
      cerrado (en objetivo o explicado); o no trabajado.
    - Un turno con todo listo se pliega.
    - El selector de siempre quedó en «¿Otro día o turno?».
  - **Paso 1, Producción.**
    - La primera OP trae el horario del turno.
    - «Sigue la OP del turno anterior» copia OP, etiqueta y operador.
    - Una OP nueva hereda el operador y termina con el turno. Al escribir su
      hora de inicio, la anterior termina ahí.
    - El tipo de etiqueta solo se pide si la galería no lo trae.
    - Material, comentarios y corrida de prueba van en un desplegable.
    - «Este turno no se trabajó» lo marca desde ahí.
  - **Paso 2, Paros y merma, por OP.**
    - Con varias OP, primero se elige la OP; luego las pestañas Paros y
      Merma.
    - Los conceptos más usados son botones; los demás están en «Otro
      concepto…».
    - Cada concepto abre una ventana (en el teléfono, una hoja desde abajo)
      con la cantidad, cantidades rápidas y el detalle que exige. No se
      agrega si le falta algo.
    - Cada OP se guarda con «Guardar OP». Si después cambia algo, hay que
      volver a guardarla.
    - No se pasa al análisis hasta que todas las OP están guardadas.
  - **Paso 3, Análisis y cierre.**
    - Muestra cada indicador contra su objetivo y dónde se perdió el tiempo
      (con el detalle y la OP de cada paro) y la merma.
    - La productividad de 150% a 250% se confirma aquí.
    - La causa principal sale sugerida; se cambia con un toque o con «Otra
      causa…».
    - Lo que pasó se registra en **sucesos**: tipo (lista de nueve), un
      comentario de al menos 35 caracteres y las casillas de los
      indicadores incumplidos a los que pegó (Prod., Vel., Disp., Merma,
      Cambio). Puede haber varios sucesos.
    - No se cierra si algún indicador debajo del objetivo no está marcado
      en ningún suceso.
    - Las acciones siguen siendo opcionales.
    - Al cerrar dice cuál es la siguiente máquina por capturar.
  - La barra de abajo dice lo que falta y tiene un solo botón por paso.
    «Anterior» regresa un paso.
  - Ya no hay OP plegadas ni el botón «Guardar máquina»: el borrador se
    guarda solo, al guardar cada OP y al volver con ‹.
  - «Otras causas que también influyeron» ya no se captura; las de antes se
    conservan.

### Agregado

- **Tipos de suceso** en Catálogos → Causas (`catalogos/tiposSuceso`).
  - Trae nueve tipos: Falla de materia prima · Fallo no permite correr a
    velocidad ideal · Sin personal auxiliar · Falla de grabados / rodillos ·
    Surtimiento de materia prima · Falta de muestra para liberar · Falta o
    fallo de herramental · Abastecimiento de tintas · Falla de condiciones de
    tintas.
  - Quedan en la base la primera vez que entra un administrador. Ahí se
    agregan o se desactivan.
- La exportación a Excel trae la hoja **SUCESOS**: un renglón por suceso, con
  su tipo, sus indicadores y su comentario.
- El análisis a medias se guarda en el borrador (`analisis`) y sigue al
  volver a abrirlo. El cerrado guarda los sucesos en
  `noCumplimiento.sucesos`; `explicacion` se sigue llenando con su texto.
- Un turno cerrado con la versión anterior, al corregirlo, abre con su
  explicación como primer suceso.

### Corregido

- Lo que se escribía mientras se enviaba el borrador podía perderse hasta el
  siguiente cambio. Ahora se conserva y se vuelve a enviar.

### Reglas

- Sin cambios: no hay que publicar reglas.

### Pruebas

- Todas pasan:

  | Prueba | Casos |
  |---|---|
  | `captura` (nueva) | 38 |
  | `app` | 202 |
  | `acondicionado` | 53 |
  | `departamentos` | 46 |
  | `cambiar-turno` | 35 |
  | `indicadores` | 32 |
  | `reportes` | 51 |
  | `tablero` | 125 |
  | `calidad` | 35 |
  | `deshacer` | 27 |
  | `importar-acond` | 22 |
  | `calculo` | 54 |
  | `reglas` | 83 |

- `importar` necesita los Excel reales.

---

## [1.15.0] — 2026-12-14

### Agregado

- **Pasar el reporte a otro turno** (SPEC-004). Es para el supervisor que
  captura fuera de su horario y abrió el turno que la app propone por la
  hora.
  - Si las horas de todas las OP son de otro turno, el reporte lo avisa
    arriba y ofrece «Pasar al turno N». La fecha es la del reporte, o la del
    día anterior si ese turno todavía no empieza.
  - «Cambiar turno» en el encabezado del borrador permite elegir fecha y turno
    a mano.
  - El reporte pasa con todo lo capturado. El turno anterior queda libre: su
    reporte, su resumen y su acumulado de OP se borran en el mismo paso.
  - No se mueve si el destino ya tiene reporte (se avisa quién lo capturó),
    si el destino pasó de plazo o si todavía no empieza. Si el destino estaba
    como no trabajado, se avisa y se quita la marca.
  - Si no se puede enviar, el reporte se queda como estaba.
- La nota del selector dice que el turno propuesto se cambia si capturas uno
  que ya pasó.

### Reglas — hay que publicarlas

- El supervisor puede borrar su propio borrador, con su resumen, dentro de su
  plazo. Lo cerrado, lo de otro supervisor, lo vencido, lo anulado y lo del
  Excel siguen sin poderse borrar (`pruebas/reglas.test.js`, 83 casos).
- Hasta que se publiquen, pasar de turno un borrador que ya se envió marca
  error y el reporte se queda como estaba. Uno que no se había enviado sí se
  mueve.

---

## [1.14.0] — 2026-12-14

### Cambiado

- **Tablero: tarjetas en un solo bloque** (SPEC-014), en este orden:
  Producción, Velocidad, Disponibilidad, Merma, Rechazo de calidad, Tiempo
  de cambio, Cumplimiento y Turnos cerrados.
  - En pantalla ancha van en un renglón; en pantalla mediana, en 4 + 4; en el
    teléfono, de 2 en 2.
- **Las tarjetas ya no dicen «cumple» / «no cumple».** Siguen con su objetivo
  y el año anterior. El ✓/✗ se queda en la tabla por máquina, en Reportes y en
  los reportes impresos.

### Quitado

- Las tarjetas de **Productividad, Tiempo de paro y Acciones** del tablero:
  - La productividad sigue en la tendencia, en «por máquina» y en los
    reportes.
  - El tiempo de paro sigue en «¿Dónde se pierde el tiempo?».
  - Las acciones siguen en su página.
- El tablero ya no lee las acciones.

---

## [1.13.0] — 2026-12-14

### Agregado

- **Cada supervisor ve lo de su departamento** (SPEC-002). La app lo toma del
  campo «departamento» del Directorio de RRHH:
  - ACONDICIONADO: Refilado, Pegado, Revisado, Corte y DEP2.
  - OPERACIONES: Digital, Flexografía, Rotograbado, Laminado y DEP1.
- Aplica en Captura, Pendientes, Reportes (con la exportación a Excel),
  Tablero (con los rechazos de Calidad y «Mi reporte») y Acciones.
- **Catálogos → Áreas y Máquinas**: nueva columna «La ve» y un campo para
  cambiar el departamento de un área o de una máquina. Solo se guarda lo que
  se aparta de lo de inicio.
- El panel del usuario muestra su departamento.

### Sin cambio

- Administrador y Consulta ven todo. El supervisor sin departamento, o con
  otro, también ve todo.
- No hay que publicar reglas: es un filtro de la app.

---

## [1.12.0] — 2026-12-13

### Agregado

- **Reportes: columna Operador** a la derecha de Supervisor (SPEC-012). Trae
  los operadores del turno, uno por renglón, con el nombre del padrón. Los
  turnos de antes de la v1.7.0 lo arman de su reporte, y el administrador lo
  deja guardado.
- **Reportes: filtros de lista en el encabezado** de Fecha, Supervisor,
  Operador y Causa principal, como el autofiltro de Excel:
  - Cada lista se acota con los demás filtros.
  - «(vacías)» junta los turnos sin ese dato, y «Sin explicar» los que están
    debajo del objetivo sin causa.
  - La cuenta dice «N de M reportes» y «Quitar filtros» los limpia.
- **Reportes: ordenar** Producido, Paros, Velocidad, Disp., Product. y Merma.
  Un clic pone el dato mayor arriba y otro clic regresa al orden original.

### Cambiado

- Al cambiar de mes se limpia el filtro de Fecha; los demás se quedan.
- «Ver reportes» del tablero limpia los filtros de columna y el orden.

---

## [1.11.0] — 2026-12-13

### Agregado

- **Importar el Excel de acondicionado** (SPEC-020, fase 2): Catálogos →
  Importar histórico lee REPORTE REFILADO, REPORTE PEGADO, REPORTE REVISADO y
  REPORTE CORTE con «Deshacer importación».
  - Corte: el desarrollo sale de los metros y piezas del Excel.
  - Eje, sustratos y tipo de etiqueta salen de su pestaña «BASE DE DATOS»,
    para la merma estimada.
  - La jornada de 12 horas se deduce de las horas.
  - Columnas que se suman al mismo concepto (Falta de MP y Falta de Core).
  - Avisos de texto en celdas de número y de renglones de más de 720 minutos.
  - Pide primero el catálogo de acondicionado.

### Cambiado

- Al leer columnas con nombres alternos manda el primero de la lista.
- Una columna sin concepto solo se avisa si trae datos.
- «Recalcular» respeta piezas, kilos y merma de otro proceso de acondicionado.
- Semilla: «Falta de Core», el «Mal refilado» de pegado y los defectos de
  impresión de refilado y pegado ya tienen su columna; «Arranque de
  impresión» de refilado se le carga a impresión.

---

## [1.10.0] — 2026-12-13

### Agregado

- **Acondicionado** (SPEC-020, fase 1): captura de Refilado, Pegado, Revisado
  y Corte con su Excel 2026 como base.
  - Catálogos → Áreas → «Cargar catálogo de acondicionado»: áreas, 17
    conceptos nuevos, 28 existentes abiertos a estas áreas, orden de botones
    por área, objetivos de REF1 a COR3 y materiales, sin pisar lo editado.
    Las áreas quedan apagadas hasta activarlas.
  - Corte captura piezas y la app las pasa a metros con el desarrollo de la
    etiqueta; si la galería no lo trae, se escribe.
  - Merma como en impresión (conceptos ÷ metros procesados). Pegado, revisado
    y corte la pesan en kg: se guarda, se estima en metros con el sustrato y
    el eje de la etiqueta, y no se evalúa; el cumplimiento sale de velocidad,
    disponibilidad y productividad. Unidad por área con fecha para pasar a
    metros.
  - La merma que generó otro proceso se captura en su propio grupo y no cuenta
    en el área que la encontró.
  - Jornada de 8 o 12 horas en cada reporte, propuesta con el día anterior;
    el sábado después de un viernes de 12 horas solo espera el turno 1.
- Catálogos → Áreas → Materiales: densidad y calibre para la estimación.

---

## [1.9.0] — 2026-12-11

### Agregado

- **Rechazos de calidad en el tablero** (SPEC-014): lo que Calidad captura en
  Merma → «Rechazos registrados» se lee de su base (con la sesión de la
  galería; no cambian reglas) y se cuenta al operador por su nómina y a la
  máquina que genera el defecto. Solo el rechazo; lo condicionado se dice
  aparte.
  - Tarjeta «Rechazo de calidad»: metros, % de lo producido y folios.
  - Tarjeta «Rechazos de calidad»: por operador (o por máquina, con un
    operador elegido), por defecto, y tabla con % de lo producido y defecto
    principal.
  - «Rechazo de calidad» en la tendencia y en «por máquina».
  - En «Reporte operador» y «Mi reporte»: renglón junto a los indicadores,
    lista de folios y, en «Mi reporte», el rechazo de cada operador.
- Lo que Calidad registra en máquinas que Producción no captura no se suma y
  se avisa; una clave distinta se liga en Catálogos → Máquinas → «Claves del
  Excel y de Calidad» (antes «Claves del Excel»).

---

## [1.8.1] — 2026-12-11

### Cambiado

- Reporte para imprimir (operador y «Mi reporte»): gráficas de **merma** y
  **tiempo de cambio** junto a metros y productividad; se quitó el texto del
  pie; al final, **firma de enterado** de la persona del reporte. La primera
  hoja lleva los indicadores y las cuatro gráficas; lo demás va después.

---

## [1.8.0] — 2026-12-11

### Agregado

- Los **supervisores ven el Tablero** (con los mismos datos que todos).
- **Mi reporte**, a la derecha de «Reporte operador»: hoja carta con los
  turnos que supervisó quien tiene la sesión (por su nómina, y lo importado
  del Excel por su nombre), contra el objetivo y contra la planta, con sus
  operadores y el detalle de los turnos.

---

## [1.7.2] — 2026-12-11

### Cambiado

- Tablero: la tendencia y «por máquina» empiezan con **metros producidos**,
  que también es el primer botón.
- Tablero: se quitó la columna «Debajo» de la tabla por máquina.
- Tablero: se quitó la **cobertura de turnos** (la tarjeta y la tarjeta
  pequeña); el tablero ya no lee los turnos no trabajados. La cobertura sigue
  en Pendientes.

---

## [1.7.1] — 2026-12-10

### Corregido

- El tablero no mostraba a todos los operadores ni todas sus producciones:
  los turnos guardados antes de la v1.7.0 no traían el desglose por operador.
  Ahora se arma solo al abrir el tablero, con lo que ya tiene guardado cada
  reporte (sin recalcular indicadores); el administrador lo deja guardado.
- Una nómina capturada con un carácter de más («489|») salía como otro
  operador «Sin nombre». Ahora la nómina se queda solo con números, se junta
  con la del mismo operador y el nombre sale del padrón.
- Al capturar, una nómina que el padrón dice que no existe ya no deja cerrar.
- El eje de la tendencia enseñaba decimales larguísimos (94.80000000001%).

---

## [1.7.0] — 2026-12-10

### Agregado

- Tablero: filtro de **operador**; con él, todo cuenta sus OP. Los filtros
  se hicieron más compactos para seguir en un solo renglón.
- **Reporte operador**: hoja carta para imprimir o guardar en PDF, con sus
  resultados contra el objetivo y contra la planta en sus mismas máquinas,
  gráficas, por máquina, paros, causas y el detalle de sus turnos.
- Tendencia y «por máquina»: **metros producidos**.
- El resumen del turno guarda lo de cada operador. Para lo guardado antes,
  recalcular en Catálogos → Indicadores.

---

## [1.6.0] — 2026-12-10

### Cambiado (reglas de la empresa, SPEC-008)

- **Disponibilidad sobre el tiempo disponible:** los paros que no se le
  cuentan a la máquina (Comedor, Junta / capacitación, Falta de programa,
  Falta de operador, Falla de energía eléctrica y Liberación del cliente) y el
  tiempo de cambio hasta su objetivo ya no restan disponibilidad.
- **Producción esperada** sobre el mismo tiempo disponible.
- **Cumplimiento:** la productividad entra contra 95%, con tope de 100%.
- La velocidad y la merma no cambian.

### Agregado

- Catálogos → **Indicadores**: prender o apagar cada regla y **recalcular**
  los turnos ya guardados (no cambia nada capturado; conserva la merma).
- Catálogos → Conceptos: «No resta disponibilidad en», por área.
- La captura dice cuántos minutos no se le cuentan a la máquina.
- Al entrar el administrador por primera vez se activan las reglas y se
  marcan los seis paros.

---

## [1.5.4] — 2026-12-10

### Cambiado

- **Objetivo de productividad: 95%** (antes 100%). Al cerrar el turno ya no
  se pide explicación por productividad de 95% o más; Captura, Reportes,
  Pendientes y el tablero la marcan como cumplida. También aplica a lo ya
  capturado: un turno cerrado antes con 95%–100% deja de contar como debajo
  por productividad (su explicación se conserva). El cumplimiento sigue la
  fórmula del Excel.

---

## [1.5.3] — 2026-12-10

### Agregado

- Tablero: debajo de la cobertura de turnos, **cómo se calcula cada
  indicador** (productividad, velocidad, disponibilidad, merma, tiempo de
  cambio y cumplimiento): fórmula, objetivo y cómo se suma en el periodo. Los
  conceptos del cambio y del arranque se listan desde el catálogo.

---

## [1.5.2] — 2026-12-10

### Cambiado

- **Un turno cerrado queda bloqueado para el supervisor** (SPEC-012): ya no
  puede modificarlo, ni dentro de su plazo; lo ve de solo lectura con el
  aviso de pedir la corrección al administrador. Solo el administrador
  corrige un turno cerrado, con motivo y en el historial.
- Reglas de la base: el supervisor solo escribe su reporte mientras está en
  borrador, y ya no escribe el resumen de un turno cerrado. **Hay que
  publicar las reglas** (`database.rules.json`).

---

## [1.5.1] — 2026-12-09

### Agregado

- **Deshacer una importación** (SPEC-016): Catálogos → Importar histórico →
  «Cargas hechas». Quita todo lo importado de un archivo (reporte, resumen y
  acumulados de OP) y **nunca toca lo capturado en la app**. Primero muestra
  qué se borraría y qué se conserva; conserva los turnos importados que ya se
  corrigieron, explicaron o tienen acciones en la app. Se recupera volviendo a
  importar el archivo.
- Cada renglón importado guarda su archivo y cada carga sus meses.

---

## [1.5.0] — 2026-12-09

### Agregado

- **Tablero** (SPEC-014), para el administrador y consulta: indicadores del
  periodo contra su objetivo (✓/✗) y contra el año anterior; tendencia por
  área o por máquina; cada máquina como % de su objetivo; en qué se pierde el
  tiempo; por qué no se cumplió, y cobertura de turnos. Filtros de periodo,
  área y máquina; un clic en una máquina la filtra y «Ver reportes» abre sus
  reportes. Cada gráfica tiene su tabla.
- El resumen del turno guarda la cantidad esperada, el arranque descontado y
  todos los cambios, para sumar sin deducir.

### Notas

- No cambian las reglas de la base: consulta ya podía leer resúmenes, no
  trabajados y acciones.

---

## [1.4.0] — 2026-12-08

### Agregado

- **Horario del turno** (SPEC-006): la hora de inicio no puede ser antes ni
  la de fin después del turno que se captura (el 3 cruza la medianoche). Se
  avisa al escribir, la hora se marca en rojo y el turno no se cierra.
- **Resultados imposibles** (SPEC-006): velocidad del doble del objetivo o
  más y productividad de más de 250% no se capturan; de 150% a 250%, al cerrar
  se pregunta si es real y queda quién lo confirmó.
- **Acciones** (SPEC-011): el responsable se captura por nómina y su nombre
  sale del padrón; se pueden proponer varias acciones a la vez, desde el
  turno o desde la página de Acciones.

### Cambiado

- Los errores de una OP se ven mientras se captura, no hasta cerrar el turno.

---

## [1.3.0] — 2026-12-08

### Cambiado

- **«Guardar borrador» ahora es «Guardar máquina»** y, al guardar, cada OP se
  pliega en una pestaña con máquina, OP y etiqueta. Un clic la despliega
  (SPEC-007). Al agregar otra OP, las anteriores se pliegan; un reporte que ya
  existe abre plegado; la pestaña avisa si a la OP le falta algo y, al cerrar
  el turno, se despliega sola.
- La tarjeta de la OP ya no repite los indicadores: quedan solo en la barra
  del turno, junto a los botones.

---

## [1.2.2] — 2026-12-08

### Corregido

- Si un anulado de la versión anterior no se podía mover (reglas sin
  publicar), Captura abría el turno en blanco y el reporte nuevo lo pisaba.
  Ahora no lo abre y dice por qué.
- «Permiso denegado» al anular o al mover anulados ahora explica que faltan
  publicar las reglas nuevas.

---

## [1.2.1] — 2026-12-08

### Cambiado

- **El tipo de etiqueta se pone solo** a partir del número (SPEC-006), con lo
  que diga la galería de Calidad: la letra o el nombre («Envolvente» → E). El
  campo queda fijo y marcado «de la galería». Si la galería no lo dice, se
  elige a mano y la app avisa qué trae la galería.
- **Paros y merma se apilan en el orden en que se escogen** (SPEC-007), no en
  el del catálogo, y lo conservan al volver a abrir el reporte.

### Corregido

- Si la galería decía el tipo con nombre, el campo quedaba en blanco y el
  objetivo de merma tomaba el de envolvente.

---

## [1.2.0] — 2026-12-08

### Cambiado

- **Anular hace desaparecer el reporte** (SPEC-012). Ya no queda en Captura,
  Pendientes, Reportes ni indicadores, y el turno se puede capturar otra vez.
  Se guarda una copia en `anulados/`, con quién, cuándo y por qué, que solo ve
  el administrador en Reportes → Mostrar: Anulados.
- Los anulados de versiones anteriores se mueven solos cuando el
  administrador abre Reportes de ese mes.
- Reglas: la lectura se da nodo por nodo y `anulados/` es solo del
  administrador. **Hay que publicar `database.rules.json`.**

---

## [1.1.1] — 2026-12-08

### Corregido

- **Un turno con corrida de prueba mostraba 0 producido** (SPEC-006). Los
  metros y paros de la prueba ahora se ven en el turno y en Reportes, con la
  nota de cuánto fue de prueba; siguen fuera de los indicadores. Un turno
  que solo tuvo prueba muestra «—» en los indicadores, también en merma.
- La casilla «Es prueba» ahora dice **«Corrida de prueba (no cuenta en los
  indicadores)»**, con explicación al pasar el cursor. Los indicadores del
  tramo de prueba se ven sin verde ni rojo.

---

## [1.1.0] — 2026-12-08

Un catálogo, un dueño (R7): Producción deja de llevar su propia lista de
máquinas y de etiquetas.

### Cambiado

- **Las máquinas salen del catálogo de Mantenimiento** (SPEC-003). Una máquina
  dada de alta allá, con clave y familia, aparece sola en Producción en el área
  de su familia. Producción guarda por clave solo objetivos, turnos esperados
  y si se captura aquí. Lectura con una segunda credencial del worker
  (`base: 'manto'`) que solo abre `manto_db/maquinas`; si no responde, se usa
  la última lista guardada en el equipo.
- **Las etiquetas salen de la galería de Control de Procesos** (SPEC-006),
  con la misma clave que usa Calidad (812 → 00812). Si la galería no responde,
  se elige el tipo a mano y el reporte se guarda igual.
- Catálogos → Máquinas: ya no se dan de alta máquinas; se asigna área a cada
  familia de Mantenimiento, se apaga la captura de una máquina, y se editan
  las claves del Excel.
- La semilla lleva objetivos por clave de Mantenimiento (LAM1 en vez de LAM).

### Agregado

- **Área Digital** (inactiva), para la Omega (OME1).
- **Claves del Excel** (SPEC-016): LAM → LAM1 y DEP → DEP1 al importar; al
  exportar se regresa la clave del Excel.

### Quitado

- La carga de etiquetas desde la hoja BASE DE DATOS y los nodos
  `prod/etiquetas` y `prod/etiquetasMeta` (y sus reglas). La base pesa unos
  4 MB menos.

### Requiere

- Mantenimiento 2.20.1: su worker y sus reglas publicados.

---

## [1.0.0] — 2026-12-08

Primera versión: reemplaza la captura del Excel «Base de datos impresión
captura» y agrega la causa de cada paro, los turnos no trabajados y la
explicación del no cumplimiento.

### Agregado

- **Acceso con la sesión de la suite** y credencial de la base firmada por el
  worker (SPEC-001, SPEC-017). Tres papeles: Administrador, Supervisor y
  Consulta. Sin acceso anónimo.
- **Captura del reporte de turno** por máquina, fecha y turno, con una o más OP
  (SPEC-006, SPEC-007): operador desde el padrón, etiqueta desde el catálogo,
  paros y merma por concepto con detalle obligatorio en los conceptos clave,
  «Otro» con descripción de al menos 15 caracteres, borrador que se guarda solo
  y en el equipo si se cae la red, validaciones del Excel antes de cerrar.
- **Indicadores con las fórmulas del Excel** (SPEC-008): velocidad,
  disponibilidad, productividad, merma por OP con arranque descontado, tiempo
  de cambio y cumplimiento, por OP y por turno.
- **Por qué no se cumplió** (SPEC-009): al cerrar debajo del objetivo, la app
  sugiere la causa con los paros del turno, pide causa principal, otras causas
  y explicación, y permite proponer una acción.
- **Pendientes y turnos no trabajados** (SPEC-010).
- **Acciones** con responsable, fecha compromiso y cierre (SPEC-011).
- **Correcciones con historial y anulación** (SPEC-012).
- **Catálogos editables** (SPEC-003 a 005): áreas (Refilado, Pegado, Revisado y
  Corte creadas e inactivas), máquinas con objetivos por vigencia, 46
  conceptos, causas, turnos esperados.
- **Etiquetas** cargadas de la hoja BASE DE DATOS (SPEC-006).
- **Exportación** al formato «Base de datos» con las mismas columnas que el
  Excel 2026 (SPEC-015).
- **Importación del histórico** por nombre de columna, sin duplicar
  (SPEC-016). Probada con 2025 (4,833 renglones) y 2026 (5,390).
- Reglas de la base por papel (`database.rules.json`) y pruebas: cálculo,
  reglas (48 casos) y app en navegador (66 casos).
- Caché del service worker `produccion-v1.0.0`.

### Diferencias con el Excel

- Laminado calcula la disponibilidad real; el Excel copiaba el objetivo.
- El cumplimiento se calcula también cuando la merma es cero; el Excel lo
  dejaba vacío por una división entre cero (Anexo B).

---

## [0.1.0] — 2026-12-07

### Agregado

- `SPECS.md` aprobado el 7 de diciembre de 2026: SPEC-001 a SPEC-019, modelo
  de datos, fórmulas del Excel 2026 y semilla de catálogos.
- Proyecto de Firebase `impredimex-produccion` (Realtime Database en
  us-central1, modo bloqueado; Authentication sin proveedores).
