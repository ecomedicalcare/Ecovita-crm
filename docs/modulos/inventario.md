# Inventario médico (`inventario`) — análisis y plan de mejoras

Pedido de Carlos (21-nov-2026): replicar el Inventario del CRM con el estilo de Ecognia, **con criterio**: ordenado, con
el flujo correcto, sin sus errores de estilo y de JS, conectado con **Finanzas (órdenes de compra)** y con la **Agenda**,
y con un plan de mejoras **antes de migrar**. Va antes que Configuraciones y Finanzas porque los dos se apoyan en él.
**Estado: aprobado por Carlos el 21-nov-2026** (I1–I6 como se recomiendan; almacén central + las áreas del CRM).
**inventario-1 hecho** (paridad con el kit): ruta `/inventario`; lista de paridad de §2 marcada abajo.

## 1. Origen en el CRM PHP (Rondas 10, 12 y 22)
- **Archivos:** `inventario.php` (479), `inventario-actions.php` (855), `includes/inventario_helpers.php` (652),
  `includes/inventario_xlsx.php` (315), `inventario-pdf.php` (244), `inventario-movimiento-pdf.php` (118),
  `assets/js/inventario.js` (1 008), `assets/css/components/inventario.css` (260) y `assets/img/inventario.css` (723:
  hoja de estilos guardada por error en la carpeta de imágenes). ~4 650 líneas.
- **Tablas:** `inventario_articulos`, `inventario_movimientos`, `inventario_documentos` → `inventario.*` en PG (migración 008).
- **Permisos:** `puede_ver_inventario`, `puede_mover_inventario`, `puede_editar_inventario`, `puede_eliminar_inventario`,
  `puede_exportar_inventario`. **Configuración:** `inv_dias_por_vencer` (60), `inv_factor_por_reponer` (1.5), `inv_areas`,
  `inv_unidades`, valor manual, categorías cerradas.
- **Lo usan también:** Eco (`inventario_buscar`, datos-inventario), Reportes (Excel) y el menú lateral (contadores).

## 2. Lo que hace hoy (lista de paridad)
### Pantalla
- [x] Encabezado: Reportes, Conteo físico, Salida, Entrada, Nuevo artículo y ⋯ (exportar CSV/Excel, cargar catálogo).
- [x] **Pulso:** valor del inventario, entradas vs. salidas en valor (30 días, gráfica), salud del stock (barra por
      estado) y consumo por área.
- [x] **Requiere atención:** agotados, bajo mínimo, por vencer y vencidos, con «Reponer» de un toque y «Ver lista de compras».
- [x] **Vistas** con conteo: Todos, Por reponer, Agotados, Por vencer, Sin registrar, Inactivos, Movimientos.
- [x] Filtros: búsqueda (nombre, código, barras, marca, proveedor, ubicación), área, orden, fichas de categoría; en
      Movimientos: tipo (entradas, salidas, ajustes) y fechas. En la URL (`?vista ?q ?categoria ?area ?orden ?p ?id ?nuevo ?mov`).
- [x] Tabla de existencias: estado, nivel (barra contra máximo o 2× mínimo), **cobertura en días** al ritmo de consumo
      real, valor, vencimiento; selección con Entrada/Salida/Eliminar masivos; menú por fila; paginación.
- [x] Bitácora de movimientos con su comprobante PDF y «Revertir».
- [x] **Kardex** (panel): saldo corrido, evolución del stock 60 días, consumo por área, revertir movimientos.
- [x] **Artículo** (modal): nombre, categoría (con prefijo de código), código sugerido, área, unidad, presentación,
      marca, existencia inicial, mínimo, máximo, costo, ubicación, proveedor, lote, vence, código de barras, estatus,
      descripción, notas; duplicar.
- [x] **Entrada / Salida** de varias líneas en un comprobante `ENT-/SAL-AAAA-00001`: motivo (compra, donación,
      devolución, inicial, ajuste / consumo, uso en estudios, merma, vencido, préstamo, devolución a proveedor),
      proveedor o área que recibe y quién recibe, referencia, buscar o **escanear** artículos, cantidades, costo, lote y
      vencimiento por línea, notas y **dos firmas** en pantalla.
- [x] **Conteo físico** (filtros por categoría, área y ubicación; hoja para contar en PDF, ciega opcional) → ajustes
      automáticos `AJU-`.
- [x] **Catálogo sugerido** (~180 insumos de un centro de imágenes) para cargar de una vez.
- [x] **Reportes PDF** con membrete: existencias valorizadas, reposición (lista de compras), movimientos, consumo por
      área, vencimientos, hoja de conteo. **CSV y Excel** de la lista. El Excel de existencias es igual al del CRM (22-nov-2026, pedido de
      Carlos): logo y datos del centro (hoy `clinic_*`; luego, el módulo Configuraciones), quién lo generó, filtros, 6 tarjetas de
      resumen, estado con color, valor con fórmula, total con SUBTOTAL, nota de cálculo y hoja «Por categoría» (`lib/xlsx-hoja.ts` +
      `lib/xlsx-libro.ts`, reutilizables en otros Excel). Corregido: con 0 categorías el total ya no se suma a sí mismo.
### Acciones (`inventario-actions.php`)
`resumen`, `listar`, `articulo`, `kardex`, `movimientos`, `buscar`, `siguiente_codigo`, `conteo`, `exportar_csv`,
`exportar_excel`, `crear_articulo`, `editar_articulo`, `cambiar_estatus`, `eliminar_articulo`, `eliminar_masivo`,
`registrar_documento`, `registrar_movimiento`, `revertir_movimiento`, `aplicar_conteo`, `cargar_catalogo`.

## 3. Errores del CRM que no se replican
| # | Error | Cómo queda en Ecognia |
|---|---|---|
| E1 | **Un solo lote y un solo vencimiento por artículo**: cada entrada pisa el lote y deja «el vencimiento más próximo»; no se sabe qué cantidad vence cuándo | Existencias **por lote** con su vencimiento; las salidas toman primero lo que vence antes (**FEFO**) |
| E2 | Numeración `ENT-/SAL-/AJU-` y código `CON-001` con «MAX + 1» sin candado: dos personas a la vez repiten número | Secuencia con candado por prefijo y año |
| E3 | **Conteo** calcula la diferencia fuera de la transacción: si alguien mueve stock mientras se cuenta, el ajuste queda mal | El conteo guarda la foto del sistema al empezar, ajusta dentro de una transacción con bloqueo y avisa si hubo movimientos durante el conteo |
| E4 | **Revertir una entrada** sale al costo de hoy, no al de esa entrada: el valor del inventario queda descuadrado | El reverso usa el costo del movimiento original y recalcula el costo promedio |
| E5 | Se puede **eliminar un artículo con existencias** y su valor desaparece sin rastro | Solo se elimina en cero; si tiene stock, pide un ajuste (merma, vencido…) con motivo |
| E6 | Totales copiados (`entradas_total`, `salidas_total`, `stock_actual`) que se pueden descuadrar con los movimientos | El saldo sale de los movimientos (vista/función) y una revisión diaria avisa si algo no cuadra |
| E7 | Las **firmas** (imágenes base64) se guardan **en cada línea** y otra vez en el comprobante | Una sola vez por comprobante, en archivo privado |
| E8 | Hoja de estilos dentro de `assets/img/` y dos CSS que se pisan | Un solo CSS del módulo con el kit |
| E9 | «Uso en estudios» se registra **a mano** aunque la Agenda sabe qué estudio se hizo | Consumo automático al completar la cita (M3) |
| E10 | «Reposición» es solo un PDF: lo que hay que pedir no llega a Compras ni a Finanzas | Orden de compra real (M2) |
| E11 | Proveedor y área son **texto libre**: el mismo proveedor aparece escrito de tres formas | Catálogo de proveedores (los Contactos de Finanzas) y de áreas/almacenes |
| E12 | Costo promedio redondeado a 2 decimales en cada entrada (se acumula el error) | 4 decimales internos; 2 al mostrar |

## 4. Flujo correcto propuesto
```mermaid
flowchart LR
  A[Artículo<br/>mínimo · máximo · costo] --> R{Bajo mínimo?}
  R -->|sí| S[Sugerencia de reposición]
  S --> OC[Orden de compra<br/>borrador → enviada]
  OC --> RE[Recepción<br/>lote · vence · costo]
  RE --> E[Entrada ENT-<br/>costo promedio]
  E --> L[(Existencias por lote<br/>y almacén)]
  L --> T[Transferencia<br/>almacén → consultorio]
  AG[Cita completada<br/>en la Agenda] --> C[Consumo por estudio<br/>FEFO]
  L --> C
  L --> SA[Salida manual SAL-<br/>área · merma · vencido]
  L --> CF[Conteo físico<br/>ajuste AJU-]
  C & SA & CF --> K[Kardex y valor]
  K --> CO[Contabilidad<br/>costo de ventas · ajustes]
  OC --> FP[Factura de proveedor<br/>en Compras · 606]
```

## 5. Mejoras propuestas
| # | Mejora | Conecta con | Ronda |
|---|---|---|---|
| M1 | **Lotes y vencimientos** por lote, FEFO en las salidas, alerta por lote | — | 2 |
| M2 | **Orden de compra**: desde «Por reponer» o a mano (proveedor, líneas con cantidad sugerida y costo), PDF, estados borrador → enviada → recibida parcial/total → cancelada; **recibir** crea la entrada con lote, vencimiento y costo. Se guarda en el esquema `compras` para que el módulo Compras de Finanzas (factura de proveedor, 606, cuentas por pagar) la reutilice | Finanzas › Compras | 3 |
| M3 | **Consumo por estudio**: en **Inventario** se define la lista de insumos de cada estudio (el servicio de Ítems); al **completar la cita** se descuentan (FEFO), al reabrir o cancelar se reponen. La Agenda avisa si falta stock para los estudios del día | Agenda | 4 |
| M10 | **Artículo vendible**: un artículo del inventario puede enlazarse con un **producto** de Ítems (Productos y servicios) para cuando el centro venda insumos o aparatos médicos; al facturarlo, sale del inventario | Ítems › Productos, Facturación | futuro (con Facturación) |
| M4 | **Almacenes** (central, consultorios, áreas) y **transferencias** entre ellos | — | 2 |
| M5 | **Proveedores** del catálogo de Contactos (no texto libre) | Finanzas › Contactos | 3 |
| M6 | Costo promedio correcto (E4, E12) y valor que alimenta la **Contabilidad** (consumo y ajustes) cuando se migre | Contabilidad | 2 / Finanzas |
| M7 | Escaneo con la **cámara** del celular (ya hay lector en Ecognia) además del lector USB | — | 1 |
| M8 | Avisos: agotados y bajo mínimo en el menú, en Eco y en la Agenda; lote por vencer | Eco, Agenda | 4 |
| M9 | Reportes con «Ver datos», PDF carta propio con el membrete de Evaluación, Excel y CSV en la bitácora | Reportes | 1 / 3 |

## 5b. Cómo quedó inventario-1 (Ecognia)
- **API** `apps/api/src/modulos/inventario/*` + `/api/inventario/[accion]` (GET: opciones, resumen, listar, vistas, movimientos,
  articulo, kardex, buscar, siguiente_codigo, conteo, comprobante, reporte, excel, csv · POST: guardar_articulo, estatus,
  eliminar, registrar, revertir, aplicar_conteo, cargar_catalogo). Mismos permisos del CRM por acción; exportaciones y
  reportes en la bitácora.
- **Migración 034**: `inventario.secuencias` (E2, numeración con candado para ENT-/SAL-/AJU- y códigos por categoría),
  costo `numeric(14,4)` (E12), valores por defecto e índices.
- **Corregido del CRM:** E2, E3 (conteo contra la foto del sistema al cargar, en una transacción, con aviso de lo movido),
  E4 (reverso al costo original con recálculo del promedio; pide motivo), E5 (solo se elimina en cero), E7 (firmas una vez,
  en el comprobante), E8 (un CSS del módulo con el kit), E12. Además: el costo no se edita a mano si hay existencias (lo fija
  el promedio), stock negativo imposible (`FOR UPDATE` en orden de id), escaneo con la cámara (M7).
- **Pantalla** `apps/web/src/modulos/inventario/*`: pulso (valor, entradas/salidas 30 días, salud, consumo por área),
  requiere atención (reponer / dar de baja / lista de compras), vistas `PestanasGoo` con conteo, filtros en la URL con
  fichas de categoría, tablas `.ck-lista` + `.ck-filas`, kardex en panel, modales de artículo, entrada/salida de varias
  líneas con escaneo y firmas, conteo físico, catálogo sugerido y reportes. PDF carta propios con el membrete de Evaluación
  (6 reportes + comprobante), Excel y CSV.
- **Queda para inventario-2/3/4** lo de §6 (E1 lotes, E6 saldo desde movimientos, E9–E11).

## 5c. Cómo quedó inventario-2 (Ecognia)
- **Migración 035**: `inventario.almacenes` (central + 15 áreas del CRM), `inventario.lotes` (artículo × almacén × lote ×
  vencimiento, cantidad ≥ 0), movimientos y comprobantes con almacén, almacén destino y lote. **E6:** un disparador mantiene
  la existencia, el lote y el vencimiento más próximo del artículo a partir de sus lotes. `inventario.sembrar_lotes()` pasa lo
  que venía sin lotes (CRM o inventario-1) como un lote en el central.
- **E1/M1:** cada entrada va a un lote del almacén elegido; cada salida sale de un almacén por **FEFO** (o del lote elegido) y
  deja un movimiento por lote tocado. Reverso vuelve al mismo lote; si ya salió parte, lo explica.
- **M4:** transferencias `TRF-` entre almacenes (no cambian el total ni el costo; no se revierten: se transfiere de vuelta);
  gestión de almacenes (agregar, renombrar, área, desactivar solo si está vacío; el central no).
- **Pantalla:** filtro por almacén (lista y bitácora), tipo «Transferencias», kardex con «Existencias por almacén y lote» y
  transferir por lote, entrada/salida/transferencia en el mismo modal (lote elegible, «Hay X aquí»), conteo por almacén,
  reportes con almacén y **vencimientos por lote**, comprobante de transferencia.
- **Aprobado por Carlos (21-nov-2026):** el costo no se edita a mano con existencias (lo fija el promedio) y «Reponer» trae
  lo sugerido hasta el máximo.

## 5d. Cómo quedó inventario-3 (Ecognia)
- **Migración 037**: `finanzas.contactos` (el maestro de contactos del plan de Finanzas; aquí nace con los proveedores) y
  esquema `compras` con `ordenes` (OC-AAAA-00001, borrador → enviada → recibida en parte / recibida, o cancelada con
  motivo) y `orden_lineas` (pedido, recibido, costo). `articulos.proveedor_id` y `documentos.proveedor_id/orden_id`. Los
  proveedores escritos a mano del CRM pasan una sola vez cada uno (sin importar mayúsculas, tildes ni espacios: **E11**).
- **M5 · Proveedores**: catálogo con RNC, teléfono y correo que se validan mientras se escriben, persona de contacto, días
  de crédito y notas; al guardar un artículo con un proveedor nuevo se crea el contacto. El texto del artículo sigue al
  nombre del contacto (compatibilidad con el CRM).
- **M2 · Orden de compra** (**E10** corregido: la reposición ya no es solo un PDF): se arma a mano, desde los artículos
  seleccionados o desde «Requiere atención» con lo agotado y bajo mínimo (cantidad sugerida hasta el máximo y el proveedor
  más frecuente); PDF carta con membrete; «Marcar enviada»; **Recibir** (todo o una parte, con lote, vencimiento y costo por
  línea y el almacén que recibe) crea la entrada `ENT-` con motivo «compra», ligada a la orden y al proveedor. No se puede
  recibir más de lo pendiente. Cancelar pide motivo y se confirma manteniendo presionado.
- **Pantalla**: vista «Órdenes de compra» con fichas por estado y su número, búsqueda por número, proveedor o artículo;
  panel de detalle con avance (barra viva), líneas pedido/recibido, historia (línea de tiempo con las entradas) y sello
  «RECIBIDA» al completarse. Permisos: editar inventario para órdenes y proveedores; mover inventario para recibir.
- Queda para el módulo Compras de Finanzas: factura del proveedor (606), cuentas por pagar y retenciones sobre estas órdenes.

## 5e. Cómo quedó inventario-4 (Ecognia) — módulo completo
- **Migración 038**: `inventario.insumos_estudio` (estudio de Ítems × artículo × cantidad × almacén opcional) y
  `inventario.consumos_cita` (qué salida hizo cada cita; una sola vez; al reabrir, con qué ajuste volvió).
- **M3 · Insumos por estudio** (decisión I4 de Carlos): Inventario → ⋮ «Insumos por estudio…»: se elige el estudio y se
  dice qué consume, cuánto y de qué almacén (por defecto, el del área del estudio; lo que falte, del central).
- **Consumo automático**: al completar la cita (cambio de estado o «Cobrar y completar») salen los insumos con motivo
  «Uso en estudios», FEFO, referencia «Cita #N» y el paciente como receptor; si no alcanza, sale lo que haya y el aviso de
  la Agenda dice qué faltó (nunca impide completar la cita). Si la cita vuelve a pendiente, confirmada o cancelada, lo
  consumido vuelve con un ajuste `AJU-` al mismo lote y costo. Todo queda en la bitácora.
- **M8 · Avisos**: la Agenda muestra «Faltan insumos para los estudios de este día» (lo que piden las citas aún no
  completadas contra lo que hay; solo para quien puede ver el Inventario). El menú ya marca agotados y stock crítico.
  Eco los leerá cuando exista (plan del asistente).
- Probado con datos de prueba: completar descuenta (SAL-), completar otra vez no repite, reabrir devuelve (AJU-).

## 6. Rondas (cada una completa y en `main` antes de la siguiente)
1. **inventario-1 — paridad con el kit:** lista (pulso, requiere atención, vistas, filtros, tabla, kardex), artículo,
   entrada y salida de varias líneas con firmas y escaneo, revertir (E4), conteo (E3), catálogo sugerido, numeración con
   candado (E2), CSV/Excel y los PDF (reportes, comprobante, hoja de conteo). Sin eliminar con stock (E5).
2. **inventario-2 — lotes y almacenes:** M1, M4, M6 (migración nueva; los datos del CRM pasan como un lote por artículo
   en el almacén central).
3. **inventario-3 — compras:** M2 y M5 (orden de compra, recepción, proveedores), lista para Finanzas › Compras.
4. **inventario-4 — Agenda:** M3 y M8 (insumos por estudio, consumo automático al completar la cita, avisos).

## 7. Decisiones de Carlos (aprobadas el 21-nov-2026)
- **I1.** ¿Existencias **por lote** con FEFO (M1)? *(recomendado: sí)*
- **I2.** ¿**Almacenes** y transferencias (M4)? ¿Cuáles: Almacén central + uno por área (Sonografía, Rayos X…)?
  *(recomendado: sí, con esos)*
- **I3.** ¿**Orden de compra** dentro de Inventario ahora (esquema `compras`), que luego completa el módulo Compras de
  Finanzas? *(recomendado: sí)*
- **I4.** ✅ **Decidido por Carlos (21-nov-2026):** consumo automático al completar la cita; la lista de insumos de cada
  estudio se define **en Inventario**. Ítems es el módulo de **Productos y servicios**: los servicios son los estudios y los
  productos (a futuro) lo que el centro venda —insumos, aparatos médicos…—, conectados con Inventario médico (M10).
- **I5.** ¿Prohibir **stock negativo** y eliminar artículos con existencias (E5)? *(recomendado: sí)*
- **I6.** ¿El orden de rondas 1 → 4 está bien? *(recomendado: sí)*

## Parte B · Inventario e Ítems M0 a M7 (25-dic-2026)

Hilo «Pasar Inventario e Ítems por las 8 fases», rama `claude/project-thread-psyyb9`. Sin cambios en la API ni en los
permisos.

- **M0 · Línea base.** Capturas de antes en `/mnt/project-files/inventario-m0/`; `tools/auditoria/sembrar-demo.mjs`
  siembra artículos, movimientos, proveedores e ítems ficticios.
- **M1 · Estructura y piezas.** Borradas `inventario.css`, `inventario-2.css`, `compras/compras.css`, `items.css`,
  `clasif/clasif.css`, `masivos/masivos.css` y `arrastre/arrastre.css` (CSS viejo 9 611 → 9 128). Lo propio va en
  `estilos/tokens-inventario.css` (rejillas `iv-*` e `it-*`, sombras del arrastre y de la fila sin guardar, animaciones) y
  en `inventario/clases.ts`, `items/clases.ts` e `items/arrastre/clases.ts`. El arrastre de códigos usa atributos
  `data-*` en vez de clases. Los dos módulos salen del CSS inicial (`@source not`) y cargan `modulos-propios.css`.
- **M2 · Cifras.** Pulso del catálogo e Inventario con `FranjaResumen`, `Resumen` y `ListaBarras` del kit.
- **M3 · Formularios.** Campos del kit con etiqueta, error en el campo y foco al primer error (artículo, ítem, cambio de
  código, categoría, subcategoría y unidad, que ya no mandan una petición vacía).
- **M4 · Rendimiento.** JS inicial 299 KB y CSS inicial 85 KB (topes 300 y 90).
- **M5 · Textos.** «Item Unidad» pasa a «Unidad» (pantalla y ficha PDF); los botones de cada fila dicen de qué fila son.
- **M6 · Responsive y oscuro.** Sin desborde, errores de consola ni saltos (≤ 0,017) en 1440 y 390 px, claro y oscuro;
  axe limpio. Capturas en `/mnt/project-files/inventario-cierre/`.
- **M7 · Cierre.** `guardian-espaciado`: relleno parejo, radios interiores, 8 px entre botones táctiles y asa de 48 px.
  `probador-botones`: «Guardar» de artículo y «Cambiar» código no enviaban porque el pie del `Modal` del kit quedaba fuera
  del `<form>` (arreglado en el kit para todos los módulos). Kit: chips de 48 px en táctil, nombre de la fila tocable y
  `PestanasGoo` alineada con el título.
