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
