# Plan de respaldos de la base y los archivos

> **Estado: res-1 construida (25-dic-2026, Carlos eligió este plan).** Está en `/base-datos` › Respaldos; la guía para
> restaurar es `docs/restaurar-respaldo.md`. Sigue res-2 (copia en OneDrive). Resumen de lo hecho en §7.
>
> Carlos no sabe cómo se hacen hoy los respaldos de la base. Este plan lo resuelve
> **dentro de Ecognia**, sin depender de que alguien se acuerde. Rondas `res-0` … `res-3`. Se ve en el Centro de seguridad
> (`plan-centro-seguridad.md`, sección «Base y respaldos»).

## 1. La regla: 3-2-1, cifrado y probado
- **3 copias** (la base viva + 2 respaldos), en **2 lugares distintos**, y **1 fuera del servidor** de SmarterASP.
- Cifradas antes de salir del servidor. Sin la clave no se pueden leer, porque llevan datos de pacientes.
- **Se prueban:** una vez al mes, un respaldo se restaura en una base de prueba. Un respaldo que nunca se probó no cuenta.

## 2. Las capas
| Capa | Qué | Quién la hace |
|---|---|---|
| **A · SmarterASP** | El respaldo del panel del hosting, si lo ofrece para PostgreSQL | Carlos lo revisa en el panel (§4) |
| **B · Respaldo de Ecognia** | Un cron diario que exporta **todas las tablas** en un archivo comprimido y cifrado, y lo guarda en la carpeta privada (`Ecognia/respaldos/`). Hace esto: 7 diarios, 4 semanales y 12 mensuales. Funciona sin instalar nada en el servidor | Ecognia, solo |
| **C · Copia fuera del servidor** | La copia de la capa B (y los archivos de `Ecognia/`) se sube cifrada a un almacenamiento externo: Google Drive o OneDrive de la clínica, o Backblaze B2 | Ecognia, solo (`plan-integraciones.md`, grupo Respaldos) |

## 3. Restaurar
- Pantalla en el Centro de seguridad: lista de respaldos (fecha, tamaño, dónde está, si se probó), «Descargar» (solo
  superadmin, queda en la bitácora) y «Probar restauración» en una base de prueba aparte.
- **Restaurar sobre la base real** no se hace con un botón. Lleva su guía paso a paso y lo hace el superadmin con la
  confirmación escrita, para que nadie lo dispare por error.
- Si un respaldo falla o no corre en 26 horas, avisa a `admin@ecomedicc.do` (alerta grave).

## 4. Lo que tiene que hacer Carlos (una sola vez)
1. En el panel de SmarterASP, ir a **Bases de datos** y abrir la base PostgreSQL de Ecognia. Ver si hay una opción de
   «Backup» o «Respaldo» y si se puede programar. Si no está clara, preguntar en el chat 24/7 de SmarterASP: *«¿Mi
   base PostgreSQL tiene respaldo automático? ¿Cada cuánto y cuántos días se guardan? ¿Puedo descargarlo?»*
2. Elegir dónde va la copia de fuera (decisión R1).
3. Guardar la **clave de cifrado** de los respaldos en un lugar seguro fuera del CRM (un gestor de contraseñas o un papel
   en la caja fuerte). Sin ella, un respaldo no sirve.

## 5. Rondas
| Ronda | Contenido |
|---|---|
| **res-0** | Ficha; respuesta de SmarterASP; prueba de qué tan rápido exporta la base actual |
| **res-1** | Capa B: exportar por lotes (sin cargar todo en memoria), comprimir y cifrar; retención 7/4/12; latido del cron |
| **res-2** | Capa C: subida cifrada al almacenamiento elegido, con reintento y verificación de la huella |
| **res-3** | Pantalla en el Centro de seguridad, «Probar restauración» automática mensual y alertas |

## 6. Decisiones para Carlos
- **R1 (respondida, 29-nov):** la copia de fuera va en **OneDrive de Microsoft 365** (Carlos ya lo paga). Se sube con
  Microsoft Graph, usando la misma aplicación de Microsoft que el inicio de sesión, el calendario y Excel
  (`plan-integraciones.md` §1b), en una carpeta solo para Ecognia.
- **R2.** ¿Cuántos respaldos guardar? Se construyó con lo recomendado: 7 diarios, 4 semanales y 12 mensuales.

## 7. res-1 construida (25-dic-2026)
- **Clave de recuperación:** pareja X25519. El servidor guarda solo la pública (`sistema.respaldo_claves`, migración 148);
  la privada se muestra una vez y para activarla hay que escribir su último grupo y la contraseña de la cuenta. Llega un
  correo cuando cambia. Cada respaldo recuerda su clave.
- **Archivo:** todas las tablas y secuencias en una foto fija de la base → gzip → AES-256-GCM en flujo, en
  `<carpeta privada>/respaldos`. Se vuelve a leer del disco para comprobar su SHA-256.
- **Cuándo:** desde las 2 a. m., una vez al día, con 3 intentos. Lo despiertan el reloj de la API (cada hora) y
  `/api/cron/agenda`. Un índice único impide dos a la vez; uno cortado por un reinicio se marca como fallido a los 10 min.
- **Aviso:** si el último falló o pasaron 26 horas, un correo al día a `ALERTA_ERRORES_A` (o al correo del administrador)
  y un aviso rojo en la pantalla. Un respaldo cuyo archivo falta o no mide lo que debe no cuenta como hecho.
- **Medido** con datos ficticios: 400 000 filas en 4 segundos y 18 MB; restaurarlas, 30 segundos.
- **Prueba automática en cada PR** (`e2e/flujos/47-respaldos.spec.ts`): crear, descargar, restaurar en una base vacía y
  comparar todas las tablas fila por fila.
- **Falta:** archivos subidos y copia en OneDrive (res-2); prueba mensual sola en producción (res-3).
