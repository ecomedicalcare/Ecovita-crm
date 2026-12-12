# Reglas de espaciado y tarjetas (Carlos, 10-dic-2026)

Obligatorias en toda pantalla nueva, migrada o retocada de Ecognia, junto con el kit, `docs/marca-ecognia.md` y las
reglas R1–R14 de `docs/plan-css-propio.md`. Las revisa el agente `guardian-espaciado` antes de cerrar cada ronda.
**Mismo contenido y mismos colores: solo cambia el espacio.** La escala 8/16/24 está en rem: crece con la pantalla
(regla R2 de `sistema-ecognia.md`) y con la densidad de Personalizar. Carlos mandará un video con más reglas; se agregan aquí.

## A. Pantalla limpia (5 reglas)
| # | Regla | Cómo se cumple en Ecognia (Tailwind v4, base 4 px) |
|---|---|---|
| E1 | **Una sola escala: 8, 16, 24** (y 32, 48 para separar zonas grandes). Nada de números al azar. | `gap-2`/`p-2` = 8, `gap-4`/`p-4` = 16, `gap-6`/`p-6` = 24, `gap-8` = 32, `gap-12` = 48. Prohibido `gap-1.5`, `p-2.5`, `mt-[13px]`, `gap-3`/`p-3` (12) y `gap-5`/`p-5` (20) en lo nuevo, salvo dentro de una pieza del kit (botón, insignia) que ya los fija. |
| E2 | **Agrupar:** 8 px **dentro** de un grupo, 24 px **entre** grupos. | Etiqueta + campo + ayuda: `gap-2`. Un grupo de campos y el siguiente: `gap-6`. Encabezado → pestañas → filtros → contenido: `ck-apilado` (24). |
| E3 | **Un solo margen:** todo empieza en la misma línea vertical. | El contenedor de la página fija el margen (`px-4` celular, `px-6` tablet y escritorio); los hijos no agregan su propio margen izquierdo. Títulos, filtros, tablas y botones alineados al mismo borde. |
| E4 | **Mismo relleno en los 4 lados** de una tarjeta. | `p-4` (celular) o `p-6` (tablet y escritorio); nunca `px-5 py-3`. Las tarjetas densas de listas usan `p-4` en los 4 lados. |
| E5 | **Espacio para el pulgar:** botones de 48 px de alto con 8 px entre ellos. | En pantallas táctiles (`pointer-coarse:`) y en las páginas públicas (reservar, Mi cita, validar): botón principal `h-12`, separación `gap-2`. En escritorio con mouse se mantiene la altura del kit (D1, 31,5 px), pero el área táctil nunca baja de 44 px en celular. |

## B. Tarjeta perfecta (5 reglas)
| # | Regla | Cómo se cumple |
|---|---|---|
| T1 | **Todo en la rejilla de 8 pt.** | Alturas, anchos, rellenos y separaciones múltiplos de 8 (4 solo para ajustes ópticos de íconos). |
| T2 | **24 px de relleno en cada lado** (16 en celular). Excepción: las tarjetas de cifras llevan 16 en todas las medidas (Carlos, ui-6b, 12-dic-2026). | `p-6 max-sm:p-4`; cifras `p-4`. |
| T3 | **Una jerarquía clara:** imagen o ícono → título → detalles. | Un solo título (`font-semibold`), detalles en `text-muted-foreground` y más chicos; nada compite con el título. |
| T4 | **Radio exterior mayor que el interior, en la escala 8/16/24** (Carlos, 11-dic-2026, `sistema-ecognia.md` §99-1). | Botón y campo `rounded-md` (8), tarjeta `rounded-lg` (16), modal `rounded-xl` (24): el de afuera es un escalón más que el de adentro. Se usan los radios del kit (`tokens-linea.css`); nada de radios sueltos. |
| T5 | **Una sola acción principal,** no tres. | Un botón lleno; lo demás es `outline`, `ghost` o enlace. Las acciones secundarias de una fila van al menú «⋯». |

## Cómo se revisa
- `guardian-espaciado` lee el TSX del alcance y busca rellenos, separaciones y radios fuera de la escala, tarjetas con
  relleno desigual, más de un botón principal por tarjeta o pantalla y botones táctiles de menos de 48 px. Mide con
  Playwright a 390, 768 y 1440 px.
- Lo ya migrado no se cambia sin mostrárselo antes a Carlos (regla «Impecable» de `CLAUDE.md`).
