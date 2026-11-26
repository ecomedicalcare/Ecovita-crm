# Plan: auditoría final (al terminar la migración)

> Pedido de Carlos (26-nov-2026). Se hace **cuando esté todo migrado**: después de la revisión UI/UX clínica
> (`docs/plan-revision-uiux-clinica.md`) y antes o junto con la prueba de ataque con Strix (`docs/pendientes-produccion.md`
> §5). Cada punto termina en ✓ (bien), ✗ (con el archivo, la línea y el arreglo propuesto) o «no aplica», y **los
> arreglos se le muestran a Carlos antes de aplicarlos**.

## A · Seguridad: los 15 puntos

| # | Punto | Qué se revisa en Ecognia | Herramienta / dónde |
|---|---|---|---|
| 1 | Permisos de usuario | Cada pantalla y cada acción con su `puede_*` igual que el PHP; nadie ve ni hace lo que su rol no tiene | `npm run revisar-rutas`, prueba con un usuario de cada rol |
| 2 | Rutas de admin | Configuraciones, Usuarios, Migración, Diagnóstico y `/kit` solo superadmin o su permiso; nada de administración sin sesión | `revisar-rutas` + Strix (acceso sin token y con token de otro rol) |
| 3 | API keys ocultas | Ninguna clave en el código, el repo ni la web compilada; `.env` solo en el servidor; certificado e-CF y claves cifrados (AES-256-GCM) | `gitleaks` / escaneo de secretos, buscar en `dist/` |
| 4 | Autenticación real | Tokens cortos + refresh en cookie httpOnly, 2FA, bloqueo por intentos, sesiones revocables, contraseña temporal/vencida | Pruebas del login, expiración y robo de token |
| 5 | Base de datos | Consultas con parámetros (ya probado: 1 045 ataques de inyección), usuario de base con lo mínimo, SSL, respaldos probados | `tools/probar-inyeccion.mjs`, revisión de permisos de PostgreSQL |
| 6 | Endpoints seguros | Cada `/api/*` con `conAuth` y validación de entrada; los públicos (validar QR, recepción e-CF) con límite y sin datos de más | `revisar-rutas`, Strix API |
| 7 | Protección XSS | Sin `dangerouslySetInnerHTML` sin escapar; los PDF/impresos escapan todo; CSP sin JS en línea | búsqueda en el código + CSP en el navegador |
| 8 | Hashear contraseñas | bcrypt/argon2 con costo adecuado; nunca en texto ni en la bitácora | revisión de `lib/auth/password` |
| 9 | Rate limit | Login, recuperar, registro, envíos de correo/WhatsApp, traducción IA, e-CF y endpoints públicos | pruebas de ráfaga |
| 10 | Archivos expuestos | Fotos clínicas, PACS, firmas, sellos, XML e-CF y respaldos nunca públicos; sin listado de carpetas; sin `.git`/`.env`/mapas de código en producción | Strix + revisar `web.config` / IIS |
| 11 | Configurar CORS | Solo el dominio propio; nada de `*` con credenciales | cabeceras de respuesta |
| 12 | Security headers | CSP, HSTS, X-Frame-Options/`frame-ancestors`, X-Content-Type-Options, Referrer-Policy, Permissions-Policy | securityheaders.com / Mozilla Observatory |
| 13 | Dependencias al día | `npm audit` sin altas/críticas; Next, React y librerías de firma (xml-crypto, node-forge) al día | `npm audit`, Dependabot |
| 14 | Paquetes sin uso | Quitar dependencias que nadie importa (menos peso y menos riesgo) | `npx knip` / `depcheck` |
| 15 | Auditoría completa | Todo lo anterior + Strix (pentest con IA) + bitácora completa (quién hizo qué) + plan de respuesta a incidentes | informe final para Carlos |

## B · Fallos de carga (pantallas que no terminan de verse bien)

> **26-nov-2026:** la primera pasada ya se aplicó (tiempo máximo, `EstadoCarga`, CSS por módulo con presupuesto de peso,
> errores de la web a la API). Detalle en `docs/auditoria-carga.md`; en la auditoría final se repite con red lenta y carga.

| Fallo | Qué es | Cómo se detecta | Cómo se previene en Ecognia |
|---|---|---|---|
| **Carga parcial** (*partial load*) | La página sale pero faltan listas, bloques o gráficos porque una consulta tardó y se cortó | Playwright recorre cada módulo con la red lenta (3G) y compara que cada bloque tenga datos o su «vacío»; `lib/alerta.ts` ya anota las consultas de más de 800 ms | Cada bloque con su estado propio (cargando / vacío / error con «Reintentar»), consultas con índice y paginadas, tope de 120 s en la base |
| **Tiempo de espera agotado** (*timeout*) | El servidor tarda tanto que el navegador deja de esperar | Prueba de carga (k6/autocannon) sobre los endpoints más usados; registro de solicitudes lentas | Límite de tiempo por consulta, caché de lo que no cambia, trabajos largos (exportar, e-CF) en cola y no en la petición |
| **Bloqueo de renderizado** (*render-blocking*) | Un JS o CSS pesado o con error impide dibujar la interfaz | Lighthouse CI (presupuesto de peso por pantalla), consola sin errores en cada módulo | Cada módulo en su propio archivo (ya: carga diferida y precarga), CSS del kit en orden, sin librerías enormes en la entrada |
| **Carga infinita** (*infinite spinner*) | El ícono de «cargando» nunca termina | Playwright espera como máximo N segundos por pantalla y falla si sigue el esqueleto | Toda consulta con tiempo máximo y salida a error («No se pudo cargar · Reintentar»), nunca un `cargando` sin `catch` |
| **Fallo de hidratación** (*hydration error*) | Se ven botones pero no responden porque el JS no terminó | Prueba que hace clic en el botón principal de cada pantalla apenas aparece; errores de React en la consola | La web es SPA (Vite): se revisa que ningún botón dependa de código que llega después; errores globales capturados y avisados |
| **FOUC** (contenido sin estilo) | Sale el texto suelto, sin colores ni diseño, porque falló el CSS | Captura de la primera pintura en cada módulo; prueba con el CSS bloqueado | Tema y kit cargados antes de pintar (`prepintado.ts`), fuentes con `display=swap`, CSS crítico incluido |

**Herramientas que se suman** para esta parte: Playwright con red y CPU lentas, Lighthouse CI con presupuestos, k6 o autocannon
para carga, y el registro de errores de la web hacia `ALERTA_ERRORES_A`.

## C · Entregable
Un informe por punto (A1–A15 y B1–B6) con evidencia (captura, comando o línea de código), lo que se corrigió y lo que
queda pendiente para el servidor (`docs/pendientes-produccion.md`).
