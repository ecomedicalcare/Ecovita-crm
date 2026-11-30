# Estándar · Modo oscuro (OSC)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `modo-oscuro.md §N`.

1. Toda pieza se ve bien con `html[data-theme=dark]`. No quedan fondos blancos ni textos negros fijos, ni imágenes o íconos invisibles.
2. Sin destello al recargar en oscuro: el telón `#eco-telon` y `iniciarTema()` antes del render. No se agrega script en línea (CSP).
3. Sombras y bordes adaptados: en oscuro, la profundidad se marca con el borde `--ck-line` y el fondo `--ck-soft`, no con sombras negras.
4. Las gráficas toman los colores de `temaChart.ts` y `usePaleta()`: ejes, rejilla y leyenda legibles en los dos temas.
5. Los impresos y PDF **no** heredan el oscuro: siempre salen en claro.
