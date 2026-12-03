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

## D · Rendimiento de punta a punta (Carlos, 27-nov-2026)

> Pedido de Carlos: además de los fallos de carga (B), cinco causas de lentitud que se notan poco con 1 usuario y mucho con
> 1,000. Lo audita `auditor-rendimiento` (D1–D4) y `auditor-latencia` (D5), siempre con datos **ficticios** y midiendo
> antes de proponer. Cada arreglo se le muestra a Carlos antes de aplicarlo.

| # | Problema | Qué es | Cómo se detecta | Cómo se previene en Ecognia | Hoy (27-nov) |
|---|---|---|---|---|---|
| D1 | **Interfaz que espera al servidor** | El usuario hace clic y la pantalla no cambia hasta que vuelve la respuesta (botón congelado, lista que tarda en reflejar el cambio) | Playwright con la red lenta (latencia 400 ms): tiempo entre el clic y el primer cambio visible en cada acción frecuente (marcar llegada, cambiar estado, guardar, cobrar, alternar); búsqueda de `await` antes de actualizar el estado en `apps/web` | **Actualización optimista** donde el riesgo es bajo (estados, interruptores, marcar, ordenar, borrar a la papelera) con «Deshacer» si el servidor falla; respuesta inmediata visible (botón `ocupado`, fila marcada) en lo que toca dinero o NCF, que **sí** debe esperar al servidor | Casi todo espera al servidor y luego recarga la lista; no hay actualizaciones optimistas |
| D2 | **JSON sin comprimir** | Las respuestas viajan sin gzip/brotli y pesan de 5 a 10 veces más | Cabecera `Content-Encoding` y tamaño transferido vs. real de las 20 respuestas más pesadas en producción (no en `next dev`, que no comprime); bytes por fila de cada lista | Compresión del servidor encendida (Next `compress` y/o IIS `urlCompression`), listas con solo las columnas que se pintan, paginadas, sin campos repetidos | Next standalone comprime por defecto; la Agenda manda ~1,300 bytes por cita (2.4 MB el mes con 2,000 citas sin comprimir: ag-6) |
| D3 | **HTML generado en cada visita** | El servidor arma el HTML de la página cada vez que alguien entra, en vez de servir un archivo ya hecho | Tiempo y cabeceras de `GET /` y de una ruta profunda (`/agenda`); ver si pasa por código del servidor (SSR) o es un archivo estático; `Cache-Control` de `index.html` y de `/assets/*` | La web es una SPA (Vite): `index.html` estático (sin caché, pesa poco) y los `assets` con nombre con hash y `Cache-Control: immutable` de un año; ninguna página de la API devuelve HTML armado por visita salvo los documentos públicos (QR, validación), que se revisan aparte | La web es estática (rewrite a `/index.html`); falta comprobar las cabeceras de caché en IIS |
| D4 | **Escritura fila por fila** | Se insertan o actualizan filas en un bucle, una consulta por fila: con 1 usuario no se nota, con 1,000 multiplica la carga y alarga los candados | Búsqueda de `for (...) await ej('INSERT…')` / `UPDATE` en `apps/api`; conteo de consultas por petición (registro de consultas por solicitud) en las acciones más usadas | Inserciones en lote (`INSERT … SELECT unnest(...)` o un solo `INSERT … VALUES (…),(…)`), `UPDATE … WHERE id = ANY(:ids)`, todo en una transacción; las que deben ir una a una (con candado o reglas por fila) se dejan anotadas | Hay bucles fila por fila en: líneas de factura y de nota de crédito, `citaVenta`, asientos (`asientoEscribir`), medicamentos de recetas y consultas, horarios del médico, conciliación bancaria, PACS y envíos |
| D5 | **Cuello de botella en una sola dependencia** | Una acción tarda y casi todo el tiempo se va en un solo paso (una consulta, una llamada a la DGII, al correo, a la IA, al PACS) | Latencia de ida y vuelta de cada acción, **desglosada por evento de red y por paso del servidor** (cabecera `Server-Timing`: base, servicio externo, render); si un paso se lleva ≥ 50 % del tiempo es el cuello de botella; p50 y p95 con carga | `Server-Timing` en las rutas críticas, tiempo máximo y reintento en los servicios externos, trabajos lentos (e-CF, correos, PDF grandes) en cola fuera de la petición, caché de lo que no cambia | Sin `Server-Timing`; los `[lenta]` de `lib/alerta.ts` solo avisan de la consulta lenta, no del reparto del tiempo |

**Herramientas que se suman:** Playwright con la red lenta y el registro de tiempos por evento (`page.on('requestfinished')`,
`request.timing()`), `Server-Timing` en la API, conteo de consultas por petición, `curl -w` con `--compressed` y
autocannon/k6 con 50–1,000 conexiones simuladas.

## E · Estándar de CRM moderno, módulo por módulo (Carlos, 3-dic-2026)

> Pedido de Carlos: valorar cada módulo contra los CRM modernos (Linear, Attio, HubSpot, Notion, Twenty) y los de código
> abierto en React (Atomic CRM, Medplum, Cal.com, Plane), con sus kits (shadcn/ui, Radix, Tremor). Que todo, incluidos el
> menú lateral, el encabezado y el pie, se vea homogéneo y limpio, sin sobrecarga, con los colores bien adaptados en cada
> campo, y saber qué módulos no cumplen el estándar. **Se hace en la auditoría final**, no antes: la migración sigue en curso.

| # | Qué | Agente | Estándar |
|---|---|---|---|
| E1 | Marco (menú lateral, encabezado, pie, menú del celular) igual en todos los módulos | `auditor-marco` (MAR) | `docs/auditoria/estandares/marco.md` |
| E2 | Homogeneidad entre módulos (matriz módulo × pieza) | `auditor-homogeneidad` (HOM) | `homogeneidad.md` |
| E3 | Limpieza visual y color de cada campo y estado | `auditor-carga-visual` (VIS) | `carga-visual.md` |
| E4 | Precarga y fluidez percibida | `auditor-precarga` (PRE) | `precarga.md` |
| E5 | Comparación con los referentes de código abierto | `auditor-referentes` (REF) y `auditor-consistencia-twenty` (TWN) | `referentes.md` |
| E6 | **Nota por módulo** con los 14 criterios (precarga, carga sin saltos, respuesta inmediata, teclado, listas grandes, ficha, vistas, sin conexión, errores, celular, accesibilidad, rendimiento, homogeneidad, limpieza) | `auditor-estandar-modulo` (STD) | `estandar-modulo.md` |

**Cómo:** `/auditar <todas las rutas>`; el orquestador junta todo y pone arriba los módulos **fuera del estándar** (nota
menor a 70 u homogeneidad menor al 80 %). Cada arreglo se le muestra a Carlos antes de aplicarlo.

## C · Entregable
Un informe por punto (A1–A15, B1–B6, D1–D5 y E1–E6) con evidencia (captura, comando o línea de código), lo que se corrigió y lo que
queda pendiente para el servidor (`docs/pendientes-produccion.md`).
