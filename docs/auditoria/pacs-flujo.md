# Auditoría del flujo de PACS (pacs-ag1, 19-dic-2026)

Agente `auditor-pacs-flujo`, base `e2e` con datos ficticios, como superadmin. El correo no salió (no hay SMTP); lo que
se intentó adjuntar se midió en la bitácora. Plan: `docs/plan-pacs-completo.md`.

## Invariantes

| | Estado | Evidencia |
|---|---|---|
| I1 Paciente correcto | cumple, con reserva | El envío exige el mismo paciente; pero el servidor acepta cualquier PDF que mande el navegador (PAC-5) |
| I2 Un estado a la vez | rompe en código | Consultas en 0, pero «Entregado» a mano se permite si fin-13 está apagado (PAC-6) |
| I3 Todo deja rastro | rompe en parte | El envío anota cuántos, no cuáles, ni todos los estudios; abrir el estudio no se registra (PAC-10) |
| I4 Lo firmado no cambia | rompe | El QR de la v1 muestra y descarga la v2 (PAC-3) |
| I5 Collage fiel | rompe | Se suben y reemplazan collages en un estudio ya firmado; la versión no guarda qué collages iban (PAC-2) |
| I6 Permisos por acción | cumple en código | No hay en la base un rol con menos permisos para provocar un 403 |
| I7 Privacidad | cumple | Archivos con token; el enlace del paciente pide token y vence; WhatsApp solo lleva el enlace |
| I8 Idempotencia del puente | no aplica | Aún no existe el puente (pacs-d1) |
| I9 Críticos cerrados | falta | F1 no existe (pacs-m2) |
| I10 Lado coherente | falta | No hay campo de lado en el estudio, el collage ni el informe (PAC-7) |
| I11 Envío completo | rompe en parte | Con 3 + 2 collages se adjuntaron los 5; al pasar el tope el corte es parcial y el paciente no se entera (PAC-1); no hay imágenes sueltas (PAC-9) |

## Hallazgos

| | Sev. | Qué pasa | Arreglo propuesto | Ronda |
|---|---|---|---|---|
| PAC-1 | P0 | Si los collages pasan del tope, se saltan los grandes y entran los chicos; el correo del paciente no dice que falta uno; solo el personal ve un aviso | Todo adjunto o todo por enlace (o el correo lista lo que va por enlace); la bitácora guarda ids enviados y omitidos | pacs-e1 |
| PAC-2 | P0 | Se pueden subir, crear y reemplazar collages en un estudio firmado o entregado; el envío y el portal usan los actuales, no los que vio el médico al firmar | La versión firmada guarda sus collages; cambios solo al corregir; envío y portal usan los de la versión | pacs-m1 |
| PAC-3 | P1 | Un solo QR para todas las versiones: el papel de la v1 muestra la v2 como vigente sin avisar | Un QR por versión; el viejo dice «reemplazado por la v2» y enlaza a la nueva | pacs-m1 |
| PAC-4 | P1 | «Adjuntar collages» sale apagado por defecto: si nadie lo marca, solo va el PDF | Encendido por defecto (D7), dentro de la elección de 3 opciones | pacs-e1 |
| PAC-5 | P1 | El servidor no comprueba que el PDF adjunto sea el del estudio y la versión firmada | Verificar estudio, versión y huella; la bitácora guarda el hash | pacs-m1 |
| PAC-6 | P1 | «Entregado» a mano sin entrega registrada (con fin-13 apagado) | Solo con una entrega registrada | pacs-m1 |
| PAC-7 | P1 | No existe el lado (derecho, izquierdo, bilateral) | F2 completo: estudio, lista, collage, informe y aviso | pacs-m1 |
| PAC-8 | P2 | El collage permite 60 MB pero el servidor corta en 15 MB con un error genérico; el envío va en un solo paquete que puede chocar con el mismo tope | Un solo tope claro y mensaje útil; envío por partes | pacs-e1 |
| PAC-9 | P2 | No hay forma de mandar las imágenes sueltas por correo | Opción «Todas las imágenes» | pacs-e1 |
| PAC-10 | P2 | Abrir el estudio no se registra; ver o descargar el PDF depende del navegador; el collage se registra sin su id | Registrar en el servidor con ids | pacs-m1 |

## Consultas de cuadre

Q1 informado sin informe final: 0 · Q2 entregado sin entrega: 0 · Q3 imágenes en estudio cancelado: 0 ·
Q4 archivos creados después de la firma vigente: **6** (I5) · Q5 informe final sin versión: 0 ·
Q6 envíos sin ids de archivos: **3** (I3/I11).

No comprobado: un 403 en vivo, un correo entregado de verdad y el vencimiento de la clave del portal a los 90 días.

## Re-auditoría tras pacs-m1 (19-dic-2026)

Rama `modulo/pacs-m1`, migración `sql/pg/132-pacs-lado-versiones.sql`, base `e2e` ficticia, usuario superadmin. Flujo
recorrido por la API y la web: estudio ECO-2026-000010 (id 12, lado derecho) → 2 imágenes (#11, #12) → 3 collages
(#13–#15) → firma v1 → intentos tras la firma → PDF real descargado → 3 envíos de prueba → re-editar → lado izquierdo →
firma v2 → QR de la v1 → entregado a mano (dos veces). El correo no sale (sin SMTP): se midió la bitácora.

### Estado de los hallazgos de pacs-m1

| | Estado | Evidencia |
|---|---|---|
| PAC-2 | cerrado (estudios nuevos) | Tras firmar: subir, collage y lado → 409 `firmado` (`estudio/candado.ts:13-16`, `imagenes/subir.ts:22,37,62`, `imagenes/collage.ts:34,44`). La firma toma el candado `pacs_imgs_` (`informe/guardar.ts:32`) y la versión guarda `archivos` (`guardar.ts:64-67`): v1 y v2 = `{11,12,13,14,15}`. Envío y portal filtran por la versión (`envios/datos.ts:36-41`, `informe/verificar.ts:59,106`). Resto: PAC-15 |
| PAC-3 | cerrado | QR v1: `vigente` → `en_correccion` al re-editar → `reemplazado` con `version_actual: 2` tras la v2, sin imágenes; `doc=1` responde 410 (`verificar.ts:28-31,46,78`). Q8 y Q12 en 0 |
| PAC-5 | cerrado como control contra error | PDF real con `/Keywords (ecognia-pacs:<qr>)` aceptado; PDF de otro código → 409 `pdf_ajeno`; PDF de la v1 tras firmar la v2 → 409. Huella SHA-256 en la bitácora (#1194: `1 PDF b2291b8fda4fd3f0; 3 collage #13, #14, #15`). Resto: PAC-12 |
| PAC-6 | cerrado | «Informado» y «Entregado» sin firma → 409 `sin_firma` (`estudio/estados.ts:33-34`); a mano deja fila `manual` en `pacs.entregas` (`estados.ts:84-93`). Q1 y Q2 en 0. Resto: PAC-13 |
| PAC-7 | cerrado en estudio, lista e informe; sigue en collage | Lado guardado y bloqueado tras firmar (`candado.ts:28-40`), aviso al firmar (`informe/useInforme.ts:70-71`). La lámina no se rehace al cambiar el lado: PAC-11 |
| PAC-10 | cerrado | `pacs_ver` y `pacs_pdf_datos` desde el servidor (`acciones.ts:51,59`, `estudio/visto.ts`); collage con id (#1174–#1176) |

### Invariantes

| | Estado | Evidencia |
|---|---|---|
| I1 Paciente correcto | cumple | Envío con un solo paciente y PDF con la marca de su QR; reserva PAC-12 |
| I2 Un estado a la vez | cumple | Q1, Q2, Q3 en 0; 409 sin firma; reservas PAC-13 y PAC-17 |
| I3 Todo deja rastro | cumple | Ver, PDF, collage, firma, re-editar, lado, envío y entrega en `sistema.auditoria` con usuario, fecha y estudio; reservas PAC-14 y PAC-16 |
| I4 Lo firmado no cambia | cumple | QR por versión; v2 con motivo «Lado corregido (auditoría)» |
| I5 Collage fiel | cumple en lo nuevo | Bloqueo tras firma y `archivos` por versión; Q4 sigue en 6 (estudio 7, firmado antes de pacs-m1): PAC-15 |
| I6 Permisos por acción | cumple en código | `guardarLado` exige `puede_editar_pacs`; el campo solo se edita con `p.editar` y sin firma (`PaginaEstudio.tsx:41`). Sin rol restringido en la base para un 403 en vivo |
| I7 Privacidad | cumple | El portal solo sirve los archivos de la versión firmada; un QR reemplazado no lista imágenes |
| I8 Idempotencia del puente | no aplica | pacs-d1 |
| I9 Críticos cerrados | falta | F1 (pacs-m2) |
| I10 Lado coherente | falla en el collage | PAC-11 |
| I11 Envío completo | pendiente pacs-e1 | PAC-1, 4, 8 y 9; los 3 collages del estudio 12 salen con sus ids en la bitácora |

### Hallazgos nuevos

| | Sev. | Qué pasa | Evidencia | Arreglo propuesto |
|---|---|---|---|---|
| PAC-11 | P1 | Cambiar el lado con collages ya guardados (antes de firmar o en corrección) no avisa ni rehace la lámina: la hoja de contacto sigue diciendo el lado anterior y la versión firmada la incluye. La receta no guarda el lado | Estudio 12: collages #13–#15 con lado derecho (#1174–#1176), lado → izquierdo (#1197), v2 lleva `{…,13,14,15}`; `collage/useCollage.ts:40`, `motor/lamina.ts:52`, `candado.ts:28-40` | Guardar el lado en la receta; al cambiar el lado con collages, avisar y marcarlos para rehacer; al firmar, avisar si un collage tiene otro lado |
| PAC-12 | P2 | La marca del PDF es texto: el servidor acepta cualquier archivo que empiece con `%PDF-` y contenga `ecognia-pacs:<qr>` | Prueba B (PDF forjado de 470 bytes) pasó la comprobación (#1195); `envios/huella.ts:13` | Marca con HMAC del servidor (estudio, versión, QR) entregada por `pdf_ctx`, o armar el PDF en el servidor |
| PAC-13 | P2 | «Entregado» a mano se puede repetir: cada vez agrega otra entrega | Q11: estudio 12 con 2 filas `manual` (#1199, #1200); `estados.ts:31,35` | Si ya está entregado, responder «ya entregado» o pedir confirmación como el envío |
| PAC-14 | P2 | En un envío de varios estudios la bitácora va solo con el id del primero; los demás no lo ven en su actividad. El 409 `pdf_ajeno` no se registra | `envios/enviar.ts:77,91` | Una fila por estudio (hacerlo con PAC-1 en pacs-e1) y registrar el rechazo |
| PAC-15 | P2 | Los estudios firmados antes de pacs-m1 (`archivos` vacío) siguen enviando y mostrando todos los collages actuales, también los creados después de la firma | Q4: estudio 7, 6 archivos; `datos.ts:36-41` (`coalesce(…, true)`) | Migración que rellene `archivos` con lo creado hasta `firmado_en`, o pedir revisión antes de enviarlos |
| PAC-16 | P2 | El aviso de lado solo vive en la web: la API firma sin revisarlo y la bitácora no dice que el médico confirmó la discrepancia | Firma v1 «Rodilla izquierda» en estudio derecho: 200, bitácora #1178 sin nota; `useInforme.ts:70-71`, `guardar.ts:167` | El servidor recalcula `ladoDiscrepa` al firmar, exige la confirmación y la anota en la versión y la bitácora |
| PAC-17 | P2 | WhatsApp sin API marca «Entregado» al abrir `wa.me`, aunque nadie pulse enviar | `enviar.ts:90-92` | Entrega «pendiente de confirmar» hasta que el personal confirme |

Todos en estado «pendiente».

### Consultas de cuadre (deben dar 0 filas)

```sql
-- Q1 informado/entregado sin informe final · Q2 entregado sin entrega · Q3 imágenes en cancelado: 0
-- Q4 archivos activos creados después de la firma vigente: estudio 7 → 6 (PAC-15)
SELECT a.estudio_id, count(*) FROM pacs.archivos a JOIN pacs.informes i ON i.estudio_id = a.estudio_id
  AND i.deleted_at IS NULL AND i.estado_informe = 'final' WHERE a.deleted_at IS NULL AND a.creado_en > i.firmado_en GROUP BY 1;
-- Q7 versión vigente firmada desde pacs-m1 sin lista de archivos: 0
-- Q8 QR del informe distinto del de su versión vigente: 0
SELECT i.estudio_id FROM pacs.informes i JOIN pacs.informes_versiones v ON v.informe_id = i.id AND v.version = coalesce(i.version, 1)
  AND v.deleted_at IS NULL WHERE i.deleted_at IS NULL AND i.estado_informe = 'final' AND v.qr_token IS DISTINCT FROM i.qr_token;
-- Q9 archivo de otro estudio dentro de una versión: 0
SELECT v.id, x FROM pacs.informes_versiones v, unnest(v.archivos) x
  WHERE NOT EXISTS (SELECT 1 FROM pacs.archivos a WHERE a.id = x AND a.estudio_id = v.estudio_id);
-- Q10 archivo de la versión firmada vigente borrado: 0
-- Q11 entregas a mano repetidas: estudio 12 → 2 (PAC-13)
SELECT estudio_id, count(*) FROM pacs.entregas WHERE metodo = 'manual' AND deleted_at IS NULL GROUP BY 1 HAVING count(*) > 1;
-- Q12 QR repetido entre versiones: 0
```

No comprobado: un 403 en vivo (no hay rol restringido), un correo entregado de verdad y el collage de 2 imágenes.
