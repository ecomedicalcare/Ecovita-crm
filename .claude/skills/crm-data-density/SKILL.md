---
name: crm-data-density
description: Tablas, filtros y densidad de datos en Ecognia (listas, pipelines, historiales, paneles y Agenda). Úsala al construir o revisar una lista o tabla, sus filtros, orden, paginación, estado vacío, cifras y la vista en el celular. Resume y apunta a docs/sistema-ecognia.md §4 y §6, docs/auditoria/estandares/tablas-listados.md, layout-espaciado.md y patrones-crm.md.
---
# Tablas, filtros y densidad (Ecognia)

Fuentes que mandan: `CLAUDE.md` («Pestañas y listas»), `docs/sistema-ecognia.md` §4 (E1–E5, F3–F4) y §6 (N1–N6),
`docs/auditoria/estandares/tablas-listados.md`, `layout-espaciado.md`, `patrones-crm.md`, `docs/flujo-migracion.md` §1c–1e.

## Estructura de una pantalla con datos
Encabezado → `PestanasGoo` (elige el conjunto, 3 o más) → filtros (afinan dentro) → contenido, apilados con `ck-apilado`
(24 px). Sin cajas dentro de cajas. Con 2–3 opciones dentro de una tarjeta, `Alternar`, nunca a lo ancho.

## La tabla es siempre la de Órdenes
- `.ck-lista` + `.ck-filas`; última columna con título **«Acciones»** (una acción visible + menú «⋯» para el resto, T5).
- Paginación del kit **dentro** de la lista; filtros, orden y página en la URL (N1, N5): recargar y «Atrás» conservan la vista.
- Texto a la izquierda; cifras, montos, horas y códigos a la derecha con `tabular-nums` (L3, F4). Moneda y fechas es-DO
  (`kit/formato`: `money`, `moneyCorto`, fechas legibles).
- Campos y textos alineados en la misma línea base por fila (≤ 2 px). Nada se corta ni se superpone: se ajusta o pasa a
  varias líneas; la página nunca se ensancha (240–1440 px).
- En el celular la fila pasa a tarjeta (`p-4` en los 4 lados) con el dato principal arriba y las cifras a la derecha.

## Densidad
- Escala 8/16/24 (E1): dentro de la fila `gap-2`, entre bloques `gap-6`. Nada de `gap-3`, `p-2.5`, `gap-1.5` en lo nuevo.
- La densidad la cambia Personalizar, no el módulo. La tabla usa todo el ancho; formularios y documentos, ancho de lectura.
- Insignias de estado con tono semántico (`TarjetaTono`, `Insignias`), máximo una por celda; nada de 4 colores compitiendo
  (ver `auditor-carga-visual`).

## Estados obligatorios de una lista
Cargando con esqueleto de la misma forma (sin saltos) · vacío con explicación y una acción (`Vacio`) · sin resultados del
filtro con «Quitar filtros» · error con reintento · listas grandes con datos previos al paginar (precarga).

## Patrones de CRM moderno (cuando aplique)
Acciones en lote, vistas guardadas, Ctrl+K encuentra el registro, panel lateral para editar sin perder la lista (N2–N6).

## Comprobar
`tools/qa-responsive.cjs`, agentes `auditor-tablas-listados` (TAB), `auditor-layout-espaciado` (LAY), `guardian-espaciado`.
