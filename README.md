# Producción — Impredimex

Registro del reporte de turno de cada máquina y de **por qué** no se cumplió
el indicador: paros y merma con su causa, turnos no trabajados, explicación del
supervisor y acciones.

Sexta aplicación de la suite Impredimex. Comparte inicio de sesión y padrón con
Recursos Humanos, EPP, Ingeniería de Procesos, Control de Procesos y
Mantenimiento.

**Versión vigente:** sin publicar (en construcción la 1.0)
**Aplicación:** https://impredimex-hub.github.io/produccion-impredimex/
**Portal de la suite:** https://impredimex-hub.github.io/

---

## Documentación

| Archivo | Qué contiene |
|---|---|
| [`SPECS.md`](./SPECS.md) | Fuente de verdad del comportamiento. Todo cambio empieza aquí |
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
