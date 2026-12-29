# Producción — Impredimex

Registro del reporte de turno de cada máquina y de **por qué** no se cumplió
el indicador: paros y merma con su causa, turnos no trabajados, explicación del
supervisor y acciones.

Sexta aplicación de la suite Impredimex. Comparte inicio de sesión y padrón con
Recursos Humanos, EPP, Ingeniería de Procesos, Control de Procesos y
Mantenimiento.

**Versión vigente:** 1.24.0
**Aplicación:** https://impredimex-hub.github.io/produccion-impredimex/
**Portal de la suite:** https://impredimex-hub.github.io/

---

## Qué hace

- **Captura** (supervisor), en tres pasos (v1.16.0). Primero «Turnos por
  capturar»: las máquinas del turno que va por la hora y en qué va cada una.
  Para otro turno u otro día se toca el turno o la fecha (v1.17.0). Con
  **Mi jornada** de 12 horas, el supervisor ve su turno completo y su parte
  del otro; el de noche continúa el turno que dejó abierto el de día (v1.20.0).
  Luego, por máquina:
  1. **Producción**: los datos de cada OP. El horario del turno ya viene, y
     se puede seguir con la OP del turno anterior. Si las OP no cubren el
     turno, al dar «Siguiente» pregunta por qué no trabajó la máquina en ese
     rato y no deja avanzar sin la respuesta (v1.23.0). Al inicio o al final
     del turno se puede contestar «Lo captura otro supervisor (turno de 12
     horas)»: el turno queda abierto para él (v1.22.0).
  2. **Paros y merma**, por OP: botones con los conceptos más usados y una
     ventana que pide la cantidad y el detalle que exige cada uno (qué falló,
     qué material…). Comedor: 15, 30 o 45 minutos. Cada OP se guarda antes de
     pasar al análisis; si no tiene merma, pregunta si es correcto (v1.23.0).
  3. **Análisis y cierre**: los indicadores del turno y de cada OP (pestañas),
     dónde se perdió el tiempo, la causa principal (la app la sugiere) y los
     sucesos. Si el turno quedó debajo, se explica cada OP que quedó debajo
     (v1.23.0). Cada suceso lleva su tipo, un comentario de al menos 35
     caracteres y a qué indicador le pegó. Todo indicador debajo del objetivo
     debe quedar explicado.
- **Reportes**: consulta por periodo (Inicio y Fin, v1.24.0), detalle,
  correcciones con historial y exportación al Excel «Base de datos» con las
  mismas columnas de siempre.
- Lo que falta por registrar y los turnos no trabajados se ven y se marcan en
  Captura → Turnos por capturar. La pestaña Pendientes se quitó en la v1.24.0.
- **Acciones**: lo que se va a hacer con una causa, con responsable y fecha.
- **Tablero** (administrador, supervisores y consulta; «Mi reporte» del
  supervisor): cómo van las máquinas y los
  procesos contra sus indicadores en el periodo que se elija, con tendencia,
  comparación con el año anterior, en qué se pierde el tiempo y por operador
  (con su reporte en hoja carta). **¿Dónde se pierde la productividad?**
  (v1.20.0) reparte las horas programadas en productivo, velocidad, tiempo
  muerto por fallas, falta de personal y operación normal. **Capacidad**
  (v1.21.0): una gráfica por máquina con lo producido por semana, mes o año,
  con su promedio por periodo trabajado, el mejor y lo que da por turno.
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
