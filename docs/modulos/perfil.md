# Mi perfil (`perfil`)

## Origen en el CRM PHP
- **Sección en MAPA-CRM.md:** perfil
- **Archivos:** `perfil.php` (2 631 líneas, un solo archivo con dos modos), `assets/css/components/perfil.css`
- **Modos:** `perfil.php` = tu perfil · `perfil.php?id=X` = perfil de otra persona (solo superadministrador)
- **Tablas:** `admin_users`, `activity_logs`, `sesiones_activas`, `dispositivos_confianza`, `login_intentos_fallidos`,
  `certificados_medicos`, `citas`, `notas_evolucion` (rendimiento)
- **Permisos:** sesión propia; `superadmin` para ver/editar a otra persona; `puede_ver_logs`, `puede_usar_eco` (píldora)
- **Configuración:** política de Configuraciones › Seguridad (`seg_*`, `pwd_*`), `seg_sesiones_default`

## Destino en Ecognia
| Parte | Archivo(s) |
|---|---|
| Tipos y Zod | `packages/shared/src/perfil.ts` |
| Servicio | `apps/api/src/modulos/perfil/` (datos, seguridad, sesiones, actividad, admin) |
| Endpoints | `apps/api/src/app/api/perfil/…` (reutiliza `modulos/acceso/`: política, TOTP, contraseñas, avisos por correo) |
| Pantalla | `apps/web/src/modulos/perfil/` (una subcarpeta por pestaña) |
| Ruta | `/perfil` (propio) y `/perfil/:id` (otra persona, solo superadmin) |

## Reestructuración (regla de Carlos: se preservan las funciones; estilo y orden se rehacen)
- Pestañas con `PestanasGoo`: **Resumen · Mis datos · Seguridad · Permisos · Actividad** (+ **Guía del CRM** cuando se
  migre Eco). «Rendimiento» e «Historial» se unen en **Actividad** (gráfica de 30 días arriba, historial con filtros abajo).
- **Seguridad** se ordena por tarjetas: puntaje de seguridad → Contraseña → Verificación en dos pasos (asistente de 3
  pasos: escanear QR → escribir código → guardar códigos) → Sesiones y dispositivos → Intentos fallidos.
- Las acciones que piden la contraseña actual (cambiar correo, desactivar 2FA, regenerar códigos, desvincular Google)
  usan una sola ventana de confirmación del kit en lugar de un campo en cada formulario.
- Vista de otra persona (superadmin): las acciones de administrador van juntas en una tarjeta «Administrar cuenta».
- Los avisos de resultado son `toast()` del kit (en el PHP eran mensajes al recargar la página).

## Rondas
- **perfil-1:** Resumen, Mis datos, Contraseña, Verificación en dos pasos y códigos de respaldo (libera el paso
  obligatorio «configurar 2FA» del login).
- **perfil-2:** Sesiones y dispositivos, intentos fallidos, puntaje de seguridad, Permisos, Actividad (gráfica, filtros,
  exportar CSV y Excel).
- **perfil-3:** vista de otra persona con todas las acciones del superadministrador. ✅

## perfil-1 ✅
- API: `GET/PUT /api/perfil`, `POST /api/perfil/password`, `POST /api/perfil/2fa` (`iniciar` · `confirmar` · `desactivar` ·
  `codigos`), `POST /api/perfil/google`. Todas responden mientras falte activar la verificación obligatoria
  (`conPasosPendientes: '2fa'`), no con la contraseña temporal pendiente.
- El secreto pendiente de la verificación va en un token firmado de 10 minutos (máx. 8 intentos), no en una sesión.
- Arreglos de paso: el access token ahora lleva la marca `f2fa` (antes la API no exigía el paso, solo la pantalla) y la
  familia de la sesión (`fam`), para que cambiar la contraseña cierre las otras sesiones y no la tuya (la cookie del
  refresh solo viaja a `/api/auth`). El marco y las preferencias responden durante ese paso.
- Diferencia aceptada: el emisor del QR es «Ecognia» (en el CRM, «Ecomedicc CRM»); las cuentas ya activadas siguen igual.

## perfil-2 ✅
- Seguridad: Sesiones abiertas (las del CRM y las de Ecognia; «Esta sesión»; límite de dispositivos), «Gestionar»
  (todas, ponerles nombre, cerrar una), «Cerrar las demás»; Dispositivos de confianza (quitar uno o todos); Intentos
  fallidos (últimos 10, bloqueo); Reglas de la organización (enlace a Configuraciones › Seguridad para el superadmin).
- Actividad (une «Rendimiento» e historial): 30 días (totales, comparación, días activos, racha, hoy, última acción),
  barras por día, módulos más usados, horas con la hora pico, producción clínica si existen las columnas; historial
  (200) con filtros por módulo y fechas; exportar CSV y Excel con el mismo formato del CRM.
- API: `GET /api/perfil/seguridad`, `POST /api/perfil/sesiones`, `POST /api/perfil/dispositivos`,
  `GET /api/perfil/actividad`, `GET /api/perfil/historial` (`?exportar=csv|xls`).
- Tabla nueva `jwt_sesiones_nombres` (sql/003, la API la crea sola): nombre propio de las sesiones de Ecognia.
- Arreglo: las fechas de `jwt_sesiones` se comparan en hora de Santo Domingo (`fechaBd`), no con `NOW()` del servidor.
- Diferencias aceptadas: la ubicación por IP muestra la que el CRM ya guardó (`ubicacion_cache`); Ecognia no consulta
  servicios externos con la IP. La pestaña Permisos del CRM solo existe al ver a otra persona: va en perfil-3.

## perfil-3 ✅
- Perfil de otra persona en `/perfil/:id` (solo superadministrador; `perfil?id=X` del CRM redirige ahí; tu propia
  cuenta vuelve a Mi perfil). En el menú cuenta como «Usuarios». Pestañas: Resumen · Datos (con el rol) · Seguridad ·
  Permisos (solo aquí) · Actividad.
- Seguridad reordenada: su estado (2FA, contraseña, fallos) → «Administrar cuenta» (contraseña temporal, enlace,
  forzar cambio, desbloquear, quitar 2FA, cerrar sus sesiones, olvidar sus dispositivos, activar/desactivar) y
  «Dispositivos a la vez» → sus sesiones (solo verlas) e intentos → reglas.
- Permisos: resumen por sección del catálogo (cuántos tiene de cuántos); se editan en el módulo Usuarios.
- Cambiar el rol aplica la plantilla de permisos del rol (`modulos/usuarios/permisos.ts` = `permisos_catalogo.php`,
  listo para Usuarios); debe quedar al menos un superadministrador activo.
- Todo queda en `activity_logs` (módulo `usuarios`, con datos antes/después y referencia cuando la tabla los tiene).
- API: `GET/PUT /api/usuarios/:id`, `POST /api/usuarios/:id/acciones`, `GET /api/usuarios/:id/{seguridad,actividad,historial,permisos}`;
  403 para cualquier otro rol y 409 sobre la propia cuenta.
- Pendiente: los avisos por WhatsApp (contraseña temporal, desactivar) llegan cuando se migre Notificaciones; el
  aviso por correo sí se envía.

## Lista de paridad

### Pantalla
- [x] Cabecera: foto o iniciales, nombre, usuario, rol (insignia), estado, último acceso, píldora «Eco IA / Sin Eco IA» (`puede_usar_eco`)
- [x] Resumen: tarjetas de totales (acciones registradas, acciones hoy, sesiones activas) y datos de la cuenta
- [x] Puntaje de seguridad con su lista (2FA, contraseña al día según `pwd_vence_dias` (180 por defecto), sin bloqueos, intentos fallidos en 7 días…)
- [x] Permisos: los módulos agrupados por áreas (`GRUPOS_PERMISOS`), con lo que puede y no puede
- [x] Rendimiento: actividad diaria de 30 días, días activos, racha, acciones vs. 30 días anteriores, hoy, última acción, contadores por módulo (citas, certificados, notas) según existan las columnas
- [x] Historial: últimas acciones con filtro por módulo y rango de fechas (módulos disponibles del propio usuario), íconos por tipo de acción
- [ ] Guía del CRM (solo superadmin, en su perfil): avance de los recorridos de Eco por rol, persona y recorrido → con Eco

### Acciones sobre la propia cuenta
- [x] `actualizar_perfil` — nombre (obligatorio, máx. 120), correo válido, teléfono; cambiar el propio correo pide la contraseña actual y se confirma con el enlace que llega al nuevo; actualiza la sesión
- [x] `cambiar_password` — actual + nueva + confirmar; valida la política (`seg_validar_password`), guarda, cierra las otras sesiones, log y aviso por correo
- [x] `desvincular_google` — pide contraseña; `google_id = NULL`; log y aviso
- [x] `iniciar_2fa` — no si ya está activa; secreto nuevo; QR dibujado en el navegador (nunca a un servicio externo) y clave para escribir a mano
- [x] `confirmar_2fa` — máximo 8 intentos; activa, guarda códigos de respaldo hasheados, marca `two_factor_ultimo_paso`, libera el 2FA obligatorio; muestra los códigos una sola vez; log y aviso
- [x] `desactivar_2fa` — no si la política lo exige para el rol; pide contraseña; borra secreto, códigos y dispositivos de confianza; log y aviso
- [x] `regenerar_codigos_respaldo` — pide contraseña; los anteriores dejan de servir; muestra los nuevos una vez; log
- [x] `cerrar_otras_sesiones` — todas menos la actual; log
- [x] `cerrar_sesion_individual` — una (nunca la actual ni de otro); log
- [x] `renombrar_sesion` — nombre personalizado (máx. 80, vacío = quitar)
- [x] `olvidar_dispositivo` / `olvidar_dispositivos` — quita dispositivos de confianza (volverán a pedir el código); log
- [x] Contraseña actual incorrecta cuenta como intento fallido: al llegar al máximo bloquea la cuenta y cierra la sesión (`pf_verificar_actual`)
- [x] Exportar historial a CSV y a Excel (respeta los filtros); log «exportar»

### Acciones del superadministrador sobre otra persona (perfil-3)
- [x] `actualizar_perfil` de otro, incluido el rol (nunca sobre sí mismo)
- [x] `admin_desactivar_2fa` — quita 2FA, dispositivos y sesiones; avisa si su rol la exige
- [x] `resetear_password_admin` — contraseña temporal (deberá cambiarla), cierra sesiones, aviso por correo (WhatsApp: con Notificaciones)
- [x] `enviar_enlace_admin` — enlace para que elija su contraseña (vence en 2 h, un solo uso)
- [x] `forzar_cambio_password` — `requiere_cambio_password = 1`
- [x] `desbloquear_usuario` — `intentos_fallidos = 0`, `bloqueado_hasta = NULL`
- [x] `cambiar_estado` — activar/desactivar (desactivar cierra todo; WhatsApp: con Notificaciones)
- [x] `guardar_limite_sesiones` — 0–10 o por defecto (no al superadmin); cierra las sesiones que sobren
- [x] `cerrar_sesiones_usuario` — todas sus sesiones y dispositivos de confianza
- [x] `olvidar_dispositivos` de otra persona

### Seguridad de la página
- [ ] Sin caché (`no-store`), no se puede incrustar en otra página; todas las acciones con la sesión y su permiso (en Ecognia, el token JWT reemplaza al CSRF)

## Parte B · Interfaz M0–M7 (26-dic-2026)
Módulo 13 de `docs/plan-ui-por-modulo.md` (los chicos), junto con Usuarios, Perfil, Contactos, Seguros, Reportes, Ayuda,
Certificación y la copia de pacientes.
- **M1:** sin hoja CSS propia ni clases `ck-*`; piezas del kit (Pagina, CabeceraPagina, Tabla, TarjetaCifra, Campo,
  Seleccion, Fecha, Insignia, Aviso, Chip, Vacio, Paginacion). Tokens en `estilos/tokens-finanzas.css`.
- **M2:** barras y mapas de calor con `GraficaBarras`/`MapaCalor` (2D·3D); rankings con `ListaBarras`.
- **M4:** usuarios sin salto (CLS 0,164 → 0,011); Mi perfil carga Seguridad y Actividad aparte; Certificación precarga.
- **M7:** guardian-espaciado aplicado (una acción principal, relleno igual, radios internos menores); pruebas
  `packages/shared/test/contactos-seguros.test.ts`, `seguros-redondeo.test.ts`, `apps/web/test/m13-reportes-perfil.test.ts`
  y `e2e/flujos/61-modulo13-pantallas.spec.ts`.
