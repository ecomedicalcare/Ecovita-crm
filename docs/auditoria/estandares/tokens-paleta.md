# Estándar · Tokens y paleta (TOK)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `tokens-paleta.md §N`.

1. Los colores, sombras, radios y transiciones de los módulos van **solo** con `var(--ck-*)` (o `--eco-*` en el marco). Un hex, `rgb()` u `hsl()` suelto en `modulos/` es hallazgo, salvo los colores semánticos fijos documentados (ok, warn, danger, info).
2. El acento es uno solo: `var(--ck-acc)` en CSS y `usePaleta()` en JS (gráficas, canvas). Un color de módulo fijo rompe Personalizar.
3. Sin tokens duplicados (dos variables con el mismo valor y el mismo uso) ni tokens declarados que nadie usa.
4. Contraste WCAG 2.2 AA en claro **y** oscuro: texto ≥ 4.5:1, texto grande y bordes de controles ≥ 3:1, también sobre vidrio (`data-glass`) y con cada paleta (`data-pal`).
5. Base: `npm run auditar-kit` (criterio «Colores»). Se mide en las capturas de 1366 px, en claro y oscuro.
