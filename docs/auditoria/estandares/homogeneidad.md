# Estándar · Homogeneidad entre módulos (HOM)

Lo usa `auditor-homogeneidad`. Los hallazgos siguen `_formato.md`; cada regla se cita como `homogeneidad.md §N`. Regla de
Carlos: **todo el CRM usa el mismo kit y cada pieza se ve igual en todos los módulos; solo cambia el color de acento**.

1. **Referencia:** el módulo `/kit` y los módulos ya cerrados (Agenda y Dashboard). Si el PHP tenía una variante distinta,
   no se copia: se usa la pieza del kit (`docs/flujo-migracion.md` §1b).
2. **Piezas comunes que se comparan:**
   | Pieza | Debe ser |
   |---|---|
   | Encabezado de página | Mismo patrón: título, subtítulo y acciones a la derecha |
   | Filtros | Barra de filtros del kit, antes de las pestañas |
   | Pestañas | `PestanasGoo` (3 o más secciones) o `Alternar` (2 o 3 opciones), texto centrado |
   | Tabla o lista | `.ck-lista` + `.ck-filas` con la columna «Acciones» y la paginación del kit dentro |
   | Tarjeta | `ck-card` o `.ck-vidrio`, sin cajas dentro de cajas |
   | Botones | `Boton` / `ck-btn` y `BotonIcono`, un solo primario por bloque |
   | Modal y panel | `Modal` y `Panel` del kit |
   | Vacío, error y cargando | `Vacio`, `EstadoCarga` y `Skeleton` |
   | Campos | `campos.tsx` del kit, con su etiqueta visible |
   | Gráficas | `kit/graficas` con 2D · 3D y la burbuja |
3. **Orden de la página:** encabezado → filtros → pestañas → contenido, con `ck-apilado` (nada pegado).
4. **Medidas iguales:** alto, radio, relleno, tamaño y peso de letra y colores calculados iguales a la referencia, salvo
   el acento. Tolerancia: 1 px en medidas y ΔE menor a 3 en colores.
5. **Sin estilo propio del módulo:** sin hojas en `kit/estilos/modulos/<módulo>*.css` (plan CSS propio), sin clases que
   imiten una pieza del kit y sin `style={{…}}`.
6. **Puntaje:** ✓ igual, ≈ parecida, ✗ propia. Homogeneidad del módulo = ✓ / total. **Menos del 80 %: fuera del estándar
   del CRM.**
