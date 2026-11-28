# Plan: auditoría de todo el CRM con agentes de IA (por etapas)

> Pedido de Carlos (26-nov-2026): agentes que auditen todo Ecognia, de lo más simple a lo más complejo, paso a paso, **mientras
> sigue la migración**. Los agentes están en `.claude/agents/` (auditor-*). Solo leen y miden: los arreglos los aplica la sesión
> principal y, en lo ya migrado, **primero se le muestran a Carlos** (regla de CLAUDE.md). Siempre con datos ficticios.

## Cómo se trabaja
- Cada etapa se corre **por módulo** (Agenda, Pacientes, Historia, Médicos, Documentos médicos, PACS, Inventario, Ítems, Tareas,
  Empresas, Configuraciones, Finanzas…) con el agente indicado, varios a la vez si no se pisan.
- Resultado de cada etapa: `docs/auditoria/etapa-N-<tema>.md` con la tabla de hallazgos (severidad, evidencia, arreglo) y su
  estado (pendiente / mostrado a Carlos / aprobado / arreglado).
- Los arreglos van en rondas cortas con su PR (`npm run verificar` en verde), sin frenar la migración: una ronda de migración,
  una de arreglos de auditoría, según lo que Carlos priorice.
- Lo que encuentre una etapa y toque a otra (p. ej. un permiso mal puesto visto en UI) se anota en la etapa que corresponde.

## Etapas
| Etapa | Qué se audita | Agente(s) | Herramientas |
|---|---|---|---|
| 0 | Inventario: módulos migrados, rutas, permisos, tablas, piezas del kit; mapa de qué auditar | Explore + auditor-paridad | `docs/modulos/README.md`, `MAPA-CRM.md` |
| 1 | Lo simple: límite de líneas, tipos, textos y ortografía, enlaces rotos, consola sin errores, código muerto | auditor-codigo | `limite-lineas`, `tsc`, Playwright |
| 2 | Paridad con el PHP: funciones, botones, impresos, exportaciones y correos que falten o abran el CRM | auditor-paridad | carcopilator, fichas de módulo |
| 3 | Interfaz y accesibilidad: kit, responsive 240–1440, claro/oscuro, nada cortado, teclado, contraste | auditor-ui + auditor-accesibilidad | `auditar-kit`, `qa-responsive.cjs`, Impeccable |
| 4 | Seguridad: permisos por ruta y acción, IDOR, inyección, XSS, CSP, archivos clínicos, bitácora, secretos | auditor-seguridad | `revisar-rutas`, `probar-inyeccion`, skills strix |
| 5 | Datos: PostgreSQL según su plan, `deleted_at`, índices, montos, integridad de la copia | auditor-datos | `psql`, `EXPLAIN` |
| 6 | Rendimiento y carga: los 6 fallos, peso, consultas lentas, prueba con 20–50 usuarios | auditor-rendimiento | `presupuesto-peso`, autocannon/k6 |
| 7 | Finanzas y DGII: ITBIS, NCF, e-CF, asientos cuadrados, caja, reportes fiscales | auditor-finanzas | simulador DGII, XSD |
| 8 | Flujos de punta a punta: lo que hace cada rol en un día de clínica | auditor-pruebas | Playwright |
| 3b | **Responsive en todas sus variantes:** 240–1920 px, menú abierto y colapsado, horizontal, claro y oscuro, Personalizar, zoom 200 %. Texto superpuesto o cortado, contenedores que se despegan al hacer scroll, tablas y botones | auditor-responsive | `qa-responsive.cjs`, `qa-saltos.cjs`, Playwright |
| 3c | **Impresos y vistas previas** de cada módulo: ticket 58/80, factura, certificado, PACS, órdenes, recetas, evaluación, médico-legal, correos. Que se dibujen a la primera, el papel, los saltos de página y que sean iguales al PHP | auditor-impresos | `page.pdf`, comparación de imágenes, carcopilator |
| 3d | **Estados:** skeleton igual al contenido, carga infinita, error, vacío, sin conexión, FOUC, avisos, foco | auditor-estados | Playwright con la red lenta o cortada |
| 3e | **Textos:** ortografía, glosario único, botones con verbo, errores claros, formato es-DO | auditor-textos | grep de literales, `ux-copy` |
| 4b | **Roles:** lo que ve y puede cada rol (menú, botones, URL directa, API con su token) | auditor-roles | usuarios ficticios por rol, Playwright |
| — | **Humo** (después de cada fusión): consola, red 4xx/5xx, enlaces rotos y enlaces al CRM PHP en todas las rutas | auditor-humo | Playwright |
| F | **Flujo lógico entre módulos** (rondas flu-N): una venta = una factura, un cobro = una entrada de dinero, asientos y anulaciones | auditor-flujos | `tools/cuadre.sql` |
| 9 | Final: los 15 puntos de `docs/plan-auditoria-final.md` + Strix sobre una copia de prueba | todos + Strix | informe para Carlos |

## Orden sugerido
1. Etapas 0 y 1 de todo el CRM (rápidas, sacan lo evidente).
2. Etapas 2–4 módulo por módulo, empezando por los de más uso: Agenda, Pacientes, Historia clínica, Ventas/Caja.
3. Etapas 5–8 por áreas.
4. Etapa 9 al terminar la migración (antes de Eco IA), como ya dice CLAUDE.md.

## Mapa de agentes, habilidades y huecos (26-nov-2026)
> Pedido de Carlos: esquema de qué hace cada agente, qué habilidades hay para una auditoría completa y qué falta. Se
> agregaron 6 agentes: responsive, impresos, estados, roles, humo y textos. Esquema visual: el artifact «Auditoría con agentes»
> de la sesión del 26-nov.

### Los 16 agentes (`.claude/agents/`; todos solo leen y miden)
| Agente | Qué audita | Cuándo | Skills y herramientas |
|---|---|---|---|
| auditor-codigo | Bugs, tipos, código muerto o duplicado, 300 líneas, manejo de errores | Etapa 1 y al cerrar cada módulo | `ecovita` (`coding-standards`, `typescript-patterns`, `react-patterns`, `error-handling`) · `limite-lineas`, `tsc` |
| auditor-paridad | Lo que falta frente al PHP: funciones, botones, impresos, exportaciones, correos, botones que abren el CRM | Etapa 2, por módulo | carcopilator + `MAPA-CRM.md`, fichas `docs/modulos/` · `ecovita` (`inherit-legacy-style`, `module-regression`) |
| auditor-ui | Kit, piezas iguales en todo el CRM, colores del acento, Personalizar, cajas dentro de cajas | Etapa 3 | `auditar-kit`, Impeccable (`ecovita-diseno`), `ecovita-uiux` |
| auditor-responsive | Matriz de anchos × menú × tema × Personalizar × zoom: texto superpuesto o cortado, scroll, tablas, botones | Etapa 3b y revisión final | `qa-responsive.cjs`, `qa-saltos.cjs`, Impeccable `audit` |
| auditor-impresos | Todos los documentos y vistas previas: dibujo a la primera, papel, saltos de página, logo, firma y QR, igual al PHP | Etapa 3c, por módulo | `page.pdf`, comparación de imágenes, `healthcare-emr-patterns`, `plan-impresoras.md` |
| auditor-editor-pdf | Quill → PDF: espacios, líneas en blanco, interlineado, listas, sangrías, cuadros; editor = vista previa = PDF (puede editar lo aprobado) | `docs/plan-editores-impresos.md` opt-1/opt-2 | texto de prueba, `pixelmatch`, `htmlPdf.ts` |
| auditor-collage | Collages de PACS: celdas iguales, proporción, calidad real (ppp), márgenes; pantalla = lámina = PDF (puede editar lo aprobado) | opt-3 | imágenes de prueba, pica |
| auditor-firmas | Pads de firma: nitidez, táctil, validación, guardado, impreso, evidencia, privacidad (puede editar lo aprobado) | opt-4 | `signature_pad`, Ley 126-02 |
| auditor-escaneo | Cédula y pasaporte, comprobantes, código de barras, subida de PACS: perspectiva, luz, OCR, peso, privacidad (puede editar lo aprobado) | opt-5 | fotos ficticias, Scanic o jscanify |
| asesor-legal | Marco legal dominicano con fuentes, mapa de datos del CRM y borradores de las políticas (escribe solo en `docs/legal/`; no es asesoría legal) | `docs/plan-soporte-legal.md` sl-0, sl-2 | WebSearch, leyes oficiales, `privacidad.php` |
| auditor-estados | Skeleton, carga infinita, error, vacío, sin conexión, FOUC, avisos, foco | Etapa 3d | Playwright con la red simulada · `browser-qa`, `ask-sonner`, `auditoria-carga.md` |
| auditor-accesibilidad | WCAG 2.2 AA: teclado, foco, lectores, contraste, objetivos táctiles, movimiento reducido | Etapa 3 | `ecovita` (`accessibility`, `frontend-a11y`) |
| auditor-textos | Ortografía, glosario, verbos, errores, formato es-DO, inglés a la vista | Etapa 3e | `ux-copy` (`ecovita-frontend`) |
| auditor-seguridad | Permisos por ruta y acción, IDOR, inyección, XSS, CSP, datos clínicos, secretos | Etapa 4 | `ecovita-seguridad` (strix, ciber-*, gstack-cso), `revisar-rutas`, `probar-inyeccion`, `escanear-secretos` |
| auditor-roles | Lo que ve y puede cada rol frente a sus `puede_*` | Etapa 4b | usuarios ficticios por rol · `click-path-audit`, ciber-*-authorization |
| auditor-datos | PostgreSQL: esquemas, `deleted_at`, índices, FK, `timestamptz`, copia desde MySQL | Etapa 5 | `psql`, `EXPLAIN` · `database-migrations` |
| auditor-rendimiento | Los 6 fallos de carga, peso, consultas lentas, prueba con usuarios; D1–D4 de la auditoría final (espera al servidor, JSON sin comprimir, HTML por visita, escritura fila por fila) | Etapa 6 y auditoría final | `presupuesto-peso`, autocannon/k6 · `react-performance` |
| auditor-latencia | D5: latencia de cada acción desglosada por evento de red y por paso del servidor; el cuello de botella (≥ 50 %) | Etapa 6 y auditoría final | Playwright `request.timing()`, `Server-Timing`, autocannon/k6 |
| auditor-finanzas | ITBIS, NCF/e-NCF, e-CF (XSD, firma, envío), asientos, caja, reportes fiscales | Etapa 7 | `simulador-dgii.mjs`, `tools/ecf-xsd` |
| auditor-flujos | Que los datos cuadren entre módulos (rondas flu-N) | Ronda F | `tools/cuadre.sql` (C01–C42) |
| auditor-pruebas | Recorridos de punta a punta por rol y pruebas automáticas que faltan | Etapa 8 | Playwright · `e2e-testing`, `tdd-workflow` |
| auditor-humo | Consola, red y enlaces en todas las rutas | Después de cada fusión | Playwright · `production-audit` |

### Habilidades disponibles
- **Del proyecto** (`ecovita-skills`, 96 skills; van en las dos cuentas):
  - `ecovita` (ECC, 55): código, pruebas, healthcare, seguridad;
  - `ecovita-diseno` (Impeccable): `critique`, `audit`, `polish`;
  - `ecovita-frontend` (16): movimiento, ux-copy, taste;
  - `ecovita-uiux` (UI UX Pro Max);
  - `ecovita-seguridad` (23): strix, ciber-*, gstack.

  Además, `.claude/skills/design-taste-frontend`, solo para movimiento y microinteracciones.
- **Del repo** (`tools/`): `qa-responsive.cjs`, `qa-saltos.cjs`, `auditar-kit.mjs`, `revisar-rutas.mjs`,
  `probar-inyeccion.mjs`, `escanear-secretos.sh`, `limite-lineas.mjs`, `presupuesto-peso.mjs`, `simulador-dgii.mjs`,
  `ecf-xsd/` y `cuadre.sql`.
- **De la cuenta** (opcionales: pueden no estar en la otra cuenta):
  - plugins `ui-design-review`, `ui-ux-behaves` (`copy-check`, `review`, `walkthrough`), `vectorlab-ux-skills` y
    `dashboard-design`;
  - `claude-security` y `code-review`;
  - el MCP de Playwright.

### Lo que todavía falta (para que la auditoría sea completa)
1. **Datos ficticios que ejerciten todo:** una semilla (`tools/semilla-prueba.sql`) con e-CF en la cola, períodos cerrados,
   turnos reabiertos, consumos de inventario, citas de todos los estados, pacientes con historia y documentos médicos.
   Sin ella, varias consultas del cuadre dan 0 solo porque no hay casos (lo dijo la ronda flu-2).
2. **Herramientas que usan los agentes nuevos** (las escribe la sesión principal):
   - `tools/qa-matriz.cjs`: la matriz de auditor-responsive, con el menú abierto y colapsado, superposición y elementos que
     se despegan;
   - `tools/qa-impresos.cjs`: abre cada vista previa con cada opción y mide que se dibuje;
   - `tools/qa-humo.cjs`: el recorrido de humo.
3. **Línea base visual:** capturas aprobadas por Carlos por pantalla y por documento, para comparar y detectar cambios sin
   querer (regresión visual).
4. **Accesibilidad automática:** axe-core dentro de los recorridos de Playwright (hoy es revisión manual del agente).
5. **CI:** correr `qa-humo` y una matriz corta de responsive en cada PR, sobre el paquete empaquetado con datos de la semilla.
6. **Correos y mensajes:** plantillas de correo, WhatsApp y SMS revisadas en clientes reales (hoy solo una parte, en
   auditor-impresos).
7. **Orden de corrida sugerido:**
   - **por módulo:** humo → responsive → impresos → estados → textos → roles;
   - **por áreas:** paridad, seguridad y datos;
   - **al final:** la etapa 9.
