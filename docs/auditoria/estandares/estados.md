# Estándar · Estados: carga, vacío, error y avisos (SKE / EST)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `estados.md §N`.

1. **SKE:** cada pantalla con datos usa `EstadoCarga` o `FilasCargando`. El esqueleto tiene la forma del contenido final; al llegar los datos nada salta más de 8 px (CLS < 0.1). Se marca `aria-busy` mientras carga.
2. **SKE:** el esqueleto aparece después de unos 150–200 ms (no destella en las respuestas rápidas) y, si aparece, dura por lo menos 300 ms.
3. **EST:** un error de la API muestra el mensaje en español, sin detalles técnicos, **con «Reintentar»**, y el resto de la página sigue usable. Nunca hay una carga infinita: el tope es de 30 s (`api.ts`).
4. **EST:** cada lista vacía usa `Vacio` o `FilaVacia` con un texto útil y la acción para crear, si aplica. Con una búsqueda sin resultados, ofrece limpiar los filtros.
5. **EST:** los toasts se anuncian (`aria-live`), no tapan las acciones de un modal en el celular y no se repiten. Toda acción destructiva confirma con `confirmar` o permite deshacer.
