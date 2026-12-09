# Empresas · Salud ocupacional (`empresas`)

## Origen en el CRM PHP
- **Pantalla:** `empresas.php` (lista y ficha `?modo=ver&id=`) · **acciones:** `empresas-actions.php` · contacto de RR. HH.
  `includes/empresas-contacto.php` · correo: `empresa-correo-actions.php`, `assets/js/empresa-correo.js`,
  `includes/empresa-correo-helpers.php` · **CSS:** `assets/css/components/empresas.css`, `empresa-correo.css`
- **Tablas:** `empresas`, `pacientes` (empresa_id), `evaluaciones_medicas`, `empresas_correos_log`, `plantillas_correo_empresa`
- **Permisos:** `puede_ver_empresas`; crear/editar/eliminar piden `puede_crear_empresas`, `puede_editar_empresas` y
  `puede_eliminar_empresas`, que **no existen en el catálogo** del CRM: en la práctica solo el superadmin. Igual en Ecognia.

## Destino en Ecognia
| Parte | Archivo(s) |
|---|---|
| Tipos y Zod | `packages/shared/src/empresas.ts` |
| Servicio | `apps/api/src/modulos/empresas/` — `acceso.ts`, `lista.ts` (filtro, orden, pulso), `ficha.ts`, `guardar.ts` |
| Endpoints | `GET/POST /api/empresas` · `GET/PUT /api/empresas/:id` (`?editar=1` = get_empresa) · `POST /api/empresas/:id/activo` · `POST /api/empresas/eliminar` |
| Pantalla | `apps/web/src/modulos/empresas/` — `PaginaEmpresas`, `Pulso`, `Tarjeta`, `FormEmpresa`, `acciones`, `ficha/PaginaFichaEmp` |
| Estilos | Tailwind + shadcn: `apps/web/src/modulos/empresas/clases.ts` (sin CSS propio; `empresas.css` se borró el 9-dic-2026) |
| Migración | `sql/pg/030-empresas-papelera.sql` (motivo de la papelera) |

## empresas-tw · Tailwind + shadcn y ficha en pestañas (9-dic-2026)
- [x] Lista: tarjetas de cifra con su mini gráfica, pestañas Todas / Activas / Inactivas con contador y el botón
  «Resumen» en su fila; panel Resumen propio (jornadas, semanas hechas y finalizadas, más evaluadas con logo, sectores).
- [x] Tarjeta de empresa, formulario, plantillas, papelera y logo editable con clases de Tailwind (`clases.ts`),
  `Switch` y `Checkbox` de shadcn. Sin `emp-*`.
- [x] Ficha en `PestanasGoo` (`?tab=`): Resumen (datos y contacto), Empleados (tabla del kit con buscador),
  Evaluaciones (filtro por estado), Reporte de salud (emitidos) y Correos (filtro por resultado). Cabecera con logo y
  cuatro tarjetas de cifra que llevan a su pestaña.
- [x] Pieza nueva del kit `Filas` / `Celda` (`kit/Filas.tsx`): la tabla de Órdenes con sus columnas en una prop.
- [x] Sin desborde de 240 a 1920 px, claro y oscuro.

## empresas-3 · Empleados, nómina y KPI de atención y salud (9-dic-2026)
- [x] Migración 088: `ocupacional.empleados` (vínculo con historial: alta, baja, cambio de empresa; cargo, área, puesto de
  riesgo, ingreso, tipo de examen), `ocupacional.importaciones` (lotes) y `ocupacional.tipos_examen` (sembrados).
  La ficha del paciente sigue mandando: un disparador copia su empresa, cargo y área al empleado.
- [x] Pestaña Empleados: fichas por estado con conteo (sin evaluar, citado, en proceso, vigente, por vencer, vencido),
  puesto de riesgo, área, cargo y búsqueda; tabla del kit con cargo y área, estado, aptitud y vigencia (sin datos
  clínicos), paginada. Acciones: nueva evaluación, ver la última, ficha del paciente, editar datos laborales, «ya no
  labora» y volver a darle de alta. «Ver los que ya no laboran».
- [x] Importar la nómina (.xlsx o .csv): plantilla, emparejar columnas (se recuerda por empresa), vista previa (rojo lo que
  falla, ámbar lo dudoso), emparejamiento por cédula o pasaporte sin duplicar pacientes, pasar los de otra empresa solo
  si se pide, «ya no labora» a los que faltan si se pide. Lote con bitácora y **deshacer** (quita los pacientes creados
  si no tienen nada clínico, devuelve los vinculados a su empresa anterior y reactiva las bajas).
- [x] Resumen: Atención (activos, atendidos en 12 meses, sin evaluación vigente, al día %), aptitud del grupo y vigencias
  vencidas o por vencer en 30 y 60 días.
- API: `GET/POST /api/empresas/:id/empleados/{listar,lotes,previa,importar,deshacer,editar,baja,alta}`. Ver pide ver
  pacientes; cambiar pide editar empresas.

## empresas-4 · Jornadas (9-dic-2026)
- [x] Migración 089: `ocupacional.jornadas` (fecha, hora, minutos por turno, en la clínica o en la empresa con su
  dirección, servicio, médico, tipo de examen, estado programada/cerrada/anulada) y `ocupacional.jornada_empleados`
  (cada empleado con su cita y su evaluación).
- [x] En Empleados se eligen empleados (casilla por fila y «elegir toda la página»; la selección se mantiene al paginar)
  y «Agendar jornada»: una cita por empleado, consecutivas, con varios a la vez si se pide; a costo 0 (la paga la
  empresa, se factura en empresas-6). Si el médico ya tiene citas a esas horas (o está fuera de su horario, en la
  clínica) no se crea nada y se listan los choques; «Agendar de todos modos» pide «Agendar sobrecupo». Todo o nada.
- [x] Evaluaciones «solicitadas» en lote: ligadas a su cita, con el motivo (pre-empleo / periódico / otro) y los datos
  laborales (empresa, puesto, área) ya llenos. Completar la cita en la Agenda no la duplica.
- [x] Pestaña Jornadas: tabla del kit con lugar, servicio y médico, avance (atendidos y firmadas) y estado; detalle por
  empleado (hora, si vino, evaluación y aptitud); certificados firmados en ZIP y envío a la empresa (filtro `jornada`
  en Evaluaciones); ver el día en la Agenda; cerrar; anular con motivo (cancela las citas no atendidas y anula las
  evaluaciones sin llenar; lo atendido no se toca). Todo a la bitácora.
- Pieza del kit: `Filas` con `seleccion` y `Marca` (columna de casillas como Evaluaciones).
- API: `GET /api/empresas/:id/jornadas/{listar,detalle}` (ver citas y pacientes) · `POST crear` (crear citas; crear
  evaluaciones si se piden) · `cerrar` (editar citas) · `anular` (cancelar citas).

## empresas-5 · Tarifario y cotización (9-dic-2026)
- [x] Migración 090: `ocupacional.tarifario` (servicio del catálogo, tipo de examen o todos, «desde» N empleados para el
  precio por volumen, precio pactado, notas) y en `ventas.documentos` la aceptación del cliente (`aceptada_en`,
  `aceptada_nombre`, `aceptada_documento`, `aceptada_ip`). En Ventas el estado «aceptada» sigue siendo «convertida en factura».
- [x] Pestaña Finanzas (ver facturas): tarifario en la tabla del kit con el precio del catálogo al lado; agregar,
  cambiar y quitar precios (crear facturas), sin repetir servicio · examen · desde.
- [x] Nueva cotización: se eligen servicios del tarifario y para cuántos empleados (por defecto los activos); el precio
  por volumen se ve al instante y el servidor lo recalcula (el pactado para ese examen, si no el del servicio, si no el
  del catálogo). Se guarda como cotización de Ventas a nombre del contacto de la empresa (se crea o se enlaza solo) y se
  abre en Ventas: PDF, envío por correo con el enlace y «convertir en factura» ya existían.
- [x] Lista de cotizaciones de la empresa: abierta, aceptada (quién y cuándo), facturada, vencida o anulada; copiar el enlace.
- [x] Aceptación pública en `/validar/factura?token=`: nombre, cédula o pasaporte y «Acepto»; solo abierta, vigente y una
  vez; 10 intentos cada 10 minutos por IP; a la bitácora. Ventas muestra «Aceptó el cliente».
- API: `GET /api/empresas/:id/finanzas/ver` · `POST tarifa`, `quitar_tarifa`, `cotizar` · `POST /api/publico/factura` (aceptar).

## empresas-6 · Factura, cobro y estado de cuenta (9-dic-2026)
- [x] Migración 093: cada empleado de una jornada guarda la factura que lo cobró (`jornada_empleados.factura_id`); si esa
  factura se borra o se anula, vuelve a quedar por facturar. La empresa guarda la fecha del último recordatorio de cobro.
- [x] «Facturar (N)» en Finanzas (crear facturas): por una jornada o por un mes. Junta a los empleados atendidos que aún no se
  facturaron (evaluación empezada o cita completada), una línea por servicio · tipo de examen, con el precio del
  tarifario y el volumen de esa factura (`armarLineas`, el mismo cálculo que la cotización). Lleva la orden de compra del
  cliente y queda en borrador en Ventas. Al emitir, Ventas toma el comprobante del contacto (crédito fiscal con RNC, e-CF si está
  activo). Si dos personas facturan a la vez, el segundo borrador se descarta y se avisa.
- [x] Lista de facturas de la empresa: NCF, empleados, vence, total, saldo y estado (borrador, por cobrar, parcial, pagada,
  vencida, anulada). Anexo por empleado en CSV que abre Excel (jornada, empleado, documento, cargo, servicio, precio), que
  queda en la bitácora. Cobrar, recibo, PDF y envío se hacen en la factura de Ventas.
- [x] «Estado de cuenta» abre el de Contactos (imprimir y CSV). «Recordar el cobro» manda un correo con el saldo, lo vencido
  y las facturas abiertas ({detalle}); el mensaje se edita antes de enviar. Límite de 30 por hora y queda en la bitácora.
- [x] Indicadores de dinero en Finanzas y en el Resumen: facturado en el año y en el mes, cobrado en el año, promedio por empleado,
  por cobrar por antigüedad (sin vencer, 1–30, 31–60, más de 60 días), atendidos sin facturar y cotizaciones abiertas con la tasa
  de aceptación.
- **Pendiente de Carlos:**
  - retenciones en el cobro (ISR o ITBIS que retiene la empresa): tocan la Contabilidad, así que se proponen en Finanzas;
  - margen por jornada: espera a que la jornada descuente sus insumos del Inventario.

## empresas-7a · Portal de la empresa (9-dic-2026)
- [x] Migración 094: cuentas del portal (`ocupacional.portal_usuarios`), enlaces y sesiones (`portal_tokens`, solo el hash)
  y nóminas recibidas (`nominas_recibidas`).
- [x] Decisión de Carlos: entrar con un enlace de un solo uso al correo (15 min), sin contraseña; sesión de 12 h en una cookie
  httpOnly propia (`/api/portal`). Las cuentas son aparte de los usuarios del CRM y nunca tienen permisos del CRM.
  «Entrar» responde siempre igual (no revela si el correo existe), con límite por red y por cuenta.
- [x] Ficha › Resumen: tarjeta «Portal de la empresa» (quien edita empresas): dar acceso (envía el enlace), reenviar el
  enlace, desactivar/activar (cierra sus sesiones) y quitar. Un correo, una cuenta.
- [x] Portal `/portal` (fuera del marco, fondo Ecognia): Empleados con estado, aptitud, restricciones y vigencia (nunca datos
  clínicos, §9) y el certificado de aptitud del último examen firmado (mismo documento del CRM; no se entrega si está
  retenido por cobro); Cotizaciones y facturas con su página pública (ver, descargar y aceptar) y el saldo por tramos;
  Nómina: subir el Excel con la plantilla y las columnas de siempre, y ver lo enviado.
- [x] Decisión de Carlos: la nómina enviada queda «por revisar». En Empleados sale el aviso: «Revisar y aplicar» abre la
  vista previa de la importación (nuevos, cambios, bajas) y al importar queda aplicada; o «Descartar». Nada cambia en
  Pacientes sin ese paso.
- [x] Bitácora: entrar, enlace, certificado descargado, nómina enviada, aplicada o descartada, y cada cambio de cuenta.
- Eco en la ficha (resumen ejecutivo, riesgos del grupo, borradores de cotización y de cobro) pasa a `docs/plan-asistente-ia.md`
  §5 «Eco en Empresas» (Carlos, 9-dic-2026): se hace cuando exista el asistente. Con esto el plan de Empresas queda completo.

## Lista de paridad
### empresas-1 (hecha)
- [x] Pulso: registradas, activas/inactivas/sin correo (filtran al tocarlas), empleados vinculados, barras de 12 semanas,
  90 días y finalizadas, top 5 más evaluadas en 90 días.
- [x] Filtros en la dirección: búsqueda (nombre, comercial, RNC sin guiones; atajo «/»), sector, estado, correo, orden
  (nombre, más evaluaciones, más empleados, recientes), «Limpiar»; 12 por página con la paginación del kit.
- [x] Tarjetas: logo o iniciales con color estable, sector, RNC, inactiva, vinculados, evaluaciones, cobertura (anillo),
  contacto, correo o «Sin correo», última evaluación, interruptor Activa, ver, editar, enviar y menú ⋯.
- [x] Menú ⋯: ver ficha, ver sus evaluaciones (`/evaluacion_medica?empresa=`), reporte de salud, enviar, editar,
  activar/desactivar, mover a la papelera.
- [x] `crear_empresa` / `editar_empresa` / `get_empresa`: modal con datos generales, contacto de la empresa y de RR. HH.,
  dirección y notas; correos válidos (varios con coma) y RNC con aviso de repetido. Ctrl + Enter guarda.
- [x] `toggle_activo_empresa` (pide confirmación al desactivar).
- [x] `eliminar_empresa` (con motivo), `eliminar_masivo_empresas` (selección) y `eliminar_todo_empresas` (todo el filtro,
  todas las páginas, con el mismo WHERE de la lista); bitácora en cada una.
- [x] Ficha: cabecera con indicadores (vinculados, evaluaciones con finalizadas/borradores, cobertura, última), datos y
  RR. HH. (correos y teléfonos con enlace), empleados vinculados con buscador (ahora con **cargo y área**), últimas 30
  evaluaciones (abren la evaluación en Ecognia) y los correos enviados a la empresa.
- [x] «Enviar evaluaciones»: el envío a empresas de Evaluación médica (evaluacion-3) con el filtro de esa empresa.
- [x] Celular / tablet / escritorio · claro / oscuro (sin desborde a 240 y 375 px).

### empresas-2 (hecha, 21-nov-2026)
- [x] **Plantillas de correo a empresas** (cabecera ⋯ › «Plantillas de correo», permiso `puede_cfg_notificaciones` como en
  Configuraciones › Notificaciones del CRM): lista con la predeterminada primero, nueva/editar (nombre, asunto, mensaje con
  `{variables}`, adjuntar Reporte de salud y/o evaluaciones, predeterminada, activa), hacer predeterminada, eliminar
  (papelera lógica) y «Enviar prueba» al correo de la clínica con datos de ejemplo. Las usan Empresas, el Reporte de salud
  y Evaluación › Enviar a empresas.
- [x] **Adjuntar el Reporte de salud**: en la ficha, «Reportes emitidos» de la empresa con descargar, enviar (PDF adjunto,
  plantilla) y anular (reporte-salud-2, M10).
- [x] **Logo de la empresa** subido a Ecognia (en la ficha, tocar el logo; se achica a 256 px PNG en el navegador; carpeta
  privada `empresas/logos`, se entrega incrustado). Los logos del CRM se siguen mostrando con `urlCrm` mientras convivan.
- [x] **Papelera de empresas** (⋯ › «Papelera de empresas», superadmin): eliminadas con fecha, quién y motivo; restaurar
  una o varias (en la bitácora).
## Corregido respecto al CRM
- La búsqueda por RNC ignora guiones y espacios; la búsqueda por nombre ignora tildes.
- El motivo de la papelera se guarda en la empresa (`motivo_borrado`), no solo en la bitácora.
- Desactivar pide confirmación (el CRM lo hacía con un solo clic).
