---
name: crm-a11y-states
description: Accesibilidad y estados interactivos de Ecognia: foco visible por teclado, contraste AA en claro y oscuro, roles y etiquetas ARIA, objetivos táctiles, y los estados normal, pasar, activo, deshabilitado, cargando (esqueleto), vacío, error y sin conexión. Úsala al construir o revisar cualquier pieza o pantalla interactiva. Resume y apunta a docs/auditoria/estandares/accesibilidad.md, estados.md, microinteracciones-motion.md y docs/sistema-ecognia.md §5, §7 y §9.
---
# Accesibilidad y estados (Ecognia)

Fuentes que mandan: `docs/auditoria/estandares/accesibilidad.md`, `estados.md`, `microinteracciones-motion.md`,
`precarga.md`, `docs/sistema-ecognia.md` §5 (K3), §7 (S1–S4), §9 (A1, R1–R2). Objetivo: WCAG 2.2 AA.

## Accesibilidad
1. **Teclado completo:** todo se alcanza con Tab en orden lógico; Escape cierra; flechas en `Alternar`, pestañas, menús y
   calendarios. Nada que dependa del mouse en táctil (sin `hover` como única vía).
2. **Foco visible siempre** con el anillo del kit (`FOCO`); al abrir un modal el foco entra y al cerrarlo vuelve al
   disparador; al cambiar de paso o de página, al título.
3. **Nombres accesibles:** etiqueta visible o `aria-label`; botones solo-ícono con `aria-label` + ayuda emergente (I3);
   `aria-invalid` y `aria-describedby` en campos con error; avisos con `role="alert"` / `aria-live`.
4. **Contraste AA:** 4,5:1 texto, 3:1 bordes de control e íconos útiles, en claro, oscuro, cada paleta y con vidrio (C4).
5. **Objetivos:** ≥ 24 px siempre, ≥ 44–48 px en táctil y páginas públicas (`pointer-coarse:min-h-12`, E5).
6. **Movimiento:** 120/180/280 ms del kit, solo `transform`/`opacity`, respeta `prefers-reduced-motion` y `data-motion`.
7. **Zoom 200 % y 240 px de ancho** sin cortes ni scroll horizontal (R1).

## Estados de cada pieza (K3)
normal · pasar · foco · activo/presionado · deshabilitado (con motivo visible si no es obvio) · cargando · error.
Deshabilitado no es invisible: mantener contraste legible (`disabled:opacity-100` + color atenuado si hace falta).

## Estados de cada pantalla (S1–S2)
- **Cargando:** `Skeleton` con la forma final (sin saltos de diseño); nunca carga infinita, con tiempo límite y salida.
- **Vacío:** qué es y una acción para empezar.
- **Error:** mensaje claro, reintento y, si aplica, cómo pedir ayuda; nunca un JSON o un código suelto.
- **Sin conexión / red lenta:** aviso, última foto guardada si la hay.
- **Respuesta < 100 ms:** el clic se ve al instante (estado activo, optimista con «Deshacer»).

## Comprobar
Agentes `auditor-accesibilidad`, `auditor-estados`, `auditor-microinteracciones-motion`, `auditor-modo-oscuro`; Playwright
con teclado (Tab/Escape) y `tools/qa-responsive.cjs`.
