# Estándar · Layout y espaciado (LAY)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `layout-espaciado.md §N`.

1. Orden fijo: encabezado → filtros → pestañas → contenido, separados con `ck-apilado`. Sin cajas dentro de cajas ni bloques pegados.
2. El espaciado sale de una escala (4, 8, 12, 16, 24, 32 px, o las variables del kit) y respeta `data-density`. Un margen suelto que no está en la escala es hallazgo.
3. Contenedores con `ck-card` o `.ck-vidrio`, que respetan `data-container` (fluido o encajado).
4. Alineación: los textos y campos de cada fila están en la misma línea base, y las acciones de las tarjetas van al mismo lado en todo el CRM.
5. En pantallas anchas (≥ 1920 px) el contenido no se estira sin límite: tiene un ancho máximo legible.
