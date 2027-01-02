# Plan: cada módulo a Tailwind con su ajuste de diseño (Carlos, 19-dic-2026)

> «El objetivo es que cada vez que se trabaje con un módulo se migre a Tailwind para no tener CSS propios viejos.»
> «Solo la regla; ya sería un plan que se enfoque en la migración a Tailwind con ajuste de diseño, agentes de diseño,
> márgenes y todos los demás agentes que tienen que ver con estilo.»

Estado: **aprobado** (Carlos, 19-dic: «Aprobar y subir»). Cada ronda muestra su antes y después y se cierra con lo que Carlos apruebe. El «cómo» técnico sigue en
`docs/plan-css-propio.md` (R1–R14) y el orden general en `docs/plan-ui-por-modulo.md` (fase M1); este plan es el
**camino concreto** para dejar `modulos/` sin una sola hoja `.css`.

## 1. Por qué hace falta (medido el 19-dic)

- `npm run css-tope` solo impide que el CSS **crezca**; no obliga a quitar el viejo del módulo que se toca.
- Del 11 al 19-dic se quitaron 39 líneas y **ninguna** hoja. Las rondas doc-*, qr-* y pacs-* tocaron PACS, Plantillas,
  Docmed, Certificados, Médico-legales y Configuración y dejaron su CSS igual.
- Ya están en Tailwind (sin hoja propia): Agenda, Pacientes, Historia, Nómina, Inicio, Empresas, Médicos, Usuarios,
  Perfil, Reportes, Portal, Reservar, Validar y los chicos.

| Módulo | Hojas | Líneas CSS | `ck-*` en TSX | `style={{}}` | Color fijo en TSX |
|---|---|---|---|---|---|
| Médico-legales | 12 | 2 355 | 168 | 22 | 28 |
| PACS | 18 | 957 | 668 | 47 | 46 |
| Configuración | 17 | 955 | 689 | 69 | 38 |
| Evaluaciones | 9 | 771 | 438 | 23 | 21 |
| Certificados | 4 | 560 | 161 | 17 | 30 |
| Tareas | 4 | 347 | 40 | 6 | 2 |
| Docmed (recetas y órdenes) | 4 | 260 | 47 | 25 | 17 |
| Ítems | 4 | 241 | 268 | 16 | 14 |
| Inventario | 3 | 237 | 358 | 23 | 31 |
| Notas | 3 | 192 | 226 | 14 | 4 |
| Plantillas | 3 | 185 | 66 | 8 | 2 |
| POS | 2 | 169 | 73 | 2 | 0 |
| Vademécum | 2 | 165 | 54 | 21 | 17 |
| Reporte de salud | 1 | 163 | 211 | 21 | 13 |
| Contabilidad | 3 | 153 | 390 | 6 | 1 |
| Ventas | 3 | 149 | 396 | 4 | 1 |
| Tesorería | 2 | 90 | 364 | 2 | 0 |
| Gasto Express | 1 | 90 | 86 | 2 | 0 |
| Seguros, Compras, Contactos, Certificación | 4 | 140 | 424 | 3 | 1 |
| `kit/estilos/modulos` (Reportes, Médicos, Pacientes…) | 10 | 178 | — | — | — |
| **Total** | **109** | **≈ 8 050** | | **331** | **266** |

## 2. La regla (va en `CLAUDE.md`)

**Toda ronda que toque las pantallas de un módulo pasa a Tailwind el CSS viejo de esas pantallas** (borra las clases
de su hoja, quita `style={{}}` y colores fijos de esos archivos) y `npm run css-tope` tiene que bajar. Solo se exime si
Carlos lo aprueba por escrito para esa ronda. Lo que la ronda no toque lo hace la ronda `twm-*` del módulo (§4).
No hay revisión nueva en el CI (Carlos, 19-dic: «solo la regla»); la cumple quien trabaja y la revisa
`auditor-homogeneidad` al cerrar.

## 3. Qué es «módulo migrado» (lista de cierre de cada ronda `twm-*`)

1. **Cero hojas `.css`** en `modulos/<clave>/` y su hoja de `kit/estilos/modulos` borrada.
2. **Cero `style={{}}`** y cero colores fijos en sus TSX (solo los semánticos del kit); acento con `var(--ck-acc)`.
3. Sus clases `ck-*` cambiadas por las piezas del kit / `components/ecognia` o por Tailwind con tokens; se queda solo
   lo que el kit todavía no tiene en pieza (se anota en la ficha para `tw-fin`).
4. **Ajuste de diseño en la misma pasada:** `docs/reglas-espaciado.md` (8/16/24, un solo margen, relleno igual, 48 px
   táctil, radio exterior = interior + relleno, una acción principal), `docs/marca-ecognia.md` §10, pestañas
   `PestanasGoo`/`Alternar`, tabla de Órdenes, scroll sin barra, nada dependiente del mouse.
5. Responsive de 240 a 1440 px sin cortes, claro y oscuro, cada paleta y densidad de Personalizar.
6. **Antes y después a Carlos** (1440 y 390 px, claro y oscuro) en una sola lámina; solo se cierra lo que apruebe (R14).
7. Funciones iguales: `probador-botones` sin fallas nuevas y las e2e del módulo en verde.
8. `npm run css-tope` baja y se reescribe la línea base; `npm run auditar-kit` sin ✗; `npm run verificar`.
9. Ficha `docs/modulos/<clave>.md` (sección «Tailwind»), `docs/modulos/README.md` y el traspaso al día.

## 4. Rondas (un PR por ronda, en `modulo/twm-<clave>`)

El orden pone primero lo que viene en fila (PACS) y lo tocado hace poco; después de mayor a menor CSS.

| # | Ronda | Qué entra | Líneas |
|---|---|---|---|
| 1 | twm-pacs-a | PACS: bandeja, estudio, envío (`envio.css`), portal y ticket | ≈ 480 |
| 2 | twm-pacs-b | PACS: informe, collage, plantillas y resto de hojas | ≈ 480 |
| 3 | twm-docs | Plantillas + Docmed + Certificados (lo que tocaron doc-*) | 1 005 |
| 4 | twm-legal-a/b/c | Médico-legales en 3 partes (lista y kiosco · pasos y firma · hoja y vista previa) | 2 355 |
| 5 | twm-config-a/b | Configuración por secciones (17 hojas) | 955 |
| 6 | twm-eval | Evaluaciones + Reporte de salud | 934 |
| 7 | twm-clinicos | Notas + Vademécum + Tareas | 704 |
| 8 | twm-inventario | Inventario + Ítems | 478 |
| 9 | twm-finanzas | Ventas, POS, Contabilidad, Tesorería, Compras y Gasto Express | 688 |
| 10 | twm-chicos | Seguros, Contactos, Certificación y `kit/estilos/modulos` | 318 |
| 11 | tw-fin | Lo que quede del kit viejo (`plan-css-propio.md` §11) | — |

Las rondas de PACS (pl-pacs1–3, pacs-m2, map-*) siguen su plan; con la regla del §2, lo que toquen ya sale en
Tailwind y twm-pacs se achica.

## 5. Agentes y skills de estilo en cada ronda

Se corren en paralelo y el `auditor-orquestador` junta un solo informe (sin repetidos), para gastar menos.

| Momento | Qué se corre | Para qué |
|---|---|---|
| **Antes (medir)** | `perfeccionador-ecognia` (construir), `auditor-homogeneidad`, `auditor-carga-visual` | Línea base y qué ajustar de diseño |
| **Al construir** | skills `ecognia-arquitectura`, `antislop-ui`, `crm-design-tokens`, `crm-data-density`, `crm-forms-ux`, `crm-a11y-states`, `modern-web-guidance`, `ecovita-diseno` | Escribir directo en Tailwind + kit |
| **Cierre: espacio y forma** | `guardian-espaciado`, `auditor-layout-espaciado`, `auditor-componentes`, `auditor-tipografia-jerarquia` | Márgenes, rejilla, piezas, jerarquía |
| **Cierre: color y temas** | `auditor-tokens-paleta`, `auditor-modo-oscuro`, `auditor-carga-visual` | Sin valores sueltos, claro/oscuro, paletas |
| **Cierre: pantallas** | `auditor-responsive`, `auditor-ui`, `auditor-ui-skills-crm`, `auditor-microinteracciones-motion`, `auditor-accesibilidad` | 240–1440 px, kit, movimiento, AA |
| **Cierre: que nada se rompa** | `probador-botones`, `auditor-homogeneidad`, `unslop-ui --surface`, `perfeccionador-ecognia` (revisar) | Funciones iguales, igual al resto del CRM |

Si el módulo tiene gráficas se suma `auditor-graficas`; si imprime, `auditor-impresos`. Los hallazgos Críticos e
Importantes se arreglan en la ronda; las Mejoras se le muestran a Carlos agrupadas.

## 6. Cómo empezar cada ronda (mensaje para el chat nuevo)

> Empezar twm-<clave> según `docs/plan-tailwind-modulos.md`. Mide (§5 «Antes»), propón el ajuste de diseño con el
> antes y después, y construye solo lo que yo apruebe.

> **2-ene-2027:** lo que falta sigue en `docs/plan-tailwind-cierre.md` (rondas twc-*).

## 7. Seguimiento

| Ronda | Estado | Líneas que bajó | PR |
|---|---|---|---|
| twm-pacs-a | ✅ Fusionada | 367 (14 992 → 14 625); 6 hojas borradas | #494 |
| twm-pacs-b | 🔄 PR abierto | 647 (14 625 → 13 978); 12 hojas borradas | #497 |
| twm-docmed-emitir | ✅ PR #572 (25-dic-2026) | Ventanas de Receta, Órdenes y Certificado con el kit: borradas `docmed/emitir/emitir.css` y `certificados/modal/modal.css`, y «Agregar idioma»; pieza nueva `CampoBuscar` | −249 líneas de CSS |
