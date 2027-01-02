# Recetas y Órdenes (indicaciones.php → /recetas y /ordenes)

Fuente: `indicaciones.php`, `indicaciones-actions.php`, `indicaciones-pdf.php`, `validar-indicacion.php`, `includes/indicaciones_helpers.php`,
`assets/js/indicaciones.js`. Tablas PG: `documentos.indicaciones`, `documentos.indicacion_medicamentos`, `documentos.indicacion_plantillas`,
`documentos.medicamentos` (el Vademécum). Permisos: `puede_ver/crear/editar/imprimir/eliminar/restaurar_indicaciones`, `puede_ver_papelera_indicaciones`.

## docmed-1a (esta ronda)
- [x] Dos pantallas según el plan: **Recetas** (receta, general, reposo, dieta y tipos propios) y **Órdenes** (estudios de imagen, laboratorio,
      referimientos) con `?pestana=estudios|laboratorio|referimientos` y las redirecciones de `/indicaciones?tipo=…`.
- [x] Prefijos aprobados por Carlos: **REC** receta, **OES** orden de estudio, **OLB** laboratorio, **REF** referimiento (REP, DIE, IM igual).
      Los documentos viejos conservan su número (LAB, IMG, INT, IM-MIG…). Número PREFIJO-AAAA-NNNN por prefijo y año, contando la papelera.
- [x] Pulso en vivo (30 s): emitidos del mes por tipo, hoy / 7 días / pacientes / controlados, serie de 30 días por tipo, vigencia de 120 días, más recetados.
- [x] Vista Documentos y Pacientes; filtros: búsqueda (con «/»), tipo, médico, vigencia (vigentes, ≤ 5 días, vencidas, anuladas), fechas; paginación de 10.
- [x] Selección: imprimir juntos y mover a la papelera (con «Deshacer»). Se restaura en la Papelera general, pestaña Recetas y órdenes (pap-5).
- [x] Expediente del paciente (panel): datos, ARS, conteos por tipo, tarjetas con líneas o medicamentos, vigencia y acciones; «Nueva receta / orden» con el paciente puesto.
- [x] Emitir: varios documentos a la vez (uno por pestaña con contenido + la receta), chips de la plantilla, «Plantilla completa», «Limpiar»,
      «Instrucciones de siempre», diagnóstico (pregunta si falta cuando Configuraciones lo pide), signos vitales opcionales, contador por pestaña,
      resumen «Se emitirán N PDF». Receta: Vademécum con posología sugerida, «Escribir a mano», atajos de frecuencia y duración, subir/bajar/quitar,
      dosis + frecuencia + duración obligatorias (marca los campos), aviso y confirmación de controlados, máximo de Configuraciones.
- [x] Editar (no anuladas), Repetir con la fecha de hoy, Anular (motivo), Papelera — cada acción con su permiso y en la bitácora.
- [x] **PDF igual al del CRM**: el mismo HTML de `indicaciones-pdf.php` (membrete, líneas del paciente, símbolo Rx/Tx/Lx…, viñetas o signatura,
      vigencia, firma, sello del médico (circular o rectangular), sello del centro, QR, contactos, marca de agua, ANULADA, papel carta / media / A5).
      Se abre listo para imprimir o «Guardar como PDF»; varios documentos salen en hojas seguidas. Cuenta las impresiones.
- [x] Validación pública del QR: `/validar/indicacion?token=…` (válido / anulado / vencido, datos, medicamentos y, si sigue vigente, el documento).
- Corrección: el Vademécum es `medicamentos` (migración **017** corrige la llave; hasta aplicarla, la receta se guarda sin el enlace al Vademécum).
- Mejora: el número se reserva con candado (dos médicos a la vez no repiten). El QR se genera aquí (antes salía de un servicio externo).

## docmed-1b (esta ronda)
Fuentes: `includes/indicaciones_envio.php`, `indicaciones-recibo.php`, `indicaciones-pdf-masivo.php`, el bloque de enlaces de
`indicaciones.php` y `Im.Envio` / `Visor` de `assets/js/indicaciones.js`.
- [x] **Versiones anteriores** (1-ene-2027, auditoría de seguridad): al corregir un documento se guarda entero como estaba; se lee desde el
      visor. Guardar sin cambios no crea otra versión, y una guardada no se cambia ni se borra (migración 192).
- [x] **Enviar al paciente** (botón ✈ en cada fila, en el expediente y en el menú ⋯): correo con el **PDF adjunto** (mismo diseño) y
      el enlace, WhatsApp (API si está configurada; si no, abre WhatsApp con el mensaje listo) y SMS (Twilio; si no, la app de
      mensajes). Vista previa del mensaje tal como llega (correo con asunto y adjunto, burbuja de WhatsApp en negrita, SMS con
      caracteres y partes), destino editable, teléfono del **tutor** si es menor, bloqueo si está anulado o vencido.
- [x] **Doble confirmación de recetas** (aviso con los medicamentos y controlados + casilla «Verifiqué que … es del paciente»); la API
      también la exige (409) como el CRM.
- [x] Historial: «Envíos anteriores» (últimos 6, con quién y errores) y en la lista/expediente «Enviado por … · hace …» (punto verde).
- [x] Copiar enlace de descarga, Verificación (QR) y **Recibo QR** (térmico 80/58 mm, igual a `indicaciones-recibo.php`: centro,
      «No es comprobante de pago», timbre, paciente, documento, vigencia, emitidos juntos, QR grande, código y estado).
- [x] **ZIP masivo**: de la selección, de los documentos filtrados (menú ⋯; sin anuladas, máximo 200) y «Todo en ZIP» del expediente;
      un PDF por documento `Nombre_Apellido_IM_NUMERO_AAAAMMDD.pdf` + `_manifiesto.txt` (+ `_errores.txt`), con progreso y Cancelar.
      Queda en la bitácora (`exportar_zip`).
- [x] **Visor del PDF** (modal grande): chips para pasar entre los emitidos juntos, Imprimir, Descargar (PDF real), Enviar y abrir en
      otra pestaña; en celular la hoja se ve a escala. Tras emitir, «Ver los PDF» abre el visor.
- [x] **Enlaces de indicaciones.php**: `?modo=ver&id` (expediente; si es una orden, va a Órdenes), `?nueva=receta|1&pid` (paciente
      puesto), `?med=ID` (Recetar desde el Vademécum), `?hc_consulta=ID` (diagnóstico + medicamentos de la consulta) y `?hc=HC`
      (medicación activa). Historia clínica (Hero, Consultas, Medicación y Documentos) ya abre Recetas/Órdenes de Ecognia, no el CRM.
- [x] El enlace de descarga del mensaje (`/validar/indicacion?token=…&descargar=1`) abre el documento listo para guardar o imprimir
      (solo si sigue vigente y no está anulado).
- Mejora: el PDF del correo y del ZIP se arma con el mismo HTML de la hoja (antes mPDF aparte); las imágenes del CRM pasan por la API
  (`/api/docmed/archivo`, solo `images/` y `uploads/`, con sesión). El contador de impresiones sube al imprimir o descargar desde el
  visor (en el CRM subía con solo mirar).
- Las plantillas `im_envio_*` y `im_recibo_*` se editan en **Plantillas** (`/plantillas`, plantillas-1). Para los enlaces del correo, `APP_URL` debe ser la dirección pública de Ecognia.

## Ajustes (pedido de Carlos, nov. 2026)
- Las plantillas propias tienen **«Va en»** (Recetas u Órdenes y referimientos) en Plantillas; la migración `020-plantillas-ambito.sql`
  pasa a Órdenes las que ya existían de **Esquema de vacunación** y **Pruebas toxicológicas**.
- Pestañas del modal de emitir **centradas** (`ck-goo--centro` del kit); si no caben, se desplazan con las flechas izquierda/derecha.
- Columna **Acciones** con su título en la tabla.
- La tabla se adapta al **ancho de su contenedor** (container queries), no al de la ventana: con el menú lateral abierto o cerrado,
  pasa a **lista de tarjetas** cuando no cabe (con «Seleccionar página» arriba).

## doc-3 · Diseño de la hoja con el motor (Carlos, 18-dic-2026)
- [x] La hoja (imprimir, visor, PDF, correo, ZIP y validación pública) sale con el diseño con el que se emitió el documento
      (`plantilla_id`, migración 129); sin diseño guardado, con la hoja de siempre. Se edita en Plantillas › Diseño de la hoja.
- [x] Las piezas son las mismas de la hoja de siempre (`pdf/cuerpo.ts` › `partesCuerpo`, `pdf/hoja.ts` › `partesPie`); el diseño
      decide dónde va cada una. Marca de agua y «ANULADA» en cada hoja como siempre (`docmed/diseno/receta.ts`).

## con-4 · Emitir desde el Consultorio (Carlos, 25-dic-2026)
- [x] La ventana de emitir se abre dentro de la consulta y el documento queda ligado a ella (`consulta_id`).
- [x] Recetar un medicamento activo reemplaza al anterior en la ficha, con el motivo «Cambio de medicamento».

## twm-docmed-emitir · La ventana con el kit (25-dic-2026)
- [x] Mismas funciones: paciente, médico, fecha, diagnóstico, signos, Vademécum o escrito a mano, atajos, orden, fichas de
      la plantilla y emitir (e imprimir desde la consulta).
- [x] Cada dato que falta se marca en su campo y el foco va al primero; tocar la caja del paciente ya no lo quita.
- [x] Pruebas: `e2e/flujos/53-ventanas-receta-certificado.spec.ts` y `apps/web/test/twm-emitir-estado.test.ts`.

## Parte B · Recetas y Órdenes M0 a M7 (26-dic-2026)
Hilo «Pasar Documentos clínicos por las 8 fases» (primera sección del módulo 9), rama `claude/project-thread-e2c9c4`. Sin
cambios en la API ni en los permisos.
- **M0 · Línea base.** Capturas de antes en `/mnt/project-files/docmed-m0/`; `tools/auditoria/sembrar-demo.mjs` siembra
  recetas, reposos, órdenes de imagen y laboratorio y referimientos ficticios.
- **M1 · Estructura y piezas.** Borradas `docmed.css`, `envio/envio.css` y `visor/visor.css` (CSS viejo 9 128 → 8 923).
  Cabecera, pestañas por tipo, cifras con su «Resumen», filtros y la `Tabla` del kit (Fila, Marca, CeldaPrincipal,
  Celda, CeldaAcciones). Lo propio va en `estilos/tokens-docmed.css` (letra del símbolo Tx, colores de las burbujas de
  WhatsApp, anillo de vigencia y alto del visor) y en `docmed/clases.ts`. El módulo sale del CSS inicial (`@source not`) y
  carga `modulos-propios.css` (también la validación pública). El acento es el de Personalizar (antes fijo rosa o índigo).
  Kit: `PestanasGoo` acepta `centro` (pestañas del modal de emitir centradas, como pidió Carlos).
- **M2 · Gráficas.** Documentos por día y tipo (30 días) con `GraficaBarras` apilada, 2D · 3D y burbuja; vigencia y
  medicamentos más recetados con `ListaBarras` (la vigencia filtra la lista).
- **M3 · Formularios.** Filtros con `Seleccion` y `Fecha` del kit; la ventana de emitir ya estaba con el kit (twm-docmed-emitir).
- **M4 · Rendimiento.** Carga con el esqueleto del kit; la lista mantiene los datos al paginar o filtrar.
- **M5 · Textos.** «Vencen ≤ 5 días» pasa a «Vencen en 5 días o menos»; cada botón de fila dice de qué documento es; vacío
  con filtros ofrece «Quitar filtros».
- **M6 · Responsive y oscuro.** Sin desborde ni errores de consola en 1440 y 390 px, claro y oscuro; saltos ≤ 0,023.
  Capturas en `/mnt/project-files/docmed-cierre/`.
- **M7 · Cierre.** `guardian-espaciado`: 10 ajustes (campo del envío y pestañas del visor a 48 px en táctil, relleno igual
  en los 4 lados, franja de color sin descuadrar la tarjeta, grupos a 8 px, insignia de vigencia que baja en celular).
  `probador-botones`: 108 controles probados en /recetas y /ordenes, 0 fallas; se corrigieron sus 3 mejoras: los
  contadores de cada tipo cuentan lo mismo que «Todos» (total, no solo el mes), «Vigentes» filtra igual que su barra del
  Resumen (vence después de 5 días) y el ZIP se llama `Recetas_…` u `Ordenes_…`.
