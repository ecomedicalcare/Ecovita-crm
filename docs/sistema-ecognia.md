# Sistema Ecognia · las reglas en un solo lugar (Carlos, 11-dic-2026)

Índice único de **todo** lo que hace que Ecognia sea Ecognia: diseño, componentes, API, arquitectura, datos y calidad.
No reemplaza a los documentos de origen (siguen mandando); los junta con un código por regla para que el agente
`perfeccionador-ecognia` y cualquier persona revisen un módulo completo con una sola lista. Si dos reglas chocan, se
decide con los **principios en orden** (§0) y se le pregunta a Carlos (§99).

## 0. Principios, en orden de prioridad
Adaptados de los cuatro del sistema de diseño de Salesforce (claridad, eficiencia, consistencia, belleza), con la
seguridad del paciente delante por ser un CRM médico.
| # | Principio | Qué significa en Ecognia |
|---|---|---|
| P0 | **Seguridad del paciente y de los datos** | El paciente correcto a la vista antes de firmar, cobrar o imprimir; nada clínico público; permisos por acción. |
| P1 | **Claridad** | Una lectura sin dudas: una acción principal, jerarquía clara, textos con verbo, errores con salida. |
| P2 | **Eficiencia** | Menos pasos y menos espera: precarga, teclado y Ctrl+K, edición en línea, acciones en lote, respuesta < 100 ms. |
| P3 | **Consistencia** | La misma solución para el mismo problema: la misma pieza del kit en todos los módulos; solo cambia el acento. |
| P4 | **Belleza** | Respeto por el tiempo y la atención: espacio ordenado, movimiento sobrio, sin ruido visual. |

## 1. Identidad y color — fuente: `marca-ecognia.md` §2–4, `plan-css-propio.md` R1–R10
- **C1** Acento solo con `var(--ck-acc)` / `usePaleta()`; degradado Ecognia `#0D9488 → #4F46E5` por defecto. **Excepción aprobada (Carlos, 12-dic-2026):** el ícono de cada módulo en Apps y en el encabezado del celular lleva su color propio (`estilos/tokens-apps.css`, `ico-app app-<clave>`).
- **C2** Semánticos fijos (éxito verde, aviso ámbar, error rojo, info azul); el acento nunca dice «bien» o «mal».
- **C3** Tokens solo en `estilos/tokens.css`; cero colores sueltos, cero valores arbitrarios `[…]`.
- **C4** Contraste WCAG AA (4,5:1 texto, 3:1 bordes de control) en claro y oscuro, con cada paleta y con vidrio.
- **C5** Dos capas: Ecognia en lo de plataforma, la clínica en lo de la empresa; nunca los dos logos juntos.
- **C6** Regla 60-30-10: superficies neutras (60), contenedores (30), acento solo en lo que se elige o se hace (10).

## 2. Letra y jerarquía — fuente: `marca-ecognia.md` §5, `tokens-linea.css`
- **L1** Una sola familia: la del sistema (`--font-sans`); ninguna letra externa.
- **L2** Escala fija: `display` (h1, uno por pantalla) · `pagina` (título de página, 24 px con ícono de 36; ui-6b) · `titulo` · `seccion` · `cuerpo` · `etiqueta` · `apoyo` ·
  `antetitulo` · `cifra`. Nada de tamaños sueltos.
- **L3** Cifras, horas, montos y códigos con `tabular-nums`, alineados a la derecha en tablas.
- **L4** Máximo 3 pesos por pantalla; largo de línea de lectura 45–80 caracteres.

## 3. Íconos — fuente: `marca-ecognia.md` §6
- **I1** Solo `Icono` del kit (lucide), trazo único, tamaños 16 / 20 / 24.
- **I2** Sin emojis ni SVG sueltos en la interfaz; los íconos de título llevan el degradado de la paleta.
- **I3** Botón solo de ícono = `aria-label` + ayuda emergente; área táctil ≥ 44 px en celular.

## 4. Espacio, alineación y forma — fuente: `reglas-espaciado.md`, `tokens-linea.css`, `flujo-migracion.md` §1c–1f
- **E1–E5 y T1–T5** de `reglas-espaciado.md` (escala 8/16/24, grupos 8/24, un margen, relleno igual, 48 px táctil,
  rejilla de 8, radio exterior = interior + relleno, una acción principal).
- **F1** Radios del kit en la escala 8/16/24 (§99-1 a): `xs` 4 (marcas chicas) · `sm` y `md` 8 (insignia, botón, campo) ·
  `lg` 16 (tarjeta, tabla) · `xl` 24 (modal, hoja). El de afuera es un escalón más que el de adentro (T4).
- **F2** Elevación solo con `elev-1/2/3`; sin sombras sueltas. Contenedores con `ck-card` o `.ck-vidrio`.
- **F3** Orden de página: encabezado → pestañas → filtros → contenido, con `ck-apilado`; sin cajas dentro de cajas.
- **F4** Alineación: etiquetas y campos en la misma línea base por fila (≤ 2 px); textos a la izquierda, cifras a la
  derecha, acciones al final de la fila.

## 5. Componentes — fuente: `kit/`, `components/ui`, `components/ecognia`, `plan-ui-por-modulo.md`
- **K1** Solo piezas del kit (Radix por dentro); nada hecho a mano si la pieza existe.
- **K2** Una pieza por papel: `Boton`, `Campo`, `CampoArea`, `Seleccion`, `Fecha`, `Hora`, `Casilla`, `Opcion`,
  `GrupoOpciones`, `Interruptor`, `PestanasGoo` (3 o más secciones), `Alternar` (2–3 opciones), tabla `.ck-lista`.
- **K3** Cada pieza con sus estados: normal, pasar, foco visible, activo, deshabilitado, cargando, error.
- **K4** Toda variante nueva se agrega al kit y a `/kit`; `npm run auditar-kit` sin ✗.

## 6. Patrones de CRM — fuente: `auditoria/estandares/patrones-crm.md`, `estandar-modulo.md`, `tablas-listados.md`
- **N1** Lista → ficha: tabla con filtros en la URL, orden, paginación del kit dentro de la lista, columna «Acciones».
- **N2** Ficha del registro con edición en línea y línea de tiempo (quién, qué, cuándo).
- **N3** Ctrl+K encuentra registros y acciones; atajos de teclado en lo frecuente.
- **N4** Vistas guardadas y acciones en lote donde haya listas grandes.
- **N5** Cada pantalla y cada estado con su URL; «Atrás» del navegador funciona.
- **N6** Panel lateral para editar sin perder la lista; modal solo para confirmar o para tareas cortas.

## 7. Estados y respuesta — fuente: `estados.md`, `precarga.md`, `microinteracciones-motion.md`
- **S1** Esqueleto con la forma final (sin saltos); vacío con acción; error con salida y reintento; sin conexión.
- **S2** Respuesta visible < 100 ms; actualización optimista con «Deshacer» donde se pueda.
- **S3** Movimiento: 120 / 180 / 280 ms del kit; solo `transform` y `opacity`; respeta «reducir movimiento».
- **S4** Nada depende del mouse en táctil; foco visible siempre.

## 8. Textos y voz — fuente: `marca-ecognia.md` §8, `textos.md`
- **T-V1** Español con tildes; de tú en el CRM, de usted con el paciente.
- **T-V2** Botones con verbo («Guardar cita»), el mismo término para lo mismo en todo el CRM.
- **T-V3** Fechas, moneda y números en formato es-DO; sin inglés ni jerga técnica a la vista.

## 9. Accesibilidad y responsive — fuente: `accesibilidad.md`, `responsive.md`, `flujo-migracion.md` §1g
- **A1** WCAG 2.2 AA: teclado completo, roles y etiquetas, lectores de pantalla, objetivos ≥ 24 px (44 en táctil).
- **R1** De 240 a 1440 px sin cortes ni desbordes; claro y oscuro; zoom 200 %; densidad y contenedor de Personalizar.
- **R2** Tamaño por resolución, por escalones (Carlos, 11-dic-2026): letra base de 16 px en celular y tablet chica
  (para el dedo y sin zoom en el iPhone), 14 px de 1024 a 1536 px (portátiles), 15 px de 1537 a 2199 px (Full HD) y
  16 px desde 2200 px (2K y 4K). Se fija solo en `html` (`plantilla-pagina.css`); como todo mide en rem, crecen parejo el
  texto, la escala 8/16/24, los botones y el menú. «Tamaño: grande» de Personalizar sube un escalón. Formularios y
  documentos con ancho máximo de lectura; tablas y Agenda usan todo el ancho. Se comprueba en 1366, 1536, 1920 y 2560 px.

## 10. Gráficas e impresos — fuente: `flujo-migracion.md` §1i, `graficas.md`, `auditor-impresos`
- **G1** Solo Chart.js con las piezas de `kit/graficas/` y colores de `usePaleta`; barras y calor con 2D · 3D y burbuja.
- **G2** Impresos al papel configurado, con el paciente y la fecha en cada página; el oscuro no se imprime.

## 11. API — fuente: skill `ecognia-arquitectura` §3, `seguridad.md`
- **API1** Cada endpoint con `conAuth('puede_…')` y el permiso por acción; `npm run revisar-rutas` en verde.
- **API2** Entrada validada con el esquema Zod de `packages/shared`; la misma regla en pantalla y en la API.
- **API3** Errores con mensaje claro para la persona y código HTTP correcto; nunca datos de otro registro (IDOR).
- **API4** Exportaciones registradas en la bitácora; idempotencia en cobros y envíos (encabezado con UUID).
- **API5** Listas paginadas por cursor cuando crecen; respuestas comprimidas; sin N+1.

## 12. Arquitectura y código — fuente: skill `ecognia-arquitectura` §1–2 y §4–6, `CLAUDE.md`
- **ARQ1** TypeScript estricto; tipos compartidos en `packages/shared`; capas web → API → servicio → SQL.
- **ARQ2** Estructura de módulo de la plantilla (`plantilla.md`); máximo 300 líneas por archivo.
- **ARQ3** Datos en la web con `useConsulta` (caché, precarga, datos previos al paginar).
- **ARQ4** Sin JS en línea (CSP); sin enlaces ni archivos del CRM viejo.
- **ARQ5** Pruebas de lo que calcula o decide (vitest) y `npm run verificar` antes de cada commit.

## 13. Datos — fuente: `postgres/plan.md`, skill `postgres-ts-audit`
- **D1** Cambios solo por migración `sql/pg/NNN-*.sql`; borrado con `deleted_at`; `timestamptz`.
- **D2** Índices para cada filtro frecuente (trigram en búsquedas, parciales con `deleted_at IS NULL`).
- **D3** Transacción (`tx`) en todo lo que escribe en varias tablas; nada a medias (`plan-auditoria-flujos.md`).

## 14. Seguridad y privacidad — fuente: `seguridad.md`, `privacidad-ui.md`, `seguridad-paciente.md`
- **SEG1** Archivos clínicos y firmas nunca públicos; nada de pacientes en la URL, el almacenamiento local o la consola.
- **SEG2** Datos ficticios en desarrollo; nunca `.env`, claves ni SQL con datos en el repo.

## 15. Rendimiento — fuente: `rendimiento.md`, `latencia.md`, `presupuesto-peso`
- **V1** JS inicial ≤ 300 KB gzip y CSS ≤ 90 KB; cada módulo cargado aparte.
- **V2** Acciones frecuentes < 300 ms de ida y vuelta; consultas con `EXPLAIN` cuando pasen de 100 ms.

## 99. Choques decididos (Carlos, 11-dic-2026)
1. **Radios vs. rejilla de 8:** (a) radios 8 / 16 / 24 en todo el CRM (`tokens-linea.css`); ver F1.
2. **Botón 31,5 px (D1) vs. 48 px (E5):** se mantienen los dos: 48 px en táctil (`pointer-coarse:`) y páginas públicas;
   la altura del kit con mouse.
3. **Densidad de Personalizar:** compacta 4/8/16 · normal 8/16/24 · amplia 8/24/32. Hoy `--ck-dens` (0,78 / 1 / 1,2)
   solo mueve el CSS viejo; cada módulo toma la escala de su densidad en su pasada M0–M7.
4. **Tamaño por resolución:** R2 (§9), con «Tamaño: normal / grande» en Personalizar.

Choques nuevos: se agregan aquí como pregunta y se le llevan a Carlos agrupados.
