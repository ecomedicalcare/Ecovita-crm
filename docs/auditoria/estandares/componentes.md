# Estándar · Componentes (CMP)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `componentes.md §N`.

1. Inventario: cada pieza que se ve en pantalla sale del kit (`kit/index.ts`). Un botón, modal, pestaña, tabla o campo hecho a mano en un módulo es hallazgo (y `auditar-kit` lo marca).
2. Matriz de variantes × estados por pieza: normal, hover (solo con puntero), foco visible, activo, deshabilitado, cargando y error. Todas existen y se ven igual en todos los módulos; solo cambia el acento.
3. `PestanasGoo` para 3 o más secciones y `Alternar` para 2–3 opciones dentro de una tarjeta o modal.
4. Los íconos son siempre `<Icono n>` del diccionario. Un emoji o un SVG suelto es hallazgo.
