# Estándar · Patrones de un CRM moderno (Linear, Attio, HubSpot, Notion, Twenty) (CRM)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `patrones-crm.md §N`.

1. **Ficha del registro:** encabezado con identidad y acciones, campos editables en línea y una línea de tiempo con la actividad.
2. **Vistas guardadas:** filtros, orden y columnas que se guardan y comparten (`useVista`, `SelectorColumnas`).
3. **Ctrl+K** (`Buscador.tsx`) encuentra registros, no solo módulos, y ofrece acciones.
4. **Acciones en lote** con selección múltiple y el número de filas a la vista.
5. **Panel lateral** (`Panel`) para ver un registro sin perder la lista.
6. Solo se propone lo que encaje con el kit y con el flujo clínico. Ecognia no copia a Twenty: lo usa de referencia.
