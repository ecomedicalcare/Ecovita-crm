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
Permiso nuevo `puede_ver_seguridad`, que hereda de `puede_ver_compatibilidad_php` (así nadie pierde acceso). Los botones de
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

## 7. Decisiones para Carlos
- **S1.** ¿Se llama «Centro de seguridad» y va en Configuraciones › Sistema?
- **S2.** ¿Las alertas graves llegan por correo a `admin@ecomedicc.do`?
- **S3.** ¿Quién hace hoy los respaldos de la base en SmarterASP? Hace falta para mostrar su fecha y probar que se pueden
  restaurar.
