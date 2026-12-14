# Sistema de auditores «CRM moderno y limpio» (pedido de Carlos, 30-nov-2026)

> Prompt maestro de Carlos. Crear agentes que auditen el CRM contra los CRM modernos (Linear, Attio, HubSpot, Notion y
> **Twenty**, de código abierto: github.com/twentyhq/twenty), más un orquestador y comandos.
>
> **Estado (30-nov):**
> - **Fase 0 hecha:** `docs/auditoria/DESCUBRIMIENTO.md`, los estándares y las capturas (`docs/auditoria/README.md`).
> - **Agentes y comandos creados:** todas las fases.
> - **Falta:** el piloto `/auditar contactos` en un chat nuevo y el informe parcial a Carlos.
>
> Mandan `CLAUDE.md` y el kit: no se crea un segundo sistema. Donde ya hay un agente para lo mismo, se **amplía** en lugar de
> duplicarlo.

## 1. Reglas comunes (las del prompt, adaptadas)
- Los agentes **solo reportan**. Las correcciones van solo con `/corregir <ID>` y, en lo ya migrado, después de que Carlos
  lo apruebe (regla Impecable).
- Cada hallazgo lleva evidencia (`archivo:línea`, ruta y captura) y el **formato único**: ID `<ÁREA>-<NNN>`, severidad
  Crítico / Importante / Mejora, módulo, ubicación, qué pasa, por qué importa, estándar incumplido, corrección sugerida y
  esfuerzo S / M / L.
- Usan datos ficticios y nunca imprimen datos de pacientes. Respetan las convenciones del repo: el kit, `PestanasGoo`,
  `.ck-lista` y los tokens `--ck-*`. Máximo 10 hallazgos importantes por agente en el resumen; el resto va en anexo.
- **Carpetas** (se adapta la estructura del prompt al repo):
  - estándares en `docs/auditoria/estandares/<área>.md`;
  - informes en `docs/auditoria/informes/AAAA-MM-DD.md` + `latest.json`;
  - capturas en el scratchpad (no se suben);
  - scripts en `tools/auditoria/`, que reúsan `tools/qa-responsive.cjs`.
- Módulo piloto: `/contactos`.

## 2. Agentes (lo pedido frente a lo que ya existe)
| Fase | Pedido (prefijo) | En Ecognia |
|---|---|---|
| 1 | `auditor-tokens-paleta` (TOK) | **Nuevo.** Valores sueltos frente a `var(--ck-*)`, tokens duplicados o sin uso, acento único y semánticos, contraste en claro y oscuro (base: `npm run auditar-kit`) |
| 1 | `auditor-tipografia-jerarquia` (TIP) | **Nuevo** |
| 1 | `auditor-modo-oscuro` (OSC) | **Nuevo.** Hoy lo cubren en parte `auditor-ui` y `auditor-responsive` |
| 2 | `auditor-skeletons-carga` (SKE) + `auditor-estados-feedback` (EST) | **Se amplía `auditor-estados`**, que ya cubre skeleton, vacío, error, sin conexión y toasts. Se le suman el retraso y el mínimo visible, CLS y `aria-busy`, con los prefijos SKE y EST |
| 3 | `auditor-renderizado-transiciones` (REN) | **Se amplía `auditor-rendimiento`** (más `auditor-latencia`) con code splitting, shell persistente, prefetch, caché de `useConsulta`, re-renders y Web Vitals |
| 4 | `auditor-layout-espaciado` (LAY) | **Nuevo** |
| 4 | `auditor-responsive` (RES) | **Ya existe** (240–1920 px); se le suma el formato de hallazgo |
| 4 | `auditor-componentes` (CMP) | **Nuevo:** inventario y matriz de variantes × estados. Complementa a `auditor-ui` |
| 4 | `auditor-tablas-listados` (TAB) | **Nuevo**, contra `.ck-lista` / `.ck-filas` |
| 5 | `auditor-texto-uxwriting` (TXT) | **Se amplía `auditor-textos`** (glosario, verbos, es-DO) |
| 5 | `auditor-graficas` (GRA) | **Nuevo**, con la regla 2D·3D y la burbuja de `kit/graficas/` |
| 5 | `auditor-formularios-validacion` (FRM) | **Nuevo** |
| 5 | `auditor-patrones-crm` (CRM) | **Nuevo**, con referencia a Twenty: ficha, vistas guardadas, Ctrl+K, acciones en lote, panel lateral y línea de tiempo |
| 5 | `auditor-navegacion-ia` (NAV) | **Nuevo** (menú, URLs profundas, atrás, atajos, permisos que ocultan) |
| 6 | `auditor-accesibilidad` (A11) | **Ya existe**; se le suma `@axe-core/playwright` |
| 6 | `auditor-privacidad-ui` (PRI) | **Nuevo.** Datos de pacientes en URL, `localStorage`, consola, títulos y la IA. Complementa a `auditor-seguridad` (API) |
| 6 | `auditor-microinteracciones-motion` (MOT) | **Nuevo** (duraciones, easing, `prefers-reduced-motion`) |
| 7 | `auditor-orquestador` (ORQ) | **Nuevo.** Corre las capturas una vez y los auditores por fase en paralelo. Quita duplicados, puntúa de 0 a 100 (Crítico −10, Importante −3, Mejora −1) por área y por módulo, compara con `latest.json` y propone tandas S, M y L. Nunca corrige |

**Agentes extra que propongo (salud y Twenty):**
- `auditor-seguridad-paciente` (SPA): el paciente correcto en cada pantalla e impreso (nombre, cédula, edad y foto visibles
  antes de firmar, cobrar o informar), alergias y alertas clínicas a la vista, confirmación antes de mezclar expedientes,
  unidades y formatos clínicos.
- `auditor-consistencia-twenty` (TWN): compara los patrones de interacción de Twenty con los de Ecognia (vistas, filtros,
  Ctrl+K, campos en línea) y propone solo lo que encaje con el kit.

**Fase 7 · CRM moderno y homogéneo (pedido de Carlos, 3-dic-2026).** Que todo el CRM, incluidos el menú lateral, el
encabezado y el pie, se vea homogéneo y limpio como los CRM de referencia, con los colores bien adaptados en cada campo, y
saber qué módulos no cumplen el estándar:
| Agente (prefijo) | Qué mide | Estándar |
|---|---|---|
| `auditor-marco` (MAR) | Menú lateral, encabezado, pie, menú del celular y cambio de módulo: iguales en cada módulo, sin sobrecarga y sin saltos | `marco.md` |
| `auditor-homogeneidad` (HOM) | Cada pieza común igual en todos los módulos; matriz módulo × pieza; menos del 80 % = fuera del estándar | `homogeneidad.md` |
| `auditor-carga-visual` (VIS) | Sobrecarga (colores, bordes, sombras, insignias, cajas dentro de cajas) y color de cada campo y estado | `carga-visual.md` |
| `auditor-precarga` (PRE) | Precarga por intención, caché, datos previos, optimista con Deshacer, sin conexión | `precarga.md` |
| `auditor-referentes` (REF) | Comparación con Atomic CRM, Medplum, Cal.com, Plane, Tremor y shadcn (Twenty sigue en TWN) | `referentes.md` |
| `auditor-estandar-modulo` (STD) | Nota de 0 a 100 por módulo con los 14 criterios del CRM moderno; menos de 70 = fuera del estándar | `estandar-modulo.md` |

Se corren con `/auditar` (Fase 7 y, al final, STD) o uno a uno con `/auditar-area`. No se corren en cada ronda: van en la
auditoría final, módulo por módulo (`docs/plan-auditoria-final.md` §E), porque la migración sigue en curso.

**Fase 8 · Funcionalidad (pedido de Carlos, 14-dic-2026).** Que cada botón y cada función de JS funcionen, y que lo
arreglado no se vuelva a romper:
| Agente (prefijo) | Qué hace | Estándar |
|---|---|---|
| `probador-botones` (BTN) | Clic en cada control de cada pantalla con Playwright: botones muertos, consola, 4xx/5xx, modales, doble envío, descargas, persistencia | `botones.md` |
| `auditor-contratos` (CON) | Cruza `api.ts` de la web, la ruta de la API y el esquema de shared: rutas, campos, tipos, permisos, invalidación | `contratos.md` |
| `reparador-funciones` | Repara un hallazgo a la vez: lo reproduce, prueba que falla, arreglo de la causa raíz, `npm run verificar` (edita; rama `correccion/…`) | — |
| `escritor-pruebas-modulo` | Escribe las pruebas que faltan por módulo (shared, API y punta a punta) para que no se vuelva a romper (edita) | — |

Ciclo: BTN y CON encuentran → `/corregir <ID>` con `reparador-funciones` → `escritor-pruebas-modulo` cierra el módulo
con su prueba. Al cerrar cada módulo se corren `probador-botones` y `escritor-pruebas-modulo` sobre él.

**Comandos** (`.claude/commands/`):
- `/auditar`: el orquestador completo.
- `/auditar-area <agente> [ruta]`.
- `/corregir <ID>`: una corrección aprobada, en una rama nueva, con su commit, y vuelve a correr su auditor.

## 3. Fases y criterio de «hecho»
1. **Fase 0** (chat nuevo):
   - `docs/auditoria/DESCUBRIMIENTO.md` con React, Vite, el router, rutas, estado, la caché `useConsulta`, Chart.js, tokens
     `--ck-*`, breakpoints reales, modo oscuro (`data-theme`), textos y scripts;
   - estándares por área;
   - capturas por ruta × ancho (360, 768, 1024, 1366, 1920) × tema × estado (cargando, vacío, error).

   **Antes de instalar** `@axe-core/playwright`, `lighthouse` y el analizador de bundle se le pregunta a Carlos. Playwright
   ya está.
2. Cada fase: crear o ampliar sus agentes, probarlos en `/contactos` y mostrarle a Carlos un informe parcial.
3. Después de la Fase 6: el orquestador y los comandos, y `/auditar` en todo el CRM.
4. **Hecho** cuando todos los agentes funcionan, el informe sale con puntaje y comparación, y las capturas corren con un
   solo comando documentado en `docs/auditoria/README.md`.

Al cerrar cada fase, un resumen de 5 líneas: qué se creó, qué se descubrió y qué hace falta de Carlos.
