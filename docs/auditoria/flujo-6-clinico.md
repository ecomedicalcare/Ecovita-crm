# Auditoría flu-6 · Clínico ligado al dinero (con fin-13 «Factura primero»)

> **Nota (7-dic):** `asesor-legal` (`docs/legal/fin-13-retencion-por-pago.md`) recomienda que la barrera **nunca bloquee la firma**,
> ni en urgencias: solo la entrega al paciente. La matriz D1 de §4 queda pendiente de Carlos con esa corrección.

> Ronda flu-6 de `docs/plan-auditoria-flujos.md`, junto con fin-13 (`docs/plan-finanzas.md` §4, decisiones de Carlos del
> 7-dic-2026). La hizo el agente `auditor-flujos` (solo lectura) el 7-dic-2026 sobre `claude/upbeat-ride-gb67if`, que en
> código es igual a `main`.
> - **Base local:** `ecodev` no estaba levantada (conexión rechazada en el puerto 5432). Las consultas C80–C93 están escritas
>   y falta correrlas. C88–C93 dependen de la migración 081.
> - **Alcance:** cómo nace hoy cada servicio clínico, dónde se firma y se entrega, cómo se sabe si está cobrado, qué pasa al
>   anular y el diseño listo para construir fin-13.
> - **Sin CRM PHP:** no se leyó como referencia, por la regla del 7-dic.

## 1. Flujo actual (pantalla → API → transacción → tablas)

**A. Agenda › Completar (sin cobrar)**
1. `web/modulos/agenda/acciones.ts:79-86`: el modal «Completar sin cobrar / Cobrar y completar». Después, `enviar('estado')`
   en `:88`.
2. `app/api/agenda/[accion]/route.ts:79` → `agenda/escribir.ts:20` `cambiarEstado` (`puede_cambiar_estado`), en una
   transacción con `FOR UPDATE` de la cita (`:26`). La transacción hace el UPDATE del estado (`:39`), el historial y
   `sincronizarReclamo` de la ARS (`:41`).
3. Después del commit:
   - `pacsDesdeCita` (`:49`): crea `pacs.estudios` «solicitado», **sin factura**;
   - `evaluacionDesdeCita` (`:51`): crea `clinico.evaluaciones` «solicitada»;
   - consumo de insumos (`:53`).

**B. Agenda › Cobrar (con o sin «Emitir factura»)**
1. `web/modulos/agenda/cobro/ModalCobro.tsx:105-108` (`facturar: conFactura && facturar`) → `route.ts:89` →
   `agenda/cobros.ts:65` `cobrar`.
2. El cobro es un UPDATE condicionado dentro de una transacción (`:82-89`): pago en el turno y ficha.
3. Si es «Cobrar y completar», corre `realizarCita` (`:109`) **antes** de la factura. Ahí nacen PACS y la evaluación.
4. Después va `facturarCita` (`:115`, `ventas/desdeCita.ts:34`): `guardarVenta` → `emitirVenta` → `cobrarVenta`. Si falla,
   `marcarFactura` deja la cita «Por revisar» (`:116`), pero **PACS ya existe sin factura**.
5. «Facturar» es opcional: `desdeCita.ts:23` dice «puedes cobrar sin factura», y el valor por defecto viene de
   `agenda_factura_auto` (`cobros.ts:33`).

**C. Ventas y POS › Emitir**
1. `ventas/emitir.ts:38` `emitirVenta` (`puede_crear_facturas`), en una transacción con `FOR UPDATE` del documento (`:44`).
   Dentro de la transacción toma el NCF, crea la cita con `citaDeVenta` (`:65`, `ventas/citaVenta.ts:22`; un
   `cita_estudio` por línea con `requiere_cita`, `:32-34` y `:76-78`) y hace el asiento.
2. Después del commit: `realizarCita` (`:74-77`) → `agenda/realizar.ts:11`, que llama a `pacsDesdeCita` y
   `evaluacionDesdeCita`.
3. La factura de una empresa con «paciente atendido» sigue el mismo camino (`citaVenta.ts:24`).

**D. Vincular el paciente a una cita completada**
- `pacientes/guardar.ts:98-99` y `pacientes/extra.ts:51-52` llaman a `pacsDesdeCita` y `evaluacionDesdeCita`, haya
  factura o no.

**E. Creación directa, sin cita ni factura**
- PACS «Nuevo estudio»: `web/modulos/pacs/nuevo/PaginaNuevo.tsx:32` → `pacs/estudio/crear.ts:13` (`puede_crear_pacs`).
- Evaluación nueva: `evaluaciones/guardar.ts:42`, con `id=0` en `:70` y `:87-91` (`puede_crear_evaluaciones`).
- Certificado: `certificados/escribir.ts:30` (`puede_crear_certificados`). Nace `activo`, o sea firmado, en `:58-61`.
- Consulta de Historia clínica: `historia/consulta-escribir.ts:28`, con `cita_id` opcional en `:79`.
- Nota de evolución: `notas/guardar.ts:24`, que cuelga de una evaluación o de una consulta.
- **Laboratorio:** no hay módulo ni tabla.

**F. Informe, firma y entrega**
- PACS:
  - borrador o firma: `web/modulos/pacs/api.ts:30` → `pacs/informe/guardar.ts:18` (`finalizar` en `:53-60`, con
    `puede_informar_pacs`);
  - PDF final: lo arma el navegador con `pdf_ctx` (`web/modulos/pacs/pdf/archivo.ts:16` → `pacs/informe/pdf.ts:43`);
  - envío: `pacs/envios/enviar.ts:31` → `entregar` (`:24-28`).
- Evaluación: la firma es `guardar` con `estado='finalizado'` (`evaluaciones/guardar.ts:77-82`). El PDF sale de
  `evaluaciones/pdf.ts:19` y los envíos de `evaluaciones/envios.ts`.
- Certificado: PDF en `certificados/detalle.ts:96` (rutas `pdf` y `pdfs`, `route.ts:38-39`) y envío en
  `certificados/envio.ts:20`.
- Nota: `notas/guardar.ts:59` `firmarNota` y `notas/pdf.ts:18`.

**G. Anulación y nota de crédito**
- `ventas/cobros.ts:112` `anularVenta` → `reabrirCitaPos` (`:145`, `ventas/posCita.ts:15`). **Solo actúa si
  `origen <> 'cita'`** (`posCita.ts:16-17`). Después, `revertirCitaVenta` y `revertirEstudiosCita`
  (`ventas/citaReverso.ts:11` y `:24-33`).
- La nota de crédito total (`ventas/notaCredito.ts:131`) va a `reabrirCitaDeNota` (`ventas/notaCita.ts:15`, `:33`).
- La nota parcial no toca nada clínico.

## 2. Invariantes

| # | Estado | Evidencia |
|---|---|---|
| I1 una línea = una orden | **rompe** | No hay `factura_linea_id`. `pacs.ts:26` deduplica por (cita, ítem): dos líneas del mismo ítem dan un estudio. `cantidad` se ignora. `evaluaciones_cita_unica` (`028:14`) permite una sola por cita. PACS no tiene índice único, solo candado (H3, H6). |
| I2 | no aplica | Las órdenes no mueven dinero. El cobro de la ARS y el del paciente ya están separados (C74–C75). |
| I3 | no aplica | Las órdenes no llevan asiento. |
| I4 | a medias | Una cortesía en 0 no se puede emitir (`emitir.ts:47`). Hay que decidir si lleva NCF (H9). |
| I5 anular revierte todo | **rompe** | La factura de la Agenda no revierte lo clínico (H4). Reabrir PACS revive el estudio y la evaluación en borrador sigue viva (H5). La nota parcial no toca nada (H11). |
| I6 | a medias | `codigoNuevo` toma el año de la hora del servidor, no de Santo Domingo (H17). PACS sí usa la hora local (`numero.ts:9`). |
| I7 | cumple | Fuera del alcance de esta ronda (consumo idempotente, flu-3). |
| I8 permisos y bitácora | a medias | Se envía con permiso de «ver» y se marca «entregado» sin registro (H10). Las órdenes automáticas sí dejan bitácora. |
| I9 nada a medias | **rompe** | Las órdenes nacen después del commit y los errores se tragan (H7). En la Agenda, PACS nace antes de la factura (B.3). |
| I10 | cumple | Los montos usan `redondear2`. |

**Concurrencia:**
- La evaluación tiene candado e índice único. PACS tiene candado (`pacs.ts:25`) pero no índice único.
- La firma del informe tiene candado por estudio (`guardar.ts:28`).
- El envío de PACS no es idempotente: un doble clic manda dos correos y deja dos filas en `pacs.entregas`.

## 3. Hallazgos

| # | Sev. | Hallazgo | Evidencia | Escenario que falla | Arreglo propuesto | Carlos | Estado |
|---|---|---|---|---|---|---|---|
| H1 | Alta | El servicio clínico nace de la cita completada, no de la factura | `escribir.ts:49-51`, `acciones.ts:79-86`, `cobros.ts:109` antes de `:115`, `desdeCita.ts:23` | Recepción usa «Completar sin cobrar» en una eco: el estudio queda «solicitado» y el médico lo informa y lo entrega sin que exista factura | 13b: la orden nace solo de la línea de la factura (o de la ARS, o de una urgencia con permiso). Completar ya no crea PACS ni la evaluación | **sí** (D2) | pendiente |
| H2 | Alta | Cinco puertas crean registros clínicos sin factura | `pacs/estudio/crear.ts:13`, `evaluaciones/guardar.ts:70,87`, `certificados/escribir.ts:30`, `historia/consulta-escribir.ts:28`, `pacientes/guardar.ts:98`, `pacientes/extra.ts:51` | Un médico crea en PACS un estudio manual de un paciente que no pagó, lo firma y lo envía | Cada puerta pide `orden_id` vigente. Sin orden, solo con `puede_atender_sin_factura`, motivo y bitácora (13e y 13g) | **sí** (D6, D7) | pendiente |
| H3 | Alta | No hay vínculo entre la orden y la línea de la factura, ni índice único | `pacs.estudios` sin `factura_*` (`012:57-92`); deduplicación en `pacs.ts:26`; `evaluaciones_cita_unica` | Factura con dos líneas «RX» (dos regiones): sale un solo estudio y la segunda línea no tiene orden | Tabla `clinico.ordenes` con índice único `(factura_linea_id, unidad)` y `orden_id` único en cada módulo (081) | **sí** (D5) | pendiente |
| H4 | Alta | Anular una factura de la Agenda no cancela PACS ni la evaluación | `posCita.ts:16-17` (`origen <> 'cita'`), `cobros.ts:144-145` | Cobrar y completar, luego anular la factura en Ventas: la cita sigue completada y PACS «solicitado» se puede firmar y entregar | 13c: la anulación anula las órdenes de **toda** factura (cualquier origen) dentro de la misma transacción | no | pendiente |
| H5 | Alta | Lo cancelado por la anulación se revive, y el borrador sobrevive | `pacs/estudio/estados.ts:48-61` (reabrir sin mirar la factura); `citaReverso.ts:28` (solo anula «solicitada») | Factura anulada: el técnico reabre el estudio cancelado y el médico lo firma. Evaluación en borrador con la factura anulada: se firma igual | Reabrir pide `estadoCobro ≠ anulado`. Anular la orden marca «anulada» toda evaluación sin firma (el borrador se conserva como dato) | no | pendiente |
| H16 | Alta | La verificación pública entrega el PDF y las imágenes sin mirar el cobro ni la retención | `pacs/informe/verificar.ts:66-86`, `evaluaciones/pdf.ts:72`, `certificados/validar.ts:28` | Con la entrega retenida por deuda, el paciente con el enlace del QR descarga el PDF | `docPublico` y `imagenPublica` piden `estadoCobro().entregar` o una entrega ya registrada | **sí** (D1) | pendiente |
| H6 | Media | Volver a facturar una cita revertida no recrea PACS ni la evaluación | `pacs.ts:26` cuenta los cancelados; `028:14` cuenta los anulados; `evaluaciones/guardar.ts:65` | POS cobra una cita existente, se anula (cita a pendiente, PACS cancelado, evaluación anulada) y se vuelve a cobrar en la Agenda: no hay estudio nuevo y la evaluación anulada no se puede editar | Con órdenes por línea, la factura nueva da órdenes nuevas. Mientras tanto, excluir lo cancelado o anulado del chequeo y del índice | no | pendiente |
| H7 | Media | Órdenes después del commit y errores tragados; el «Por revisar · estudios» de flu-4 no existe | `emitir.ts:73-77`, `pacs.ts:41-44`, `evaluacion.ts:33-36`; una transacción por línea en `pacs.ts:24` | Se cae el proceso tras el commit: queda una factura sin orden y nadie se entera | Crear las órdenes **dentro** de la transacción de `emitirVenta` (son INSERT baratos). C88 lo vigila | no | pendiente |
| H8 | Media | No hay «crédito aprobado» ni control de límite | `limite_credito` solo se edita (`maestros/contactosEscribir.ts:37,45`); `emitir.ts` no lo revisa | Cualquier factura emitida con saldo cuenta como «a crédito»; no se distingue empresa aprobada de deuda particular | `contactos.credito_aprobado` y control del límite al emitir (13f) | **sí** | pendiente |
| H9 | Media | La cortesía y la ARS al 100 % no pueden tener factura | `emitir.ts:47` (total > 0), `cobros.ts:85` (`costo_final > 0`), `desdeCita.ts:50`; `agenda/guardar.ts:94` (final = costo − cobertura) | Con «factura primero», una cortesía o un estudio cubierto al 100 % no tendría orden | Cortesía: factura en 0 con motivo, o documento interno. ARS: la orden nace de la autorización (`origen='ars'`) | **sí** (D3, D4) | pendiente |
| H10 | Media | Entregar con permiso de «ver»; «entregado» a mano sin registro | `evaluaciones/envios.ts:38,55,99,123`; `certificados/envio.ts:21`; `pacs/informe/pdf.ts:43` (entrada `puede_ver_pacs`); `pacs/estudio/estados.ts:20-31` | Un usuario solo de consulta envía el certificado de aptitud a la empresa, o marca un estudio «entregado» sin dejar fila en `pacs.entregas` | Pedir el permiso de entregar (D10) y la barrera. «Entregado» solo por `entregar()` | **sí** (D10) | pendiente |
| H11 | Media | La nota parcial no toca la orden; con informe firmado no se avisa al médico | `notaCredito.ts:131` (solo `todo`), `:138-139`; `citaReverso.ts:30-32` | Nota de crédito de la línea «TAC»: el estudio sigue «Pagado». Nota total con informe firmado: solo un texto «ya estaba realizado» | La nota anula la orden de su `linea_origen_id`. Con informe firmado: orden «facturación anulada», el informe queda y se avisa al médico (fin-13 punto 5) | no | pendiente |
| H12 | Baja | El certificado nace firmado: no hay borrador que adelantar | `certificados/escribir.ts:58-61` (`estado 'activo'`) | Con la barrera al firmar, no se podría preparar el certificado antes del pago | Estado `borrador` y «Emitir» con la barrera, o la barrera al crear | **sí** (D6) | pendiente |
| H13 | Baja | Editar los estudios de una cita completada no sincroniza PACS | `agenda/guardar.ts` reemplaza `cita_estudios`; `pacs.ts` no se vuelve a llamar | Se cambia «Eco abdominal» por «Eco pélvica»: queda el estudio viejo | Con órdenes por línea, los estudios los cambia la factura (nota y factura nueva) | no | pendiente |
| H14 | Baja | El laboratorio no existe como módulo | Sin tabla; solo textos en `docmed` | La orden «laboratorio» no tendría dónde trabajarse | `servicio_clinico='laboratorio'` reservado: la orden queda «solicitada» sin módulo hasta que exista | **sí** (D9) | pendiente |
| H15 | Info | Las decisiones del 7-dic sobre firmar se contradicen | `plan-finanzas.md` fin-13: el punto 3 dice «no firmar sin cobrar», la decisión de crédito dice «un particular que debe se firma y solo se retiene la entrega», urgencias dice «firma bloqueada» y además «un urgente o crítico nunca se retiene» | No se puede programar `estadoCobro` sin una sola regla | Matriz D1 (abajo) | **sí** (D1) | pendiente |
| H17 | Baja | El año del código de la evaluación sale con la hora del servidor | `evaluaciones/guardar.ts:21` `new Date().getFullYear()` | El 31-dic después de las 20:00 en RD sale `EVAL-2027-…` | Usar la fecha de Santo Domingo, como `pacs/estudio/numero.ts:9` | no | pendiente |

## 4. Cómo se sabe hoy si un servicio está «cobrado o cubierto», y la función propuesta

**Hoy no hay una sola respuesta.** La información está repartida así:
- **La factura** (`ventas.documentos`): `estado` (`emitida`, `parcial`, `pagada`, `anulada`) y el saldo
  `total − pagado − acreditado`. La factura de la cita se busca por `cita_id`, con el índice 055.
- **La cita** (`agenda.citas`): `pagado_at`, `monto_pagado` y `factura_pendiente`. El cobro de la Agenda sin factura
  también cuenta como «pagado».
- **La ARS:**
  - en la cita: `ars_id`, `ars_autorizacion`, `cobertura` y `ars_plan`;
  - en cada estudio: `cita_estudios.cobertura`;
  - el reclamo `finanzas.ars_reclamos` (único vigente por cita) con `estado`: por reclamar, reclamado, pagado o glosado;
  - al agendar, `exigeAutorizacion` exige el número si la tarifa lo pide (`agenda/guardar.ts:91`).
- **El crédito** (`finanzas.contactos`): `dias_credito` y `limite_credito`. El límite no se controla y no existe la
  aprobación.
- **La cortesía:** no existe (H9).

**Propuesta: `estadoCobro(ref: { orden?: number; linea?: number })`** en `apps/api/src/modulos/ventas/estadoCobro.ts`
(nuevo; solo lee y puede recibir la transacción).
- **Devuelve:** `{ estado, firmar, entregar, motivo, factura: { id, numero } | null, saldo }`.
- **`estado`** toma uno de estos valores: `pagado`, `cubierto_ars`, `credito`, `cortesia`, `pendiente`, `por_facturar`,
  `anulado`, `legado`.
- **Columnas que lee:**
  - `clinico.ordenes`: `origen`, `estado`, `por_facturar`, `urgente`, `factura_id`, `factura_linea_id`, `cita_id`,
    `cita_estudio_id`;
  - `ventas.documentos`: `estado`, `total`, `pagado`, `acreditado`, `contacto_id`, `cortesia_motivo` y `deleted_at`;
  - `ventas.lineas`: `total` de la línea y la suma de las notas con `linea_origen_id` (lo acreditado por línea);
  - `finanzas.contactos`: `credito_aprobado` y `limite_credito`, más el saldo vivo del contacto;
  - `agenda.citas` y `agenda.cita_estudios`: `ars_id`, `ars_autorizacion`, `cobertura`;
  - `finanzas.ars_reclamos`: `estado <> 'anulado'`;
  - la urgencia: `pacs.estudios.urgente` y `prioridad`, y el resultado crítico cuando exista.
- **Reglas, en orden:**
  1. La orden o su factura está anulada, o la línea está acreditada por completo: `anulado` (no se firma ni se entrega).
  2. La orden es anterior a la fecha de corte de fin-13: `legado` (no se bloquea, D8).
  3. Es una urgencia sin factura (`por_facturar`): según D1.
  4. El saldo de la factura es ≤ 0,005: `pagado`. Si la factura es una cortesía con motivo: `cortesia`.
  5. Tiene ARS con cobertura en la línea, reclamo vigente, autorización si hacía falta y la parte del paciente en 0:
     `cubierto_ars`.
  6. Factura a un contacto con `credito_aprobado` y saldo dentro del límite: `credito`.
  7. En cualquier otro caso: `pendiente` (un particular que debe).

**Matriz propuesta para D1** (concilia las decisiones del 7-dic):

| estado | firmar | entregar al paciente | al médico tratante |
|---|---|---|---|
| pagado, cubierto_ars, credito, cortesia, legado | sí | sí | sí |
| pendiente (particular que debe) | sí | **no** (aviso en Caja), salvo urgente o crítico | sí |
| por_facturar (urgencia sin factura) | **no**, salvo urgente o crítico (D1) | no, salvo urgente o crítico | sí |
| anulado | no | no | — |

## 5. Puntos que tiene que vigilar la barrera (API)

| Acción | Archivo:línea | Permiso hoy | Barrera |
|---|---|---|---|
| Firmar el informe PACS | `pacs/informe/guardar.ts:18` (rama `fin`, `:53`) | `puede_informar_pacs` | firmar |
| Reabrir un estudio cancelado | `pacs/estudio/estados.ts:48` | `puede_editar_pacs` | no anulado |
| Marcar «informado» o «entregado» a mano | `pacs/estudio/estados.ts:20` | `puede_editar_pacs` | entregar (o quitar «entregado» manual) |
| Enviar el informe PACS por correo o WhatsApp | `pacs/envios/enviar.ts:31` (`entregar`, `:24`) | `puede_informar_pacs` | entregar |
| PDF final de PACS (imprimir o descargar) | `pacs/informe/pdf.ts:43` (`pdf_ctx`); bitácora en `:75`; ZIP en `pacs/acciones.ts:99` | `puede_ver_pacs` | `modo=final`: entregar. La vista previa con marca de agua no |
| QR público de PACS (PDF e imágenes) | `pacs/informe/verificar.ts:66`, `:76` | público | entregar |
| Firmar la evaluación | `evaluaciones/guardar.ts:77` (`estado='finalizado'`) | `puede_crear_evaluaciones` | firmar |
| PDF de la evaluación o del certificado de aptitud | `evaluaciones/pdf.ts:19`; bitácora `:60` | `puede_ver_evaluaciones` | `modo=final`: entregar |
| Envíos de la evaluación | `evaluaciones/envios.ts:37` (correo), `:54` (WhatsApp), `:75` y `:80` (ZIP), `:122` (empresa) | `puede_ver_evaluaciones` | entregar (a la empresa: `credito` o `pagado`) |
| QR público de la evaluación | `evaluaciones/pdf.ts:72` | público | entregar |
| Emitir el certificado | `certificados/escribir.ts:30` | `puede_crear_certificados` | firmar (D6) |
| PDF, envío y apostilla del certificado | `certificados/detalle.ts:96` (`route.ts:38-39`), `certificados/envio.ts:20`, `apostilla.enviar` | `puede_ver_certificados` | entregar |
| QR público del certificado | `certificados/validar.ts:28` | público | entregar |
| Firmar la nota y su PDF | `notas/guardar.ts:59`, `notas/pdf.ts:18` | `puede_crear_evaluaciones` / `puede_ver_evaluaciones` | hereda la orden de la evaluación o de la consulta (D7) |
| Cerrar la consulta | `historia/consulta-escribir.ts:28` (`cerrar`) | `puedeConsultar` | **no bloquear** (propuesta D7) |
| Reporte de salud de la empresa | `reporte-salud/emision.ts:20`, `reporte-salud/envio.ts:57` | exportar el PDF | solo evaluaciones con `credito` o `pagado` (aviso) |

La barrera es una sola función: `exigirCobro(q, ordenId, 'firmar' | 'entregar')`. Responde 409 `cobro_pendiente` con el
número de la factura y el saldo, y deja la bitácora cuando se salta por urgencia.

## 6. Anulación y nota de crédito total (fin-13 punto 5)

**Hoy:**
- `revertirEstudiosCita` cancela los estudios PACS en `solicitado` o `en_proceso` y las evaluaciones `solicitada`.
- Lo demás solo se reporta como «hechos».
- Con una factura hecha en la Agenda no se llama a nada (H4).

**Debe quedar así:**
1. Cada anulación de factura (todos los orígenes), cada nota de crédito total y cada nota de crédito parcial (por
   `linea_origen_id`) llama, **dentro de su transacción**, a `anularOrdenes(t, { factura | linea }, motivo)`.
2. Una orden **sin informe firmado** pasa a `anulada`. Su estudio PACS queda `cancelado` y su evaluación `anulado`; el
   borrador se conserva.
3. Una orden **con informe firmado**:
   - la anulación de la factura no se bloquea (la nota de crédito ya es la corrección fiscal);
   - la orden queda `estado='informado'` y `estadoCobro` da `anulado`, así que no se entrega más;
   - el informe no se borra;
   - se avisa al médico firmante (tarea o campanita) y queda en la bitácora.
4. Si fin-13 exige «nota de crédito en vez de anular», `anularVenta` responde 409 cuando hay informes firmados.
   Hoy ya lo hace cuando `acreditado > 0`.
5. «Reabrir» un estudio cancelado y «reabrir» una evaluación piden `estadoCobro ≠ anulado`.

## 7. Riesgos: qué deja de funcionar al exigir la factura y cómo no dejarlo a medias

| Flujo de hoy | Con fin-13 | Cómo no romperlo |
|---|---|---|
| «Completar sin cobrar» en la Agenda | No crea orden | Si la cita tiene un servicio clínico: 409 «Factura primero». Con `puede_atender_sin_factura`, la orden queda «Por facturar» con motivo (D2) |
| Cobrar sin «Emitir factura» | No crea orden | Para servicios clínicos «Emitir factura» es obligatorio. Si la factura falla, la cita queda «Por revisar» (ya existe) y la orden se crea cuando «Completar facturas» la emite |
| Una empresa a crédito (factura con saldo) | Firma bloqueada si no hay crédito aprobado | `credito_aprobado` en los contactos de empresa que hoy reciben facturas a crédito, cargado antes de activar la barrera (13f antes de 13d, o con D8) |
| Cortesías (costo 0) | No hay factura posible | D3 antes de 13b |
| ARS al 100 % | No hay factura del paciente | Orden `origen='ars'` al completar con reclamo vigente (13b) |
| PACS «Nuevo estudio», evaluación o certificado manual | Se cierra la puerta | Elegir una línea de factura «Solicitada» del paciente, o urgencia con permiso (13e y 13g) |
| Estudios y evaluaciones existentes sin orden | Quedarían bloqueados | `estadoCobro = legado` antes de la fecha de corte (D8). La migración no rellena órdenes |
| Vincular paciente a una cita completada | Hoy crea PACS | Crea las órdenes de las líneas de su factura vigente, si no existían |
| Activación | — | Bandera de configuración `fin13_activo` (sin migración): 13b–13d entran apagadas y se prenden juntas |

## 8. Consultas de cuadre (solo SELECT; deben dar 0 filas)

C80–C87 corren contra el esquema de hoy y muestran los problemas de esta ronda. C88–C93 son para después de la 081.

```sql
\echo C80 flu-6 PACS o evaluacion vivos de una cita sin factura vigente (lo que fin-13 elimina; informativa hasta la fecha de corte)
SELECT 'pacs' t, e.numero_estudio ref, e.cita_id FROM pacs.estudios e WHERE e.deleted_at IS NULL AND e.estado <> 'cancelado' AND e.cita_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id = e.cita_id AND d.tipo = 'factura' AND d.estado <> 'anulada' AND d.deleted_at IS NULL)
UNION ALL SELECT 'evaluacion', ev.codigo, ev.cita_id FROM clinico.evaluaciones ev WHERE ev.deleted_at IS NULL AND ev.estado <> 'anulado' AND ev.cita_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id = ev.cita_id AND d.tipo = 'factura' AND d.estado <> 'anulada' AND d.deleted_at IS NULL);
\echo C81 flu-6 H4 factura de la Agenda anulada (sin otra vigente) con PACS o evaluacion de su cita todavia por hacer
SELECT d.numero, d.cita_id, e.numero_estudio, e.estado FROM ventas.documentos d JOIN pacs.estudios e ON e.cita_id = d.cita_id AND e.deleted_at IS NULL AND e.estado IN ('solicitado','en_proceso')
 WHERE d.tipo = 'factura' AND d.origen = 'cita' AND d.estado = 'anulada' AND NOT EXISTS (SELECT 1 FROM ventas.documentos v WHERE v.cita_id = d.cita_id AND v.tipo = 'factura' AND v.estado <> 'anulada' AND v.deleted_at IS NULL)
UNION ALL SELECT d.numero, d.cita_id, ev.codigo, ev.estado FROM ventas.documentos d JOIN clinico.evaluaciones ev ON ev.cita_id = d.cita_id AND ev.deleted_at IS NULL AND ev.estado IN ('solicitada','borrador')
 WHERE d.tipo = 'factura' AND d.origen = 'cita' AND d.estado = 'anulada' AND NOT EXISTS (SELECT 1 FROM ventas.documentos v WHERE v.cita_id = d.cita_id AND v.tipo = 'factura' AND v.estado <> 'anulada' AND v.deleted_at IS NULL);
\echo C82 flu-6 H5 informe PACS firmado o estudio entregado cuya cita solo tiene facturas anuladas
SELECT e.numero_estudio, e.estado, e.cita_id FROM pacs.estudios e WHERE e.deleted_at IS NULL AND e.estado IN ('informado','entregado') AND e.cita_id IS NOT NULL
  AND EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id = e.cita_id AND d.tipo = 'factura' AND d.estado = 'anulada')
  AND NOT EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id = e.cita_id AND d.tipo = 'factura' AND d.estado <> 'anulada' AND d.deleted_at IS NULL);
\echo C83 flu-6 H3 lineas de estudio PACS de una factura vigente que superan los estudios vivos de su cita (mismo item)
SELECT d.numero, l.item_id, count(*) lineas, (SELECT count(*) FROM pacs.estudios e WHERE e.cita_id = d.cita_id AND e.item_id = l.item_id AND e.deleted_at IS NULL AND e.estado <> 'cancelado') estudios
  FROM ventas.documentos d JOIN ventas.lineas l ON l.documento_id = d.id JOIN finanzas.items i ON i.id = l.item_id JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id
 WHERE d.tipo = 'factura' AND d.estado <> 'anulada' AND d.deleted_at IS NULL AND d.cita_id IS NOT NULL AND upper(trim(sc.pacs_modalidad)) IN ('ECO','RX','TAC','RMN','OTR')
 GROUP BY d.id, d.numero, d.cita_id, l.item_id HAVING sum(l.cantidad) > (SELECT count(*) FROM pacs.estudios e WHERE e.cita_id = d.cita_id AND e.item_id = l.item_id AND e.deleted_at IS NULL AND e.estado <> 'cancelado');
\echo C84 flu-6 H6 cita completada con factura vigente cuyo estudio PACS solo existe cancelado (re-facturada despues de un reverso)
SELECT ci.id, ce.item_id FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id = ci.id AND d.tipo = 'factura' AND d.estado <> 'anulada' AND d.deleted_at IS NULL
  JOIN agenda.cita_estudios ce ON ce.cita_id = ci.id AND ce.deleted_at IS NULL
 WHERE ci.estado = 'completada' AND ci.deleted_at IS NULL AND EXISTS (SELECT 1 FROM pacs.estudios e WHERE e.cita_id = ci.id AND e.item_id = ce.item_id AND e.deleted_at IS NULL AND e.estado = 'cancelado')
   AND NOT EXISTS (SELECT 1 FROM pacs.estudios e WHERE e.cita_id = ci.id AND e.item_id = ce.item_id AND e.deleted_at IS NULL AND e.estado <> 'cancelado');
\echo C85 flu-6 H3 estudios PACS vivos duplicados por (cita, item) (no hay indice unico)
SELECT cita_id, item_id, count(*) FROM pacs.estudios WHERE deleted_at IS NULL AND cita_id IS NOT NULL AND estado <> 'cancelado' GROUP BY 1, 2 HAVING count(*) > 1;
\echo C86 flu-6 H10 estudio PACS entregado sin fila en pacs.entregas
SELECT e.numero_estudio FROM pacs.estudios e WHERE e.deleted_at IS NULL AND e.estado = 'entregado' AND e.legacy_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM pacs.entregas x WHERE x.estudio_id = e.id AND x.deleted_at IS NULL);
\echo C87 flu-6 H8 (informativa) contacto con limite de credito excedido por sus facturas vivas
SELECT k.id, k.nombre, k.limite_credito, sum(d.total - d.pagado - d.acreditado) saldo FROM finanzas.contactos k JOIN ventas.documentos d ON d.contacto_id = k.id
 WHERE d.tipo = 'factura' AND d.estado IN ('emitida','parcial','vencida') AND d.deleted_at IS NULL AND k.limite_credito > 0
 GROUP BY k.id HAVING sum(d.total - d.pagado - d.acreditado) > k.limite_credito;
-- Desde la 081:
\echo C88 fin-13 linea de factura vigente con servicio clinico sin su orden vigente (I1/I9)
SELECT d.numero, l.id linea FROM ventas.documentos d JOIN ventas.lineas l ON l.documento_id = d.id JOIN finanzas.items i ON i.id = l.item_id
  LEFT JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id
 WHERE d.tipo = 'factura' AND d.estado NOT IN ('borrador','anulada') AND d.deleted_at IS NULL AND coalesce(i.servicio_clinico, sc.servicio_clinico, 'ninguno') <> 'ninguno'
   AND d.emitida_en >= (SELECT coalesce(nullif(valor,'')::timestamptz, 'infinity') FROM sistema.config WHERE clave = 'fin13_desde')
   AND NOT EXISTS (SELECT 1 FROM clinico.ordenes o WHERE o.factura_linea_id = l.id AND o.estado <> 'anulada');
\echo C89 fin-13 mas de una orden vigente por linea y unidad (el indice ordenes_linea_uq lo impide)
SELECT factura_linea_id, unidad, count(*) FROM clinico.ordenes WHERE factura_linea_id IS NOT NULL AND estado <> 'anulada' GROUP BY 1, 2 HAVING count(*) > 1;
\echo C90 fin-13 orden sin informe firmado, vigente, cuya factura esta anulada o cuya linea esta acreditada completa (I5)
SELECT o.id, d.numero FROM clinico.ordenes o JOIN ventas.documentos d ON d.id = o.factura_id JOIN ventas.lineas l ON l.id = o.factura_linea_id
 WHERE o.estado IN ('solicitado','en_proceso') AND (d.estado = 'anulada'
   OR (SELECT coalesce(sum(n.total), 0) FROM ventas.lineas n JOIN ventas.documentos nc ON nc.id = n.documento_id AND nc.tipo = 'nota_credito' AND nc.estado <> 'anulada' WHERE n.linea_origen_id = l.id) >= l.total);
\echo C91 fin-13 orden sin factura sin motivo, sin autorizado o sin su registro en la bitacora (I8)
SELECT o.id FROM clinico.ordenes o WHERE o.origen = 'sin_factura' AND (length(btrim(coalesce(o.motivo_sin_factura, ''))) < 10 OR o.autorizado_por IS NULL
  OR NOT EXISTS (SELECT 1 FROM sistema.auditoria a WHERE a.accion = 'orden_sin_factura' AND a.referencia_id = o.id));
\echo C92 fin-13 registro clinico con orden_id de otra orden ya usada (una orden = un registro)
SELECT orden_id, count(*) FROM (SELECT orden_id FROM pacs.estudios WHERE orden_id IS NOT NULL AND deleted_at IS NULL UNION ALL SELECT orden_id FROM clinico.evaluaciones WHERE orden_id IS NOT NULL AND deleted_at IS NULL
  UNION ALL SELECT orden_id FROM documentos.certificados WHERE orden_id IS NOT NULL AND deleted_at IS NULL UNION ALL SELECT orden_id FROM clinico.hc_consultas WHERE orden_id IS NOT NULL AND deleted_at IS NULL) x GROUP BY 1 HAVING count(*) > 1;
\echo C93 fin-13 estudio entregado con factura de saldo pendiente, sin credito aprobado y no urgente (la barrera fallo)
SELECT e.numero_estudio, d.numero FROM pacs.estudios e JOIN clinico.ordenes o ON o.id = e.orden_id JOIN ventas.documentos d ON d.id = o.factura_id LEFT JOIN finanzas.contactos k ON k.id = d.contacto_id
 WHERE e.estado = 'entregado' AND NOT coalesce(e.urgente, false) AND (d.total - d.pagado - d.acreditado) > 0.005 AND NOT coalesce(k.credito_aprobado, false)
   AND EXISTS (SELECT 1 FROM pacs.entregas x WHERE x.estudio_id = e.id AND x.creado_en > o.creado_en);
```

(C88 supone que la fecha de corte está en `sistema.config`. Hay que ajustar la tabla y la clave a como guarda la
configuración `cfgTexto`.)

## 9. Diseño listo para fin-13

### 9.1 Migración 081 (esbozo)

```sql
-- 081 · fin-13 · Factura primero: los servicios clínicos nacen de la línea de la factura. Idempotente.
-- 1) Qué servicio clínico genera cada ítem: por subcategoría, con excepción por ítem (NULL = el de su subcategoría)
ALTER TABLE finanzas.item_subcategorias ADD COLUMN IF NOT EXISTS servicio_clinico text;
ALTER TABLE finanzas.items ADD COLUMN IF NOT EXISTS servicio_clinico text;
-- CHECK en las dos: servicio_clinico IS NULL OR servicio_clinico IN ('ninguno','imagen','evaluacion','consulta','certificado','laboratorio')
UPDATE finanzas.item_subcategorias SET servicio_clinico = CASE
    WHEN upper(trim(coalesce(pacs_modalidad, ''))) IN ('ECO','RX','TAC','RMN','OTR') THEN 'imagen'
    WHEN coalesce(genera_evaluacion, sistema.sin_tildes(coalesce(nombre, '')) ~ '(certificad|evaluacion|ocupacional|pre.?empleo)') THEN 'evaluacion'
    ELSE 'ninguno' END
  WHERE servicio_clinico IS NULL;  -- «consulta» y «certificado» los marca Carlos en Ítems

-- 2) La línea sabe de qué estudio de la cita sale (Agenda › Cobrar); la cortesía lleva su motivo
ALTER TABLE ventas.lineas ADD COLUMN IF NOT EXISTS cita_estudio_id bigint REFERENCES agenda.cita_estudios (id);
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS cortesia_motivo text;      -- D3
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS cortesia_por bigint REFERENCES seguridad.usuarios (id);

-- 3) Crédito aprobado (empresa, ARS o convenio)
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS credito_aprobado boolean NOT NULL DEFAULT false;
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS credito_aprobado_por bigint REFERENCES seguridad.usuarios (id);
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS credito_aprobado_en timestamptz;

-- 4) La orden: una por línea (y unidad), o por estudio cubierto por la ARS, o por urgencia sin factura
CREATE TABLE IF NOT EXISTS clinico.ordenes (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  servicio         text NOT NULL CHECK (servicio IN ('imagen','evaluacion','consulta','certificado','laboratorio')),
  origen           text NOT NULL CHECK (origen IN ('factura','ars','sin_factura')),
  paciente_id      bigint NOT NULL REFERENCES clinico.pacientes (id),
  cita_id          bigint REFERENCES agenda.citas (id),
  cita_estudio_id  bigint REFERENCES agenda.cita_estudios (id),
  item_id          bigint REFERENCES finanzas.items (id),
  factura_id       bigint REFERENCES ventas.documentos (id),
  factura_linea_id bigint REFERENCES ventas.lineas (id),
  unidad           smallint NOT NULL DEFAULT 1 CHECK (unidad >= 1),
  ars_reclamo_id   bigint REFERENCES finanzas.ars_reclamos (id),
  estado           text NOT NULL DEFAULT 'solicitado' CHECK (estado IN ('solicitado','en_proceso','informado','entregado','anulada')),
  por_facturar     boolean NOT NULL DEFAULT false,
  urgente          boolean NOT NULL DEFAULT false,
  motivo_sin_factura text,
  autorizado_por   bigint REFERENCES seguridad.usuarios (id),
  anulada_en timestamptz, anulada_por bigint, motivo_anulacion text,
  creado_por bigint, creado_en timestamptz NOT NULL DEFAULT now(), actualizado_en timestamptz NOT NULL DEFAULT now(),
  CHECK (origen <> 'factura' OR (factura_id IS NOT NULL AND factura_linea_id IS NOT NULL)),
  CHECK (origen <> 'sin_factura' OR (length(btrim(coalesce(motivo_sin_factura, ''))) >= 10 AND autorizado_por IS NOT NULL)),
  CHECK (por_facturar = (origen = 'sin_factura' AND factura_id IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS ordenes_linea_uq ON clinico.ordenes (factura_linea_id, unidad) WHERE factura_linea_id IS NOT NULL AND estado <> 'anulada';
CREATE UNIQUE INDEX IF NOT EXISTS ordenes_ars_uq ON clinico.ordenes (cita_estudio_id) WHERE origen = 'ars' AND estado <> 'anulada';
CREATE INDEX IF NOT EXISTS ordenes_por_facturar_idx ON clinico.ordenes (creado_en) WHERE por_facturar AND estado <> 'anulada';
CREATE INDEX IF NOT EXISTS ordenes_paciente_idx ON clinico.ordenes (paciente_id, estado);
CREATE INDEX IF NOT EXISTS ordenes_factura_idx ON clinico.ordenes (factura_id);
-- trigger sistema.tocar() en actualizado_en, como en las demás tablas

-- 5) Cada módulo apunta a su orden: una orden = un registro
ALTER TABLE pacs.estudios          ADD COLUMN IF NOT EXISTS orden_id bigint REFERENCES clinico.ordenes (id);
ALTER TABLE clinico.evaluaciones   ADD COLUMN IF NOT EXISTS orden_id bigint REFERENCES clinico.ordenes (id);
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS orden_id bigint REFERENCES clinico.ordenes (id);
ALTER TABLE clinico.hc_consultas   ADD COLUMN IF NOT EXISTS orden_id bigint REFERENCES clinico.ordenes (id);
CREATE UNIQUE INDEX IF NOT EXISTS estudios_orden_uq      ON pacs.estudios (orden_id)          WHERE orden_id IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS evaluaciones_orden_uq  ON clinico.evaluaciones (orden_id)   WHERE orden_id IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS certificados_orden_uq  ON documentos.certificados (orden_id) WHERE orden_id IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS hc_consultas_orden_uq  ON clinico.hc_consultas (orden_id)   WHERE orden_id IS NOT NULL AND deleted_at IS NULL;
-- H6: la evaluación anulada ya no impide la nueva de la misma cita; con orden, manda evaluaciones_orden_uq
DROP INDEX IF EXISTS clinico.evaluaciones_cita_unica;
CREATE UNIQUE INDEX IF NOT EXISTS evaluaciones_cita_unica ON clinico.evaluaciones (cita_id)
  WHERE cita_id IS NOT NULL AND deleted_at IS NULL AND estado <> 'anulado' AND orden_id IS NULL;
```

- **Permiso `puede_atender_sin_factura`:** no lleva columna (`seguridad.usuario_permisos` es una fila por permiso), pero
  hay que agregarlo al catálogo de Ecognia. `usuarios/permisos.ts:73` solo carga las claves del catálogo, y
  `PERMISOS_ECOGNIA` (`packages/shared/src/permisos.ts:22`) exige un permiso padre. Hay que crear una lista de permisos
  propios sin padre (vale 0 salvo para el superadmin) y mostrarla en el editor de Usuarios.
- **Configuración sin migración:** `fin13_activo` (apagado) y `fin13_desde` (fecha de corte, D8).

### 9.2 Archivos por paso

- **Shared:**
  - `packages/shared`: tipos `ServicioClinico`, `EstadoCobro` y `RespEstadoCobro`;
  - el permiso nuevo en `permisos.ts`.
- **Servidor nuevo:**
  - `apps/api/src/modulos/ventas/estadoCobro.ts`: `estadoCobro` y `exigirCobro`;
  - `apps/api/src/modulos/clinico/ordenes.ts`: `ordenesDeFactura(t, docId)`, `ordenesDeArs(t, citaId)`,
    `ordenSinFactura(q, …)`, `anularOrdenes(t, …)` y `registroDeOrden(t, orden)`, que crea el estudio PACS o la evaluación
    con su `orden_id`.
- **13b:**
  - `ventas/emitir.ts:65`: llamar a `ordenesDeFactura` dentro de la transacción;
  - `agenda/realizar.ts:11`: solo los insumos;
  - `agenda/escribir.ts:49-51`, `agenda/cobros.ts:109`, `pacientes/guardar.ts:98` y `pacientes/extra.ts:51`: dejan de
    llamar a `pacsDesdeCita` y `evaluacionDesdeCita`;
  - `ventas/desdeCita.ts:63`: `cita_estudio_id` en cada línea;
  - `ventas/citaVenta.ts:76`: el `cita_estudio` sabe su línea;
  - `seguros/reclamos.ts:34`: `ordenesDeArs` al crear el reclamo con la parte del paciente en 0.
- **13c:**
  - `ventas/cobros.ts:145`: `anularOrdenes` para todos los orígenes;
  - `ventas/notaCita.ts:33` y `ventas/notaCredito.ts:131`: también la nota parcial por línea;
  - `ventas/citaReverso.ts:24`: pasa a usar las órdenes;
  - `pacs/estudio/estados.ts:48` y `evaluaciones/firma.ts:82`: no reabrir lo anulado;
  - el aviso al médico.
- **13d:** los puntos de la tabla del §5; `pdf_ctx` con `modo=final` en `pacs/pdf/archivo.ts:16` y
  `evaluaciones/pdf/archivo.ts:19`; QR públicos; `pacs/estudio/estados.ts:20` sin «entregado» manual.
- **13e:**
  - modal «Atender sin factura» (motivo obligatorio);
  - «Por facturar» en Ventas › Caja y listado diario del superadmin;
  - al facturar, la línea nueva adopta la orden (`factura_linea_id`, `por_facturar = false`) en la misma transacción.
- **13f:** `maestros/contactosEscribir.ts`: aprobar el crédito (con permiso y bitácora); control del límite en
  `ventas/emitir.ts`.
- **13g:**
  - `certificados/escribir.ts:30` (borrador o barrera, D6); `historia/consulta-escribir.ts` y `notas/guardar.ts` (D7);
  - columna «Cobro» con enlace a la factura en las listas de PACS, Evaluaciones y Certificados;
  - «Servicios facturados sin informe» en la ficha del paciente;
  - todo esto es pantalla: se le muestra a Carlos primero.

### 9.3 Orden de construcción (sub-rondas pequeñas)

1. **13a · Base sin cambio visible:**
   - migración 081 y `estadoCobro()` (solo lectura, con pruebas de cada estado);
   - permiso en el catálogo;
   - selector «Servicio clínico» en Ítems y subcategorías (se le muestra a Carlos);
   - C80–C93 en `tools/cuadre.sql`.
2. **13b · Las órdenes nacen de la factura**, dentro de la transacción de emisión (I1, I9), con `fin13_activo`. Corrige
   H1, H3, H6, H7 y H13. La Agenda exige la factura para servicios clínicos (D2).
3. **13c · Anulaciones:** H4, H5 y H11, más el aviso al médico.
4. **13d · Barrera en la API:** la tabla del §5, H10 y H16, con la matriz D1.
5. **13e · Urgencias sin factura:** permiso, motivo, «Por facturar» y listado diario.
6. **13f · Crédito aprobado y límite (H8).** Hay que cargar las empresas antes de prender `fin13_activo`.
7. **13g · Pantallas y módulos restantes:** Certificados (D6), Historia y Notas (D7), columnas de cobro y ficha del
   paciente. Cierre con `auditor-flujos` y `auditor-finanzas`, y C80–C93 en 0 con datos ficticios que reproduzcan cada
   escenario.

`asesor-legal` (Ley 42-01, derechos del paciente y retención por deuda) va **antes de 13d**.

### 9.4 Decisiones para Carlos

> **Carlos, 7-dic-2026: aprobó D2, D3 (opción b: orden interna sin NCF), D4 (al completar, con el reclamo vigente) y
> D5 (una orden por unidad; una evaluación por orden).**
>
> **Carlos, 7-dic-2026: aprobó D1 (la matriz propuesta) y D10 (permiso nuevo «Entregar informes y documentos»).**
>
> **Carlos, 7-dic-2026: aprobó D6 (borrador y «Emitir»), D7, D8 y D9 como se proponen.** No quedan decisiones abiertas.

- **D1. Matriz de firmar y entregar** (§4). Propuesta:
  - un particular que debe: se firma, va al médico tratante y se retiene la entrega;
  - una urgencia sin factura: la firma se bloquea, salvo urgente o crítico;
  - lo urgente o crítico nunca se retiene.
- **D2.** En citas con servicio clínico se quitan «Completar sin cobrar» y «Cobrar sin factura». Sin factura, solo queda
  la urgencia con permiso.
- **D3. Cortesía:**
  - (a) factura en 0 con NCF y motivo (consultar al contador o a `asesor-legal` si el comprobante en 0 procede); o
  - (b) orden interna sin NCF, con permiso y motivo.
- **D4. ARS al 100 %:** la orden nace al completar, con el reclamo vigente y la autorización (propuesta), o ya al
  agendar con la autorización.
- **D5. Cantidad mayor que 1** en una línea: una orden por unidad (propuesto). Una cita con evaluación y certificado:
  ¿una evaluación por línea?
- **D6. Certificado:** se crea en borrador (la orden) y se «emite» con la barrera (propuesto), o la barrera va al crear.
- **D7. Historia clínica:** la consulta se cierra siempre, porque registrar la atención es una obligación legal. Recetas
  e indicaciones nunca se retienen. La barrera va solo a lo que se entrega como informe.
- **D8. Fecha de corte:** lo anterior queda como `legado`, sin bloqueo y sin rellenar órdenes.
- **D9. Laboratorio:** reservado hasta que exista el módulo.
- **D10. Permiso de entrega:** ¿uno nuevo «Entregar informes y documentos», separado de «ver»?
