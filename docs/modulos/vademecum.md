# Vademécum (vademecum.php → /vademecum)

Fuente: `vademecum.php`, `vademecum-actions.php`, `vademecum-import.php`, `vademecum-export.php`, `assets/js/vademecum.js`,
`assets/css/components/vademecum.css`. Tabla PG: `documentos.medicamentos` (uso real desde `documentos.indicacion_medicamentos.vademecum_id`).
Permisos: `puede_ver_vademecum` (ver), `puede_gestionar_vademecum` (crear, editar, desactivar, importar), `puede_crear_indicaciones` (Recetar).

## vademecum-1
- [x] Pulso del catálogo (cada minuto): activos con reparto (con receta, venta libre, controlados, desactivados), categorías, recetados
      fuera del catálogo, más recetados en 90 días y calidad de las fichas (principio activo, dosis, posología, contraindicaciones).
- [x] Vistas con contador (`PestanasGoo`): todos, requieren receta, venta libre, controlados, fichas incompletas (aviso), desactivados.
- [x] Búsqueda con «/» (nombre, principio activo, categoría, laboratorio), categoría, forma, orden (A→Z, Z→A, más recetados, recientes),
      chips de categorías, quitar filtros, 12 por página. URL igual al CRM: `?q ?vista ?categoria ?forma ?orden ?p ?ver=ID` (+ `?controlado=1`).
- [x] Lista: ícono por forma, laboratorio, principio activo (o «Falta»), presentación, categoría con su color, posología sugerida, recetado
      en 90 días con barra, tipo, «Incompleta» con lo que falta; acciones Ficha, Editar, Recetar y menú (desactivar/reactivar). Tarjetas en celular.
- [x] Ficha técnica (panel): tipo y aviso de controlado, uso en recetas (total, 90 días, última vez), pautas más usadas (copiar),
      pacientes recientes (abren su expediente en Recetas), posología sugerida con «Completar posología», datos del producto,
      indicaciones, contraindicaciones y reacciones adversas; Recetar, Editar, Desactivar/Reactivar.
- [x] Nuevo / editar: aviso de duplicado mientras se escribe (con «Reactivar» si estaba desactivado), vista «Así saldrá en la receta»,
      completitud de la ficha, controlado ⇒ siempre con receta, pregunta antes de cerrar con cambios. La API bloquea duplicados (409).
- [x] Recetar: `/recetas?nueva=receta&med=ID` abre la receta con el medicamento y su posología (docmed-1b).
- [x] Importar Excel/CSV: plantilla, arrastrar, vista previa (nuevos, a actualizar, ya existen, errores y muestra de 10), saltar o actualizar
      existentes, activar importados; se guarda TODO o NADA (transacción). Encabezado en las primeras 15 filas, alias en español e inglés,
      CSV con «;» o «,», BOM y Windows-1252, repetidos dentro del archivo.
- [x] Descargar Excel igual al del CRM (título, nota, encabezados verdes, cebra, filtro, paneles fijos): activos, todo (con desactivados) y plantilla.
- [x] Bitácora: crear, editar, desactivar (`eliminar`), reactivar, importar.
- Mejora: el Excel se arma y se lee en el navegador (sin subir el archivo al servidor); el servidor solo recibe las filas y valida todo.

## Ajustes (pedido de Carlos, nov. 2026)
- Tabla **full responsive** según el ancho de su contenedor (container queries): completa en pantallas anchas, sin Presentación y
  Categoría si se estrecha, y **tarjetas** (en rejilla) cuando no cabe, con el menú lateral abierto o cerrado. Sin desborde horizontal
  probado en 1920/1440/1280/1024/820/390 px.
