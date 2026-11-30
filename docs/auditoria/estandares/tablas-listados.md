# Estándar · Tablas y listados (TAB)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `tablas-listados.md §N`.

1. Toda tabla es `.ck-lista` + `.ck-filas`, como en Órdenes: encabezado, columna «Acciones» a la derecha y `Paginacion` dentro de la lista.
2. Cifras alineadas a la derecha con números tabulares; fechas en es-DO.
3. Búsqueda, filtros y página en la URL (`useSearchParams`), para que «atrás» y los enlaces vuelvan al mismo lugar.
4. En el celular la fila pasa a tarjeta o a fila deslizable, sin perder la acción principal.
5. Estados de la lista: cargando (`FilasCargando`), vacía (`FilaVacia`) y error (`FilaError` con reintento). Las acciones en lote, si las hay, dicen cuántas filas tocan.
