# Estándar · Renderizado y transiciones (REN)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `rendimiento.md §N`.

1. Code splitting por pantalla (`cargar()` en `registro.ts`). El JS inicial se queda bajo los topes de `presupuesto-peso` (300 KB JS y 90 KB CSS con gzip). Ningún módulo pesado entra en la carga inicial (Chart.js, Quill, PDF, OCR).
2. Shell persistente: el marco (menú y encabezado) no se vuelve a montar al navegar; solo cambia el contenido.
3. Prefetch: `datos: () => precargar()` en las rutas más usadas. `useConsulta` muestra el dato guardado y actualiza por detrás, sin pantallas en blanco al volver.
4. Web Vitals medidos con Lighthouse en local: LCP < 2.5 s, INP < 200 ms y CLS < 0.1, en celular (360 px, CPU 4×) y escritorio.
5. Sin re-renders en cascada al escribir en un filtro (debounce) ni listas de más de 200 filas sin paginar.
6. Peso por módulo: `rollup-plugin-visualizer` sobre el build.
