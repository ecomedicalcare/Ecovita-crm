# Estándar · Marco: menú lateral, encabezado, pie y menú del celular (MAR)

Lo usa `auditor-marco`. Los hallazgos siguen `_formato.md`; cada regla se cita como `marco.md §N`. Referencia: el marco de
Linear, Attio y Twenty, que se ve igual en cada sección y no compite con el contenido.

1. **Igual en todos los módulos.** El alto del encabezado, el ancho del menú (abierto y colapsado), el logo, el buscador,
   los íconos, la separación con el contenido y el pie miden lo mismo en cada módulo (tolerancia 1 px). Solo cambia el
   color de acento del módulo.
2. **Una sola fuente de estilo:** las piezas del marco salen de `apps/web/src/marco/` y del kit; sin hojas por módulo que
   lo cambien, sin `style={{…}}` y sin colores fijos. Todo sigue Personalizar (paleta, vidrio, densidad, claro y oscuro).
3. **Sin sobrecarga.** En el encabezado, como máximo: el buscador, 4 botones de ícono, la cuenta y un aviso. En el menú,
   como máximo un tipo de insignia (número) y un color de acento. Ninguna sombra o borde que no separe algo.
4. **Menú lateral:** ítem activo marcado con el acento (relleno o indicador, nunca el texto, R7), foco visible, tooltip y
   menú flotante en la vista colapsada, secciones con su título, favoritos y nada cortado entre 240 y 1440 px.
5. **Encabezado:** Ctrl+K a la vista y con atajo, notificaciones con su número, tema y Personalizar a un toque, cuenta con
   nombre y rol. Fijo al hacer scroll, sin tapar el foco (WCAG 2.4.11).
6. **Pie:** discreto (texto pequeño, un solo color secundario), siempre después del contenido. **No se pinta antes de que
   cargue el módulo** (no provoca saltos: CLS del marco menor a 0.02).
7. **Celular y tablet:** menú propio (cajón o barra inferior) con objetivos de 44 px, nada que dependa del hover, y el
   encabezado no ocupa más de 64 px de alto.
8. **Cambio de módulo:** el marco no se vuelve a montar ni parpadea; la transición es corta (menos de 200 ms) y respeta
   «reducir movimiento».
