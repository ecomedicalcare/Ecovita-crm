# Ítems · catálogo de servicios y productos (`item`)

> Pedido de Carlos (22-nov-2026): **migrarlo exactamente igual, solo adaptado al kit**; las mejoras van aparte en
> `docs/plan-items.md` (se construyen cuando Carlos las apruebe).

## Origen en el CRM PHP
- **Pantallas:** `item.php` (lista y formulario `?modo=form&id=`), `item-masivos.php` (cambios masivos), `item-pdf.php`
  (ficha en pantalla) y la pestaña **Ítems** de `configuracion.php` (`tab=estudios`: salud del catálogo, árbol de
  clasificación, unidades, preferencias y numeración ITM).
- **Acciones:** `item-actions.php` (34 acciones), `item-masivos-actions.php` (`listar_masivo`, `guardar_masivo`),
  `item-masivos-export.php` (.xlsx), `item-masivos-import.php` (Excel/CSV), `item-pdf-render.php` (ficha PDF).
- **JS / CSS:** `assets/js/item.js`, `assets/css/components/item.css`; Configuraciones: `configuracion.js`.
- **Tablas:** `items`, `items_categorias`, `items_subcategorias`, `items_unidades`, `contab_cuentas`, `configuracion_clinica`.
- **Permisos:** `puede_ver_items`, `puede_crear_items`, `puede_editar_items` (todo lo que modifica, incluida la papelera).

## Destino en Ecognia
| Parte | Archivo(s) |
|---|---|
| Tipos | `packages/shared/src/items.ts` |
| Servicio | `apps/api/src/modulos/items/` (`comun`, `leer`, `guardar`, `papelera`, `orden`, `clasificacion`, `masivos`) |
| Endpoints | `GET/POST /api/items/[accion]` |
| Pantalla | `apps/web/src/modulos/items/` (lista, ficha en panel, formulario, papelera, clasificación, masivos) |
| Datos | `finanzas.items`, `finanzas.item_categorias`, `finanzas.item_subcategorias`, `finanzas.item_unidades` (ya migradas) |

## Lista de paridad
### item-1 · catálogo
- [x] Cabecera: Papelera (con contador), Cambios masivos, Nuevo ítem, ⋯ (Excel del filtro, fichas PDF del filtro en ZIP,
      clasificación y numeración, papelera).
- [x] Pulso: total con servicios / productos / inactivos (filtran al tocar), nota del precio promedio, ítems por
      categoría (barras, filtran), salud del stock (agotados / bajo mínimo / bien) y valor del inventario, «actualizado».
- [x] Pestañas con contador: Todos · Servicios · Productos · Stock bajo · Sin precio (`?vista=` en la dirección).
- [x] Filtros: búsqueda (nombre, código ITM, SKU, referencia, código de barra; atajo «/»), categoría, subcategoría
      (según la categoría), unidad, estatus, limpiar; guardados en el navegador como el CRM.
- [x] Lista en tabla (Ítem, Clasificación, Unidad, Precio, Agenda / Stock, Estatus, Acciones) o mosaico; orden
      (código, nombre, categoría, mayor/menor precio, stock más bajo, recientes); 12/24/48/96 por página.
- [x] Interruptor de estatus por fila con «Deshacer»; menú ⋯: ver ficha, ficha en pantalla, descargar ficha PDF, editar,
      cambiar código…, activar/desactivar, eliminar (papelera).
- [x] Selección múltiple que se conserva al cambiar de página: fichas PDF (ZIP), activar, desactivar, eliminar.
- [x] Ficha en panel lateral: precio, ITBIS y total al paciente, minutos en la agenda, inventario (stock, mínimo,
      costo, valor, margen), clasificación, codificación, cuentas contables, descripción e imagen; editar, PDF,
      activar/desactivar, eliminar. `?id=N` la abre.
- [x] Formulario (nuevo / editar): tipo (servicio / producto), datos generales, clasificación (categoría, subcategoría,
      unidad, marca), precio + ITBIS rápido (exento/16/18) + duración rápida (15–60), inventario (si la unidad es
      inventariable), codificación (SKU, barra, referencia), cuentas contables, imagen (JPG/PNG/WEBP ≤ 4 MB); vista previa
      en vivo (código, nombre, total con ITBIS, margen), cambios sin guardar, «Guardar y crear otro», valores por
      defecto de Configuraciones; nombre repetido no se permite.
- [x] Papelera de ítems: restaurar (toma el siguiente número), eliminar definitivo, vaciar; numeración sin huecos.
### item-2 · clasificación y numeración (pestaña Ítems de Configuraciones) — hecha
- [x] Salud del catálogo: sin categoría, sin subcategoría, sin unidad, sin precio, servicios sin duración, en categorías
      inactivas, categorías vacías, nombres repetidos y numeración (huecos / repetidos) con «Ordenar sin huecos».
- [x] Árbol de clasificación: categorías (crear, editar, activar, eliminar si está vacía, reordenar con subir / bajar) y
      subcategorías (crear con modalidad PACS, editar, activar, eliminar, mover a otra categoría con sus ítems).
- [x] Item Unidad: crear, editar (inventariable o no), activar, eliminar si no se usa.
- [x] Preferencias: vista, orden y página por defecto; valores del ítem nuevo; modo del arrastre (intercambiar/correr),
      permitir arrastre y pedir confirmación.
- [x] Arrastre en tabla y mosaico: soltar sobre otro ítem cambia el código ITM; bandeja de categorías para clasificar
      (uno o los seleccionados), todo con «Deshacer»; «Cambiar código…» con número.
### item-3 · masivos, Excel y fichas — hecha
- [x] Cambios masivos: tabla editable (nombre, categoría, subcategoría, unidad, precio, estatus), «Aplicar a las filas
      de esta página» (categoría, unidad, estatus, precio fijo / ± %), campo cambiado resaltado, barra fija de guardar.
- [x] Exportar a Excel (filtro actual) e importar cambios (por `id` o código ITM) con vista previa.
- [x] Ficha PDF (en pantalla, descargar) y ZIP de fichas (selección o filtro, máx. 200) con el membrete del centro.

### item-4 · arreglos de Carlos (24-nov-2026) — hecha
- [x] Tarjeta del mosaico igual a la del CRM: foto pequeña o ícono, nombre y código (sin cortes al arrastrar), etiqueta
      Servicio / Producto y categoría, recuadro oscuro con precio y duración o existencia, interruptor Activo y ver / editar / ⋮.
- [x] Al arrastrar en el mosaico, la tarjeta de destino se resalta con el borde y el halo del acento.
- [x] «Seleccionar toda la página» también en el mosaico.
- [x] Panel lateral: la foto se ve completa (contain, como el CRM) y el «globito» con la foto (o el ícono) junto al nombre.
- [x] Productos como Inventario: barra de nivel en la tabla, el mosaico y el panel (el mínimo a la mitad, colores del CRM) con
      cuánto falta para agotarse o para el mínimo; ejemplos de insumo en el formulario cuando el tipo es Producto.
- [x] Papelera: la lupa en su sitio y el aviso de que es temporal (luego irá a la Papelera general).

## Corregido respecto al CRM
- «Eliminar para siempre» y «Vaciar papelera» no borran un ítem que ya usan citas o insumos por estudio (antes se perdía la
  referencia de la cita); se queda en la papelera con aviso.
- El nombre repetido se compara sin distinguir mayúsculas ni espacios; la subcategoría debe pertenecer a la categoría.
- La búsqueda ignora tildes y entiende «ITM-00012» o «12» como el código.
- «Por página» va en la barra de arriba (junto al orden), no en el pie: la paginación del kit queda centrada (Carlos).
- Categorías, subcategorías y unidades se borran con `deleted_at` (el CRM borraba la fila).
- La importación informa la categoría o subcategoría que no existe por su nombre y fila; el resto de filas se aplica.
- La ficha PDF lleva el membrete del centro (logo y datos de Configuraciones) en vez de solo el nombre.
- La imagen se achica en el navegador (WEBP, 1200 px) y se guarda en la carpeta privada, no en una carpeta pública.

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
