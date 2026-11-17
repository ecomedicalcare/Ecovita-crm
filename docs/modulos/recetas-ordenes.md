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
- [x] Selección: imprimir juntos y mover a la papelera (con «Deshacer»). Papelera de 90 días con restaurar.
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

## docmed-1b (siguiente)
- [ ] Enviar al paciente (correo con PDF, WhatsApp, SMS; doble confirmación de recetas; historial de envíos).
- [ ] ZIP masivo de PDF y recibo (`indicaciones-recibo.php`).
