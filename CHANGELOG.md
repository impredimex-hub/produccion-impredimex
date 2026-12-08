# Changelog

Todos los cambios notables de esta aplicación se documentan aquí.

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y el proyecto usa [Versionado Semántico](https://semver.org/lang/es/).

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
