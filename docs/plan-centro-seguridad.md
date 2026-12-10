# Plan del Centro de seguridad (reemplaza «Compatibilidad PHP»)

> **Estado: propuesta (29-nov-2026).** Carlos: la Compatibilidad PHP no aplica en Ecognia. En su lugar, algo sobre la
> ciberseguridad del CRM **en todos los aspectos**. Rondas `seg-0` … `seg-5`. Ecognia está hecha en **TypeScript sobre
> Node.js**, así que lo que era «revisar la versión de PHP» pasa a ser revisar Node, Next.js y las dependencias npm.
> Reemplaza a «Diagnóstico del sistema» de `plan-modulos-nuevos.md`.

## 1. Qué es
Una pantalla (`/seguridad`, en Configuraciones › Sistema) que dice **qué tan protegido está el CRM ahora mismo** y qué
hacer si algo pasa. **Solo lee y avisa**: no cambia nada sin una confirmación. Usa los 15 puntos de
`plan-auditoria-final.md` como lista viva, revisada todos los días, y no una sola vez al final.

## 2. Secciones (`PestanasGoo`)
| Sección | Qué muestra | De dónde sale |
|---|---|---|
| **Resumen** | Puntaje de 0 a 100 con lo más urgente arriba y «Cómo arreglarlo» en cada punto; tendencia de 30 días | Todas las demás |
| **Accesos** | Intentos fallidos y bloqueos (por usuario e IP), sesiones abiertas con «Cerrar», cuentas **sin 2FA ni llave de acceso**, superadmins, contraseñas viejas, usuarios inactivos que conservan permisos, entradas desde un país o equipo nuevo | `seguridad.limites`, sesiones, usuarios, bitácora |
| **Permisos** | Quién tiene los permisos peligrosos (borrar para siempre, exportar, configurar, gestionar usuarios, cerrar períodos, certificado e-CF) y los cambios de permisos recientes | `seguridad.usuario_permisos`, bitácora |
| **Datos sensibles** | Exportaciones (quién, qué, cuántos), descargas masivas, accesos a expedientes fuera de lo normal (por ejemplo, alguien que abre 50 expedientes en una hora o fuera de su horario), lo que salió por correo o WhatsApp con archivos | bitácora (`sistema.auditoria`) |
| **Servidor y app** | Versión de Node y su fin de soporte, versión de Next.js y React, `npm audit` del último despliegue (altas y críticas), paquetes sin uso. Cabeceras (CSP, HSTS, `frame-ancestors`…) revisadas contra la propia URL, certificado TLS y su vencimiento, `.env` completo (secretos JWT largos, `COOKIE_SECURE`), carpeta privada fuera de la web y la prueba de que un archivo clínico no se abre sin sesión | Revisión en el servidor + `seguridad.json` que genera el CI en cada despliegue |
| **Base y respaldos** | Conexión con SSL, migraciones al día, usuario de la base con lo mínimo, fecha y tamaño del último respaldo y la última **prueba de restaurar** | PostgreSQL + registro de respaldos |
| **Integraciones** | Claves y certificados por vencer (certificado e-CF, tokens de WhatsApp, claves de IA y de correo), proveedores con errores, webhooks con firma | Configuraciones, hub |
| **Tareas programadas** | Última corrida de cada cron (agenda, padrón, correo, limpieza) y si alguno no corre hace rato | latido de cada cron |
| **Incidentes** | Botones con confirmación y bitácora: cerrar todas las sesiones, obligar a cambiar contraseñas, bloquear a un usuario, modo mantenimiento, rotar las claves de sesión (con su guía) | — |

## 3. Alertas
Van a la campanita de quien tenga el permiso y, las graves, por correo al administrador:
- muchos fallos de entrada;
- un superadmin nuevo o un cambio de permisos peligrosos;
- una exportación grande;
- un certificado o una clave por vencer en 15 días;
- un cron parado;
- `npm audit` con algo crítico.

Las reglas y los umbrales se ajustan en la misma pantalla.

## 4. Informe
PDF «Estado de seguridad» con la fecha, para el abogado, un auditor o la DGII. Sirve también como evidencia de las
medidas de seguridad que pide la Ley 172-13 (art. 5.5). Exportarlo queda en la bitácora.

## 5. Permisos
Permiso nuevo `puede_ver_seguridad`, que hereda de `puede_ver_logs` (así nadie pierde acceso; `puede_ver_compatibilidad_php` se borró en lim-2). Los botones de
Incidentes piden además `puede_configurar_sistema`, solo para superadmin.

## 6. Rondas
| Ronda | Contenido |
|---|---|
| **seg-0** | Ficha, bocetos en `/kit`, lista de reglas con su puntaje |
| **seg-1** | Accesos y Permisos (con «Cerrar sesión» y el aviso de cuentas sin 2FA) |
| **seg-2** | Servidor y app: `seguridad.json` en el CI (`npm audit`, versiones, `knip`), revisión de cabeceras, TLS y `.env` |
| **seg-3** | Datos sensibles y alertas (reglas de comportamiento raro sobre la bitácora) |
| **seg-4** | Base y respaldos, Integraciones, Tareas programadas (latido de cada cron) |
| **seg-5** | Incidentes e informe PDF; `auditor-seguridad` y `auditor-roles` al cerrar |
| **seg-6 … seg-9** | Monitoreo de amenazas en tiempo real (§8) |

## 7. Decisiones para Carlos
- **S1.** ¿Se llama «Centro de seguridad» y va en Configuraciones › Sistema?
- **S2 (respondida, 29-nov):** las alertas graves llegan por correo a `admin@ecomedicc.do`.
- **S3 (respondida, 29-nov):** Carlos no sabe cómo se hacen hoy. Los hace Ecognia según `plan-respaldos.md`.

## 8. Monitoreo de ciberseguridad en tiempo real (pedido de Carlos, 30-nov-2026)
Carlos mandó un documento con un módulo de monitoreo de amenazas y auditoría clínica en vivo. Se suma a este plan como
rondas **seg-6 … seg-9**, adaptado al stack real de Ecognia:
- **API:** Next.js con `conAuth` y `middleware.ts`, no Express.
- **Base:** PostgreSQL detrás de PgBouncer en modo transacción, sin estado de sesión.
- **Interfaz:** el kit, no Tailwind.

Cada empresa es un «inquilino»: todo se filtra por la empresa activa (`/empresa`).

| Pedido | Cómo queda en Ecognia |
|---|---|
| Tabla `security_audit_logs` | Migración `seguridad.amenazas`. Campos: `id` uuid, `empresa_id`, `usuario_id` (puede ir vacío), `ip`, `user_agent`, `ruta`, `metodo`, `tipo` (FUERZA_BRUTA, SQLI, XSS, IDOR, EXPORTACION_MASIVA, TOKEN_INVALIDO, FUERA_DE_HORARIO), `severidad` (BAJA, MEDIA, ALTA, CRITICA), `muestra` jsonb **depurada** (sin contraseñas, tokens ni datos de pacientes: solo claves, largos y el patrón que disparó), `bloqueada`, `estado` (SIN_RESOLVER, FALSO_POSITIVO, MITIGADA), `creado_en` timestamptz, `resuelta_por`. Índices por empresa, estado y fecha |
| Tabla `blocked_ips` + Redis | `seguridad.ips_bloqueadas` (ip o rango, motivo, hasta cuándo, quién). **Decisión S4:** Redis para el bloqueo y los contadores (propuesto, un contenedor pequeño), o empezar sin Redis con una caché en memoria de 30 s más la tabla. Lo segundo funciona con un solo servidor; con varios hace falta Redis |
| Fuerza bruta | Más de 5 fallos desde la misma IP o al mismo usuario en 2 minutos: alerta y bloqueo temporal (amplía lo que ya hace el login) |
| SQLi y XSS | Inspección de `body`, `query` y `params` con patrones probados (no listas caseras) y una lista de campos clínicos de texto libre que se excluyen, para no dar falsos positivos con notas médicas. Las consultas ya van parametrizadas (`sel`/`uno`/`ej`): esto solo detecta y registra el intento |
| IDOR y aislamiento por empresa | Un guardia en el acceso a pacientes, expedientes, PACS y documentos: si el recurso es de otra empresa o el usuario no tiene el permiso, devuelve 404 y registra IDOR |
| Fuga de datos | Exportaciones y descargas masivas (umbral por hora) y accesos fuera del horario del usuario (Nómina u horario configurado), sobre la bitácora que ya existe |
| Bloqueo activo | En `middleware.ts`: si la IP está bloqueada, responde 403 antes de tocar la API |
| Socket.io por sala | **SSE** (`/api/seguridad/vivo`, EventSource): funciona con Next.js sin servidor aparte. El JWT y `puede_ver_seguridad` se validan al conectar; cada empresa tiene su canal. Si un día hace falta ida y vuelta, se pasa a Socket.io |
| Dashboard React + Tailwind | Pestaña **«En vivo»** del Centro de seguridad, con piezas del kit: KPI (bloqueadas hoy, críticas sin resolver, IPs bloqueadas, nivel de riesgo), flujo en vivo en `.ck-lista` con chips de severidad, filtros y una entrada suave, y un panel lateral con el detalle y las acciones: bloquear IP (temporal o permanente), cerrar las sesiones del usuario y marcar falso positivo. Cada acción pide confirmación y queda en la bitácora |

| Ronda | Qué se entrega |
|---|---|
| **seg-6** | Migración (`amenazas`, `ips_bloqueadas`), servicio de auditoría con depuración de datos sensibles y pruebas de que nunca guarda contraseñas ni datos de pacientes |
| **seg-7** | Detectores (fuerza bruta, SQLi/XSS, IDOR por empresa, exportación masiva, fuera de horario, token inválido) y bloqueo en `middleware.ts`. Guardan sin frenar la petición (asíncronos) |
| **seg-8** | API de gestión (listar con filtros, bloquear y desbloquear IP, cambiar estado, cerrar sesiones) con `puede_ver_seguridad` y `puede_configurar_sistema`, más el canal SSE |
| **seg-9** | Pestaña «En vivo» con KPI, flujo y panel de respuesta. Revisión con `auditor-seguridad`, `auditor-roles` y `auditor-privacidad-ui` |

- **S4.** ¿Redis desde el principio (propuesto si habrá más de un servidor) o caché en memoria más la tabla mientras haya
  uno solo?
- **S5.** ¿Bloqueo automático de IP por fuerza bruta (propuesto: 15 minutos y luego escalado), o solo alertar y que un
  administrador bloquee?
