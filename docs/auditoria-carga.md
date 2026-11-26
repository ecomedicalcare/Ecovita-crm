# Auditoría de fallos de carga (26-nov-2026)

> Pedido de Carlos: revisar solo estos 6 fallos. **Arreglos aplicados el 26-nov-2026** con su visto bueno («si empieza con
> la auditoría de los 6 fallos y rendimiento»); el resultado de cada uno está en «Qué se hizo». Medido sobre la web compilada (`vite build`) y el código de `apps/web` y `apps/api`.

| # | Fallo | Estado | Evidencia | Arreglo propuesto |
|---|---|---|---|---|
| 1 | **Carga infinita** | ✓ arreglado | `lib/api.ts` (líneas 24, 40 y 55): `fetch` **sin tiempo máximo**. Si el servidor o la red se quedan colgados, la consulta nunca termina y el esqueleto queda girando. | Tiempo máximo por defecto de 30 s con `AbortSignal.timeout` (120 s en exportaciones, PDF y subidas), con el mensaje «El servidor tardó demasiado. Reintentar». Tres líneas en `lib/api.ts`. |
| 2 | **Carga parcial** | ✓ arreglado | 14 pantallas leen los datos pero **no el error**: si su consulta falla, ese bloque queda como esqueleto para siempre y el resto de la página sí carga. Son `agenda/AvisoInsumos`, `agenda/ResumenVista`, `configuracion/hub/Proveedores`, `configuracion/PaginaArea`, `certificados/useAcc`, `pacs/estudio/Lado`, `reporte-salud/Listado`, `ventas/doc/VistaVivo`, `contabilidad/PaginaContabilidad` (pulso), `medicolegal/Analisis`, `tesoreria/CxP`, `tesoreria/PaginaTesoreria` (pulso), `docmed/Expediente` y `evaluaciones/PaginaEvaluaciones`. | Una pieza del kit, `<EstadoCarga>`, con tres estados (cargando / error con «Reintentar» / vacío), y ponerla en esas 14. Los bloques secundarios (pulso, avisos) se esconden con una línea «No se pudo cargar · Reintentar» en vez de quedarse girando. |
| 3 | **Tiempo agotado** | ⚠ prueba de carga pendiente | Base de datos: tope de 120 s por consulta (`PG_QUERY_TIMEOUT_MS`) y aviso de solicitudes de más de 800 ms (`lib/alerta.ts`) ✓. Servicios externos (DGII, correo, WhatsApp, IA) con su tiempo máximo ✓. Falta medir bajo carga: nunca se probó con varios usuarios a la vez. | Prueba de carga (autocannon/k6) sobre lo más usado (Agenda, Pacientes, Ventas, login) antes del corte. Si algo pasa de 2 s, índice o caché. Lo largo (exportar, e-CF) ya va en cola o con progreso. |
| 4 | **Bloqueo de renderizado** | ✓ arreglado | Entrada de la web: **271 KB de JS** y **122 KB de CSS** comprimidos (686 KB de CSS sin comprimir). De ese CSS, **484 KB son hojas de módulos** (`kit/estilos/ecovita/`: agenda, médicos, perfil…) que se cargan en todas las pantallas, aunque no se usen. PDF (pdfmake y fuentes, 2.8 MB) ya va aparte, solo al imprimir ✓. Cada módulo ya va en su propio archivo con precarga ✓. | Pasar las hojas de cada módulo a su módulo, como ya hacen Ventas, Contabilidad y Certificación. Así el CSS inicial baja a la mitad o menos y la primera pantalla se dibuja antes. Presupuesto de peso en Lighthouse CI para que no vuelva a crecer. |
| 5 | **Fallo de hidratación** | ✓ arreglado | La web es SPA (Vite + React), sin servidor que pinte primero: no hay desajuste de hidratación clásico ✓. Tras publicar, una pestaña vieja que pide piezas nuevas se recarga sola una vez ✓ (`main.tsx`). Si una pantalla se rompe, `marco/Fallo.tsx` la atrapa y ofrece «Reintentar» ✓, **pero el aviso dice «Ya quedó registrado» y solo va a la consola**: nadie se entera. Tampoco se atrapan los errores fuera de React (`window.onerror`, promesas sin `catch`). | Enviar esos errores a la API (`/api/diagnostico/error`, con límite) para que lleguen a `ALERTA_ERRORES_A` y a Diagnóstico, y escuchar `error` y `unhandledrejection` globales. |
| 6 | **FOUC** (contenido sin estilo) | ✓ | El CSS principal va como `<link>` en el `<head>`, así que la pantalla no se pinta sin él. El tema y las preferencias se aplican antes de pintar (`prepintado.ts`, `iniciarTema`). El login no se muestra hasta tener sus hojas (tope de 2,5 s, `useHojaAcceso.ts`). | Nada urgente. Solo vigilarlo con la prueba de «CSS bloqueado» de la auditoría final. |

## Orden sugerido (si Carlos aprueba)
1. **#1 + #2:** tiempo máximo y `<EstadoCarga>` en las 14 pantallas. Es lo que más se nota: elimina las cargas infinitas y parciales.
2. **#5:** errores de pantalla y globales a la API.
3. **#4:** CSS de cada módulo a su módulo, más el presupuesto de peso.
4. **#3:** prueba de carga antes del corte (anotada en `docs/pendientes-produccion.md`).

## Qué se hizo (26-nov-2026)
1. **Carga infinita:** `lib/api.ts` corta cada petición a los 30 s (lecturas) o 120 s (lo que guarda, exporta, descarga o
   genera PDF), respeta el `signal` propio y responde «El servidor tardó demasiado en responder» o «No hay conexión con el
   servidor» en vez de quedarse girando. El refresh de la sesión también tiene tope.
2. **Carga parcial:** pieza del kit `EstadoCarga` (cargando / error con «Reintentar» / vacío) y `FalloLinea` («No se pudo
   cargar · Reintentar», para lo secundario). Puestas en las 14 pantallas; el pulso financiero (`PulsoDinero`) acepta
   `error` y `onReintentar` (Contabilidad, Tesorería, Ventas). `AvisoInsumos` y `PaginaArea` ya no se quedaban girando
   (si fallan, no muestran el aviso o el candado), así que no cambian. Probado con un 500 simulado en Tesorería.
3. **Tiempo agotado:** prueba de carga anotada en `docs/pendientes-produccion.md` (sección Carga).
4. **Bloqueo de renderizado:** las hojas de Agenda, Historia clínica, Pacientes (formulario, ficha, lector, carnet),
   Empresas, Médicos, Tareas y Migración salieron del CSS inicial a `kit/estilos/modulos/*.css`; las importa cada pieza
   que usa sus clases (así también llegan cuando otro módulo abre, p. ej., la consulta de Historia desde la Agenda). CSS
   inicial: **686 → 424 KB** (122 → **76 KB** comprimido). Se quedan globales las que tocan a todos (`medicos-2` cambia el
   `fieldset` de los modales, `pacientes*`, `usuarios*`, `perfil*`, marca, paletas). Presupuesto de peso:
   `npm run presupuesto-peso` (JS ≤ 300 KB y CSS ≤ 90 KB comprimidos), dentro de `verificar` y del CI. Capturas antes y
   después iguales en Agenda, Historia, Pacientes (lista, nuevo, ficha), Tareas, Médicos, Empresas, Perfil y Usuarios.
5. **Errores de pantalla y globales:** `RedPantalla` (marco/Fallo.tsx) y los oyentes `error` y `unhandledrejection`
   (`lib/reportarError.ts`) mandan el error a `POST /api/marco/error`: queda en el log `[web]` y llega a `ALERTA_ERRORES_A`
   (máx. 10 por usuario cada 10 min, 5 por pestaña, sin repetir, sin datos de pacientes). El aviso ahora dice «Se avisó a
   soporte».
6. **FOUC:** sin cambios; las hojas de módulo se precargan con su pieza antes de pintarla (Vite), así que mover el CSS no
   trae pantallas sin estilo.
