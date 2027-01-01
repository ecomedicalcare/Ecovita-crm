# Cambiar las claves de Ecognia

> Para qué: una clave se pudo filtrar, alguien con acceso se fue, o toca el cambio anual. Aquí van solo los **nombres**:
> los valores nunca se escriben en el repositorio, en un PR ni en un chat.

## Antes de cambiar cualquiera
1. Comprobar que hay un respaldo de hoy en **Base de datos › Respaldos**.
2. Guardar una copia del `.env.production` en el gestor de contraseñas (no en el correo ni en la computadora).
3. Crear la clave nueva: `openssl rand -base64 48`. Una distinta para cada nombre.
4. Cambiar **una a la vez**, subir `reinicio.txt` o volver a correr el último despliegue, y comprobar `/api/health`.

### Cambiar una firma sin sacar a nadie
Vale para `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` y `MI_CITA_SECRET`:
1. Copiar el valor actual a la variable con el mismo nombre terminada en `_ANTERIOR` y poner el nuevo en la de siempre. Reiniciar.
2. Borrar la `_ANTERIOR` y reiniciar cuando venza lo ya firmado: 8 días después para las sesiones. Para «Mi cita», cuando pase la
   última cita que ya tenía su correo enviado.
3. **Si la clave se filtró, no se usa `_ANTERIOR`**: seguiría valiendo para quien la tiene. Se cambia y todos entran de nuevo.

## Claves del servidor (`.env.production`)
| Clave | Qué pasa al cambiarla | Cómo comprobar |
|---|---|---|
| `JWT_ACCESS_SECRET` | Con el viejo en `JWT_ACCESS_SECRET_ANTERIOR`, nada que se note: solo quien esté dentro del portal entra otra vez | Entrar y abrir un enlace nuevo del portal |
| `JWT_REFRESH_SECRET` | Con el viejo en `JWT_REFRESH_SECRET_ANTERIOR`, nada; sin él, todos tienen que entrar otra vez. **Si `ECF_CLAVE_CIFRADO` está vacía, no la cambies**: primero sigue la sección de abajo | Entrar con un usuario |
| `MI_CITA_SECRET` | Con el viejo en `MI_CITA_SECRET_ANTERIOR`, nada; sin él, los enlaces ya enviados dejan de servir | Abrir el enlace de una cita nueva |
| `CRON_SECRET` | Las tareas programadas fallan hasta poner la misma en GitHub (Settings › Secrets) y en cron-job.org, si se usa | Correr «Tareas programadas» a mano |
| `PGPASSWORD` | Ecognia se cae entre el cambio en el panel de SmarterASP y el cambio en el archivo: hacerlo fuera de horario | `/api/health` dice `db: ok` |
| `VISOR_CLAVE_SERVICIO` | El visor avanzado no abre hasta poner la misma en `CLAVE_SERVICIO` de su servidor | Abrir un estudio en el visor |
| `TURNSTILE_SECRET_KEY`, `RECAPTCHA_SECRET_KEY` | Nadie pasa la verificación del login si no corresponde a su clave pública | Entrar en una ventana privada |
| `GOOGLE_CLIENT_SECRET`, `MICROSOFT_CLIENT_SECRET` | No se entra con esa cuenta hasta ponerla. La de Microsoft también la usa la copia en OneDrive | Entrar con Google y con Microsoft; hacer un respaldo |
| `MAIL_PASSWORD`, `ANTHROPIC_API_KEY` | Nada más: se crea la nueva en el proveedor y se borra la vieja | Correo de prueba; una pregunta a la IA |

## Las dos que cifran datos: no se cambian sin plan
- **`ECF_CLAVE_CIFRADO`** cifra el certificado del e-CF, las claves de Configuraciones, la conexión con OneDrive y las cuentas de
  banco de Nómina. Si se cambia, lo ya cifrado **deja de leerse**. Antes hay que tener a mano el certificado con su clave, las claves
  de los proveedores y las cuentas de banco, para volver a escribirlos.
- **`DOSFA_CLAVE`** cifra la verificación en dos pasos. Si se cambia, cada persona tiene que activarla de nuevo.
- **Poner `ECF_CLAVE_CIFRADO` cuando estaba vacía no rompe nada**: lo anterior se sigue leyendo mientras no cambie
  `JWT_REFRESH_SECRET`. El arranque vuelve a cifrar las claves de Configuraciones. El certificado y lo demás se guardan de nuevo a
  mano antes de tocar `JWT_REFRESH_SECRET`.

## Las que se cambian en una pantalla
- **Correo, IA, SMS, WhatsApp y JCE:** crear la nueva en el proveedor, escribirla en Configuraciones, probarla y borrar la vieja.
- **Clave de recuperación de los respaldos:** en Base de datos › Respaldos. Los respaldos de antes se abren solo con la anterior:
  guardar las dos.
- **OneDrive:** desconectar y volver a conectar en Base de datos › Respaldos.

## Las de GitHub
- `FTP_PASSWORD`: cambiarla en el panel de SmarterASP, después en GitHub, y volver a correr el último despliegue.
- Tokens personales y aplicaciones con acceso: GitHub › Settings › Applications. Quitar lo que no se reconozca.

## Si la clave ya se filtró
1. Cambiarla **primero** en el proveedor o en el servidor; borrar el mensaje o el archivo no basta.
2. Cerrar todas las sesiones si fue una de las `JWT_…`: cambiarla ya lo hace.
3. Revisar la bitácora desde la fecha de la fuga: entradas, exportaciones y cambios de permisos.
4. Anotar qué clave fue, desde cuándo y quién la cambió.

## Cada cuánto
Una vez al año todas las que no cifran datos, y el mismo día cuando se va alguien que las conocía.
