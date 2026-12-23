# Plan PACS completo: flujo, envíos, diseño de la hoja y mapeo vascular Doppler

Pedido de Carlos (19-dic-2026): «Vamos con PACS flujo completo». Une en un solo orden tres frentes:

- **A.** El flujo de punta a punta, con el agente de `docs/propuesta-agente-pacs.md`.
- **B.** La plantilla de PACS en el módulo Plantillas, con todo lo dibujado editable.
- **C.** Una modalidad nueva: el **mapeo arterial y venoso** de los estudios Doppler.

Nada de esto se construye sin la aprobación de Carlos, ronda por ronda (`CLAUDE.md`). El CRM PHP no es referencia: el
problema de los collages se menciona solo para que no se repita aquí.

## 0. Lo que ya hay hoy en Ecognia (comprobado en el código, 19-dic)

| Tema | Hoy | Falta |
|---|---|---|
| Correo del informe | `pacs/envios/enviar.ts` adjunta el PDF de cada informe firmado y, si se marca «Adjuntar collages», **todos** los collages de cada estudio. Si pasan de `MAX_MB`, manda el enlace en su lugar. Junta los estudios firmados del mismo día del paciente. | Una prueba que lo demuestre con 2 y 3 collages (lo que fallaba en el CRM viejo). La opción de mandar **todas las imágenes sueltas, sin collage**. Elegir qué collages van. |
| Diseño de la hoja (doc-4a, #486) | Plantillas › Diseño de la hoja › PACS: mover o quitar las piezas (membrete, título, paciente, indicación, texto, firmas, QR, pie). Margen, papel, letra, tamaño, interlineado, color del texto y de los títulos, marco y franjas de un solo color para toda la hoja. Interruptor `pacs_diseno_nuevo` apagado. | El estilo de **cada pieza** (fondo, borde, radio, relleno, color de letra, franja propia). El diseño de la **hoja de imágenes** (collage) y del correo de PACS. |
| Lado del estudio | Existe `estudio/Lado.tsx`. | Que `auditor-pacs-flujo` mida si cumple I10 (mismo lado en estudio, collage e informe). |
| Portal y ticket | qr-2a/qr-2b (#482): ticket de acceso, portal `/portal/:numero` con descargas y «Entregado» al descargar. | pacs-r1 y pacs-r2 quedan cubiertas; el agente solo revisa lo que falte. |

## A. Flujo completo (orden de `propuesta-agente-pacs.md`, actualizado)

| Ronda | Qué |
|---|---|
| **pacs-ag1** | Crear el agente `auditor-pacs-flujo` (prefijo PAC) y la skill `ris-pacs-flujo`. Recorre orden → imágenes → collage → informe → firma → entrega con las invariantes I1–I10 y trae el informe a Carlos. **Agrega I11 (pedido de Carlos):** todo lo elegido para enviar llega completo: cada collage, cada imagen y cada informe; si algo no cabe, el correo lo dice y da el enlace. |
| **pacs-m1** ✅ (19-dic) | Los arreglos P0 que Carlos apruebe, más F2 (lado) y F3 (collage unido a la versión firmada). Hecho: migración 132, ficha `docs/modulos/pacs.md` §«Lo firmado queda fijo». |
| **pacs-e1** ✅ (19-dic) | Envíos de imágenes, ver §A1. Hecho: ficha `docs/modulos/pacs.md` §«Envío completo de imágenes»; PAC-12/15/17 cerrados. |
| **pacs-m2** ✅ (22-dic) | F1 (hallazgo crítico con circuito cerrado) y F5 (adenda). Hecho: migración 142, ficha `docs/modulos/pacs.md` §«pacs-m2». |
| equipos | `docs/plan-pacs-equipos.md` cuando Carlos decida D1–D8. |

### A1. pacs-e1 · Qué se manda con el informe (pedido de Carlos)

> **Del re-auditor tras pacs-m1 (19-dic), van en pacs-e1:** PAC-12 (comprobar que el adjunto sea un PDF de verdad y no
> solo que lleve la marca), PAC-15 (los estudios firmados antes de la migración 132 mandan todos los collages actuales;
> limitar a los anteriores a la firma) y PAC-17 (WhatsApp sin API marca «Entregado» al abrir el enlace aunque no se
> envíe: preguntar «¿Lo enviaste?» antes de marcarlo).

En el modal «Enviar» de PACS, una sola elección **«Imágenes que acompañan el informe»** (`Alternar` de 3):

1. **Collages:** todos los del estudio marcados por defecto, con casilla para quitar alguno. Van todos, no solo el primero.
2. **Todas las imágenes:** cada imagen del estudio tal como se subió (JPG o PNG, calidad nativa), sin armar collage.
   Opción de elegir cuáles (miniaturas con casilla, «Marcar todas»).
3. **Solo el informe.**

- **Tamaño:** el correo dice cuánto pesa antes de mandarlo. Si pasa del tope (`MAX_MB`), se ofrece mandar las imágenes
  por el enlace seguro del portal (vence, con bitácora) en vez de adjuntas. Nunca se corta en silencio (I11).
- **Varias imágenes:** se adjuntan una por una con nombre legible (`ESTUDIO-0012_img-03.jpg`). Se propone también la
  opción de un solo `.zip` si son más de 10.
- **DICOM:** no se adjunta (pesa y el paciente no lo abre). Queda en el portal para el médico tratante (pacs-d*).
- **WhatsApp:** solo manda el enlace del portal, nunca la imagen (Ley 172-13).
- **Configuración › PACS:** la opción que sale marcada por defecto (`pacs_envio_imagenes`: collages, imágenes o ninguno).
- **Bitácora:** qué se mandó exactamente (ids de collages e imágenes) para poder responder «¿qué recibió el paciente?».
- **Pruebas:** e2e con 3 collages y con 12 imágenes sueltas; vitest del cálculo del tamaño y del corte por tope.

## B. Plantilla de PACS editable por completo (Plantillas › Diseño de la hoja › PACS)

Lo que Carlos pidió: «editar todo lo que ya se ve dibujado: franjas, color de fondo, colores, texto, márgenes, bordes».

| Ronda | Qué |
|---|---|
| **pl-pacs1** ✅ Hecha (22-dic-2026) | **Estilo por pieza.** Al tocar una pieza en la vista previa se abre su panel «Estilo». Los campos son fondo, color de la letra y del título, borde (ninguno, fino o doble; grosor y color), radio de las esquinas y relleno arriba, abajo y a los lados. También franja propia (color, grosor y si va arriba, a la izquierda o abajo), tamaño y peso de la letra, y alineación. Va en el motor común (`plantillaDocSchema` gana `estilos` por pieza), así que después sirve igual en recetas, certificados, evaluaciones y médico-legales sin rehacerlo. Lo no tocado sale igual que hoy (comprobado byte a byte, como en doc-4b). |
| **pl-pacs2** ✅ Hecha (22-dic-2026) | **Hoja de imágenes (collage).** Su propio diseño en el mismo selector: márgenes, fondo, borde y separación entre imágenes, rótulos (número, lado, fecha) con su letra y color, y si repite el membrete y la ficha del paciente. Collage horizontal o vertical según la lámina. |
| **pl-pacs3** ✅ Hecha (22-dic-2026) | **Paletas guardadas y «Restablecer».** Guardar un estilo con nombre, aplicarlo a otra pieza («Copiar estilo»), «Volver al diseño de siempre» por pieza o para todo. Encender `pacs_diseno_nuevo` cuando Carlos dé el visto bueno. |

- Los colores de la paleta del documento se eligen con muestras más «Personalizado». Contraste AA mínimo entre la letra
  y su fondo: si no lo cumple, se avisa antes de guardar (la hoja también se imprime en blanco y negro).
- El informe firmado guarda su diseño (`diseno_id`, ya existe). Cambiar el diseño no altera lo firmado.

## C. Mapeo vascular Doppler (modalidad nueva)

### C1. Dónde va: dentro de PACS, unido al estudio (recomendado)

El mapa es parte del informe del estudio Doppler. Va en el **mismo estudio**, como una pestaña **«Mapa vascular»** junto
a «Informe», y no en un módulo aparte, porque:

- **Una sola pantalla mientras se hace el estudio:** a la izquierda los vasos con sus hallazgos y a la derecha el dibujo,
  que se redibuja al instante. En tablet, el dibujo arriba y los vasos abajo.
- **Mismo paciente, misma firma y mismo PDF (P0):** el mapa se firma con el informe, sale en su hoja, en el correo y en
  el portal, y no puede quedar unido a otro paciente (I1).
- **Mismos permisos y bitácora** que el informe de PACS.

**Cobro aparte:** el mapeo es un **servicio propio** en Ítems («Mapeo vascular», con su precio por tipo de Doppler). La
pestaña se habilita cuando la orden o la factura del estudio incluye ese servicio. Si el médico decide hacerlo sin estar
en la orden, toca «Agregar mapeo» y queda **pendiente de cobro** en Caja y en la Agenda (no se entrega hasta cobrarlo).
Carlos decide si se permite eso o si debe venir siempre en la orden (D3).

### C2. Estudios (por fases)

| Fase | Estudios |
|---|---|
| **1** | Venoso de miembros inferiores (insuficiencia y trombosis), arterial de miembros inferiores, carotídeo y vertebral |
| **2** | Venoso y arterial de miembros superiores (incluye mapeo para fístula de hemodiálisis), aorta abdominal e ilíacas, arterias renales |
| **3** | Portal y venas hepáticas, venoso pélvico |

### C3. Cómo funciona para el médico, en tiempo real

- **Vasos por segmento:** cada estudio trae su lista. En el venoso de miembros inferiores:
  - las venas profundas (femoral común, femoral profunda, femoral, poplítea, tibiales y peroneas, gemelares y sóleas);
  - las superficiales (unión safenofemoral, safena mayor por tercios, safena anterior accesoria, unión safenopoplítea,
    safena menor);
  - las perforantes, con su altura en cm.

  En el arterial: ilíacas, femoral común, profunda y superficial por tercios, poplítea, tronco tibioperoneo, tibial
  anterior, tibial posterior, peronea y pedia. En carótida: carótida común, bulbo, interna y externa, vertebral y
  subclavia. Cada estudio se ve por lado: derecho e izquierdo.
- **Dos maneras de marcar:**
  - tocar el segmento en el dibujo, que abre su tarjeta;
  - o elegir el vaso en la lista.

  Lo que no se toca se informa como normal.
- **Hallazgos por tipo:**
  - **Venoso:** reflujo (con tiempo en segundos), trombosis aguda o crónica, oclusión parcial o total,
    recanalización, diámetro, vena tratada (ablación o cirugía) y no evaluable con motivo.
  - **Arterial:** placa (con su tipo), estenosis con velocidades, oclusión, onda (trifásica, bifásica o monofásica),
    stent, injerto o bypass y aneurisma con su diámetro.
  - **Carótida:** VPS, VDF, cociente ACI/ACC, placa, grado de estenosis, flujo vertebral (anterógrado, retrógrado o
    bidireccional) y robo de la subclavia.
- **Cálculos solos** (en `packages/shared`, cada uno con su prueba y su criterio citado en la pantalla):
  - **Reflujo patológico:** más de 0,5 s en las superficiales y en las perforantes, y más de 1 s en las profundas
    (SVS/AVF). Perforante patológica: reflujo de 0,5 s o más con diámetro de 3,5 mm o más.
  - **Estenosis arterial periférica por cociente de VPS:** menos de 2,0 es menor del 50 %; de 2,0 a 3,9 es del
    50–74 %; 4,0 o más es del 75 % o más.
  - **Estenosis carotídea:** criterios del consenso de la SRU (2003), con VPS, cociente ACI/ACC y VDF.
  - **Índice tobillo-brazo:** si se cargan las presiones.

  El médico siempre puede cambiar el resultado. El sistema propone y no decide (P0).
- **Texto del informe:** «Pasar al informe» escribe la descripción por vaso y la conclusión por lado en el editor del
  informe, donde el médico la corrige antes de firmar. Nunca se firma un texto que el médico no vio.
- **Atajos de teclado** para pasar de vaso y marcar «normal», además de dedo y lápiz en tablet. El dictado por voz
  queda para la fase de Eco (`plan-asistente-ia.md`).

### C4. El dibujo

- **Dibujos propios de Ecognia:** esquemas anatómicos en SVG, uno por estudio y lado. Se diseñan aquí, no se copian de
  otra aplicación. Cada segmento es una pieza con su nombre para pintarla.
- **Símbolos y leyenda:**

  | Hallazgo | Cómo se dibuja |
  |---|---|
  | Reflujo | Rojo |
  | Trombosis | Azul con trama |
  | Oclusión | Negro |
  | Estenosis | Estrechamiento con su % en ámbar, que se oscurece por grado |
  | Placa | Puntos sobre la pared |
  | Stent o injerto | Trazo doble |
  | Perforante | Marca a su altura |
  | Tratado | Gris |

  La leyenda lleva solo los símbolos que aparecen en el estudio. Se lee en blanco y negro: cada color va con su trama.
- **En el impreso:** una pieza nueva del diseño, «Mapa vascular», que se mueve en Plantillas como las demás (en su hoja
  o junto a la conclusión). Va en vector, nítida a cualquier tamaño, con el rótulo del paciente, la fecha y el lado.
  Sale también como PNG en el correo y en el portal.

### C5. Datos y seguridad

- **Tabla nueva:** `pacs.mapas`, con estudio, tipo, versión, hallazgos en `jsonb` validados con Zod, quién y cuándo, y
  `deleted_at`. La migración es la siguiente libre (hoy, la **132**).
- **Versiones:** el mapa se congela al firmar el informe; corregir crea otra versión con motivo (I4).
- **Permisos:** los del informe de PACS. Configurar los dibujos y precios pide `puede_configurar_pacs`.
- **Privacidad:** el mapa nunca sale por una URL abierta (I7).

### C6. Rondas

> **Reemplazadas (21-dic-2026):** el mapa arterial y venoso va unificado y por etapas en `plan-informe-pacs.md` §5.

| Ronda | Qué |
|---|---|
| **map-0** | Maquetas para Carlos: la pantalla de tiempo real (escritorio y tablet), el dibujo venoso y el arterial, y la hoja impresa. Decide D1–D6. |
| **map-1** | Base: migración, catálogo de segmentos y hallazgos en shared, cálculos con pruebas, servicio «Mapeo vascular» en Ítems y su habilitación por orden o factura. |
| **map-2** | Venoso de miembros inferiores: pantalla, dibujo, texto al informe, pieza en la hoja y correo. |
| **map-3** | Arterial de miembros inferiores. |
| **map-4** | Carotídeo y vertebral. |
| **map-5** | Fase 2 (miembros superiores, aorta e ilíacas, renales). |
| **map-6** | Fase 3 (portal y hepáticas, pélvico) y cierre con los auditores. |

## D. Decisiones de Carlos (19-dic-2026: «Apruebo lo recomendado», D1–D8 como en la columna «Recomendado»)

| | Pregunta | Recomendado |
|---|---|---|
| D1 | ¿Mapa dentro de PACS (pestaña del estudio) o módulo aparte? | Dentro de PACS (§C1) |
| D2 | ¿Fases de estudios como en §C2? | Sí |
| D3 | ¿Se puede agregar el mapeo sin estar en la orden (queda pendiente de cobro)? | Sí, con pendiente de cobro |
| D4 | ¿Precio único o uno por tipo de Doppler? | Uno por tipo |
| D5 | ¿Criterios de §C3 (SVS/AVF, cociente de VPS y SRU 2003)? | Sí, editables en Configuración › PACS |
| D6 | ¿Colores de §C4? | Sí, ajustables en la plantilla de PACS |
| D7 | ¿Imágenes por defecto en el correo: collages, todas las imágenes o ninguna? | Collages |
| D8 | ¿Ofrecer `.zip` cuando son más de 10 imágenes? | Sí |

## E. Orden propuesto

pacs-ag1 → pacs-m1 → **pacs-e1** → pl-pacs1 → pl-pacs2 → pl-pacs3 → pacs-m2 → map-0 … map-6 → plan de equipos (D1–D8
de `plan-pacs-equipos.md`).

Cada ronda cierra con `guardian-espaciado`, `probador-botones` y `escritor-pruebas-modulo`, y la de impresos con
`auditor-impresos` y `auditor-collage`.
