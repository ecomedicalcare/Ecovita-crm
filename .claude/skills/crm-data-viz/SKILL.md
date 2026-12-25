---
name: crm-data-viz
description: Gráficas, métricas y tarjetas de cifras en Ecognia (dashboards y reportes). Úsala antes de crear o revisar una gráfica, un indicador o un reporte: qué tipo de gráfica, piezas de kit/graficas con Chart.js, regla 2D·3D con burbuja de estado, colores semánticos y de paleta, formato de moneda y porcentaje es-DO, tooltips, vacío y legibilidad en claro y oscuro. Resume y apunta a docs/auditoria/estandares/graficas.md, docs/flujo-migracion.md §1i y docs/sistema-ecognia.md §10.
---
# Gráficas y métricas (Ecognia)

Fuentes que mandan: `CLAUDE.md` («Gráficas 2D con su vista 3D»), `docs/flujo-migracion.md` §1i,
`docs/auditoria/estandares/graficas.md`, `docs/sistema-ecognia.md` §10 (G1–G2). La skill general `dataviz` sirve de
criterio; si choca, manda esto.

## Piezas (solo Chart.js por el kit)
`apps/web/src/kit/graficas/`: `Grafica`, `GraficaBarras`, `BarrasSeries`, `BarrasEstado`, `Barras3D`, `MapaCalor`,
`Calor3D`, `AreaApilada`, `TarjetaGrafica`, `ConmutadorVista`, `BurbujaEstado`. Cifras sueltas: `TarjetaCifra`
(`p-4` en todo). Nunca `chart.js` directo en un módulo ni otra librería.

## Reglas
1. **Barras y mapas de calor llevan `Alternar` 2D · 3D** y la **burbuja de estado** (pico marcado; se abre al tocar, pasar
   o con teclado; una sola a la vez). Líneas y donas siguen en 2D.
2. **Elegir la forma por la pregunta:** comparar → barras; evolución → línea/área; parte de un todo con ≤ 5 partes → dona;
   intensidad por día y hora → calor. Una cifra clave → `TarjetaCifra`, no una gráfica.
3. **Color:** series con `usePaleta()` y `tokens-graficas.css`; semánticos (verde/ámbar/rojo) solo cuando el dato significa
   bueno/malo. Nunca colores fijos; legible en claro y oscuro y con cada paleta.
4. **Formato es-DO:** moneda `RD$ 3,500` (`kit/formato`: `money`, `moneyCorto`), porcentajes con 1 decimal, fechas
   legibles; ejes y tooltips con el mismo formato y `tabular-nums`.
5. **Honestidad:** barras desde 0; misma escala al comparar; periodo y fuente visibles en el título o subtítulo.
6. **Título que dice la conclusión** o la pregunta; leyenda solo si hay más de una serie; nada de 3D decorativo fuera de
   la regla 1.
7. **Estados:** cargando con esqueleto de la misma altura, vacío con texto («Sin ventas en este periodo»), error con
   reintento.
8. **Accesible:** alternativa en texto o tabla para lectores de pantalla, foco y teclado en la burbuja, sin depender solo
   del color.
9. **Impresos y exportaciones:** al papel configurado, sin tema oscuro; exportar se registra en la bitácora.

## Comprobar
Agente `auditor-graficas` (GRA) y `auditor-modo-oscuro`.
