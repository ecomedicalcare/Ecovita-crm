# Estándar · Botones y funciones (BTN)

Lo usa `probador-botones`. Los hallazgos siguen `_formato.md`; cada regla se cita como `botones.md §N`.

1. Todo control visible hace algo visible en 1 s o menos (navega, abre, guarda, avisa o descarga). Un control que no se puede usar va deshabilitado y dice por qué.
2. Ningún clic deja errores en la consola (`console.error`, `pageerror`, avisos de React) ni respuestas 5xx; un 4xx solo es válido si la pantalla lo explica con salida.
3. Modales y paneles abren con el foco dentro y cierran con Escape, «Cancelar» y la X, sin dejar el fondo bloqueado.
4. Guardar valida, avisa, actualiza la lista sin recargar y persiste al recargar; el doble clic manda una sola petición.
5. Lo destructivo pide confirmación y Cancelar no cambia nada; lo que se puede deshacer, se ofrece deshacer.
6. Descargas e impresiones salen completas (CSV con BOM, PDF válido, ZIP con lo pedido) y quedan en la bitácora.
7. Nada se queda cargando: el esqueleto desaparece en 10 s o menos, o sale un error con reintento.
8. Funciona igual con el dedo (390 px, táctil) y en oscuro: ningún control depende del mouse.
