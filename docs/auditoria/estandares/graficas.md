# Estándar · Gráficas (GRA)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `graficas.md §N`.

1. Regla de Carlos (28-nov): toda gráfica de barras o mapa de calor lleva `Alternar` 2D · 3D (`ConmutadorVista`) y la burbuja de estado (`BurbujaEstado`, una sola a la vez, con tocar, pasar o teclado). Líneas y donas siguen en 2D.
2. Se usan las piezas de `kit/graficas/` (`TarjetaGrafica`, `BarrasEstado`, `MapaCalor`…). Importar `chart.js` directo en un módulo es hallazgo.
3. Colores de la serie con `usePaleta()` y `SERIES_GRAF`; legibles en claro y oscuro; ejes con unidades y moneda en es-DO.
4. Cada gráfica tiene título, estado vacío y una alternativa accesible (resumen o tabla).
5. Las comparaciones son honestas: el eje de las barras empieza en 0 y los períodos que se comparan tienen el mismo largo.
