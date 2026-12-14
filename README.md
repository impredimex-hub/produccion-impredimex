# Producción — Impredimex

Registro del reporte de turno de cada máquina y de **por qué** no se cumplió
el indicador: paros y merma con su causa, turnos no trabajados, explicación del
supervisor y acciones.

Sexta aplicación de la suite Impredimex. Comparte inicio de sesión y padrón con
Recursos Humanos, EPP, Ingeniería de Procesos, Control de Procesos y
Mantenimiento.

**Versión vigente:** 1.13.0
**Aplicación:** https://impredimex-hub.github.io/produccion-impredimex/
**Portal de la suite:** https://impredimex-hub.github.io/

---

## Qué hace

- **Captura** (supervisor): el reporte de cada máquina en su turno, con una o
  más OP. Paros y merma por concepto; los conceptos clave piden su causa
  (qué falló, qué material, si la liberación estaba agendada…) y «Otro» no se
  graba sin descripción. Los indicadores del Excel se calculan al momento.
- **Por qué no se cumplió**: al cerrar un turno debajo del objetivo, la app
  propone la causa con los paros del turno y pide la explicación.
- **Pendientes**: qué turnos faltan por registrar, y marcar los no trabajados
  con su causa.
- **Reportes**: consulta por mes, detalle, correcciones con historial y
  exportación al Excel «Base de datos» con las mismas columnas de siempre.
- **Acciones**: lo que se va a hacer con una causa, con responsable y fecha.
- **Tablero** (administrador, supervisores y consulta; «Mi reporte» del
  supervisor): cómo van las máquinas y los
  procesos contra sus indicadores en el periodo que se elija, con tendencia,
  comparación con el año anterior, en qué se pierde el tiempo y por operador
  (con su reporte en hoja carta).
- **Catálogos** (administrador): áreas, objetivos y turnos esperados de cada
  máquina, conceptos, causas e importación del histórico (con «Deshacer», que
  quita solo lo importado de un archivo y nunca lo capturado en la app). Las máquinas salen
  del catálogo de Mantenimiento y las etiquetas de la galería de Control de
  Procesos: no se capturan dos veces.

## Documentación

| Archivo | Qué contiene |
|---|---|
| [`SPECS.md`](./SPECS.md) | Fuente de verdad del comportamiento. Todo cambio empieza aquí |
| [`HANDOVER.md`](./HANDOVER.md) | Guía técnica: servicios, puesta en marcha, publicación, pruebas, problemas comunes |
| [`CHANGELOG.md`](./CHANGELOG.md) | Historial de versiones |

## Quién entra

Se da acceso en **Recursos Humanos → Directorio → llave → Producción**, con uno
de tres papeles: Administrador, Supervisor o Consulta (SPEC-002). Sin papel se
entra como Consulta.

## Servicios

| Servicio | Qué contiene |
|---|---|
| GitHub `impredimex-hub` | Código y hospedaje (GitHub Pages) |
| Firebase `impredimex-suite` | Inicio de sesión y padrón de personal de toda la suite |
| Firebase `impredimex-produccion` | Realtime Database con los datos de esta app |
| Worker de Cloudflare `mantoapp-push` | Entrega la credencial de la base a quien tiene sesión de la suite (SPEC-017) |

Ninguna credencial vive en este repositorio.
