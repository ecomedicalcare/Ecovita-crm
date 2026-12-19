---
name: ris-pacs-flujo
description: Conocimiento del dominio RIS/PACS para Ecognia, para quien construye o audita PACS. Cubre el flujo orden → imágenes → collage → informe → firma → entrega, los estados, el lado, los hallazgos críticos, la adenda, DICOM y la lista de trabajo, DICOM SR, el envío al paciente y el mapeo vascular Doppler. Úsala junto con ecognia-arquitectura al tocar PACS (pacs-*, pl-pacs*, map-*) y en el agente auditor-pacs-flujo.
---

# RIS/PACS en Ecognia: el idioma común

Planes: `docs/plan-pacs-completo.md` (orden y decisiones de Carlos), `docs/propuesta-agente-pacs.md` (invariantes
I1–I10 y huecos F1–F9) y `docs/plan-pacs-equipos.md` (equipos DICOM). Si algo de aquí choca con `CLAUDE.md` o con
esos planes, mandan ellos.

## 1. El flujo y sus estados
Orden (factura o cita) → **Pendiente** → imágenes recibidas → **En lectura** → informe firmado → **Informado** →
envío o descarga del paciente → **Entregado**. Un estudio cancelado no recibe imágenes. Nada salta un estado.

## 2. Reglas que no se rompen
- **Paciente correcto (I1):** número del estudio **e** ID del paciente; lo dudoso va a la bandeja «sin asignar», nunca
  se une por adivinanza.
- **Lado (I10):** derecho, izquierdo o bilateral en el estudio, el collage y el informe; aviso si el texto dice otro.
- **Lo firmado no cambia (I4):** corregir crea una versión nueva con motivo. La **adenda** (F5) agrega una nota después
  de entregado, sin reescribir el original, y se avisa.
- **Hallazgo crítico (F1, I9):** se marca, se avisa al médico que pidió el estudio y se registra quién lo recibió y
  cuándo (circuito cerrado).
- **Privacidad (I7, Ley 172-13):** nada por URL pública; el portal entra con número + clave + nacimiento, la clave
  vence y se puede regenerar; WhatsApp solo lleva el enlace, nunca la imagen.

## 3. Envío al paciente (pacs-e1, I11)
Se elige una de tres opciones: **Collages** (todos, con casilla para quitar alguno), **Todas las imágenes** (sueltas,
en calidad nativa, eligiendo cuáles; `.zip` si son más de 10) o **Solo el informe**. Por defecto, collages (D7). Se
muestra el peso antes de enviar; si pasa del tope, va el enlace del portal. La bitácora guarda los ids exactos de lo
enviado. El DICOM no se adjunta.

## 4. DICOM en dos líneas
- **Lista de trabajo (MWL):** Ecognia manda al equipo el número del estudio y el paciente; las imágenes vuelven con ese
  número (`AccessionNumber`). El mismo `SOPInstanceUID` dos veces no duplica (I8).
- **DICOM SR:** las medidas del ecógrafo pueden llegar al informe (F6), siempre revisadas por el médico antes de firmar.

## 5. Mapeo vascular Doppler (map-*)
- Va **dentro del estudio**, en la pestaña «Mapa vascular»; se firma con el informe y sale en el PDF, el correo y el
  portal (D1). Es un servicio cobrado aparte; si no está en la orden, queda pendiente de cobro (D3, D4).
- Hallazgos por segmento y lado. El sistema **propone** y el médico decide (P0). Criterios por defecto, editables en
  Configuración › PACS (D5):
  - reflujo patológico: más de 0,5 s en superficiales y perforantes y más de 1 s en profundas; perforante patológica
    con reflujo de 0,5 s o más y diámetro de 3,5 mm o más;
  - estenosis arterial periférica por cociente de VPS: menos de 2,0 es menor del 50 %, de 2,0 a 3,9 es del 50–74 % y
    4,0 o más es del 75 % o más;
  - estenosis carotídea: consenso de la SRU (2003) con VPS, cociente ACI/ACC y VDF;
  - índice tobillo-brazo si se cargan las presiones.
- Dibujos SVG propios de Ecognia, un segmento por pieza; cada color lleva su trama para leerse en blanco y negro (D6).
