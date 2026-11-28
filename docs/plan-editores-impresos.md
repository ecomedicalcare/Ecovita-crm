# Plan de optimización: editores Quill, PDF, collages, firmas y escaneo (propuesta, 28-nov-2026)

> **Propuesta para Carlos.** Se construye solo lo que apruebe, fase por fase. Todo lo que toca es **ya migrado**: cada
> cambio se le muestra antes con captura de «así se ve hoy» y «así quedaría».
>
> Pedido (28-nov): un agente que asegure que lo que se escribe en un contenedor Quill salga **exactamente igual** en el PDF,
> por ejemplo dos espacios que en el PDF salen como uno; y que en los **collages** una imagen no salga más pequeña que otra
> si debe ser igual, con su calidad completa. También cubre los **pads de firma** y el **escaneo de documentos**.
>
> Primero se crean los agentes y este plan. No se audita hasta que Carlos lo diga.

## 1 · Qué hay hoy en el código
| Área | Dónde | Cómo funciona |
|---|---|---|
| **Quill** (un solo registro, `lib/quill.ts`: fuentes, tamaño libre, interlineado, espacio antes y después, cuadros `quill-table-better`) | Informe de PACS (`pacs/editor`), plantillas de Médico-legales (`medicolegal/plantillas`), Nota de evolución SOAP (`notas/nota/EditorSoap`), plantillas de Certificados (`certificados/plantillas`, `certificados/modal/Editor`) | El HTML del editor pasa por `pacs/pdf/htmlPdf.ts`. Ahí las listas de Quill pasan a `<ul>`/`<ol>`, y las clases de alineación, fuente y sangría pasan a estilo en línea |
| **Motor del PDF** (todos los documentos) | `docmed/pdf/bytes.ts` › `htmlABytes` | Cada hoja HTML se **pinta como imagen** con `html2canvas-pro` (escala 2, JPEG 92 %) y se pega en `jsPDF`. «Imprimir» usa el navegador, que sí deja el texto como texto |
| **Collage de PACS** | `pacs/estudio/collage` (motor: `mosaico`, `geometria`, `calidad`, `dibujar`, `lamina`; modo libre) | Mosaico tipo Picasa: cada imagen ocupa un recuadro con su proporción y la primera va destacada. La calidad es «nativa» (1:1 con los píxeles reales) o 300/200 ppp, y se reduce por pasos |
| **Pads de firma** | Pieza del kit `usePad` + `PadFirma` (`signature_pad`, ya corrige `devicePixelRatio`). La usan Médico-legales (pad, kiosco, papel, pasos), Inventario (firmas del comprobante), Evaluación médica (conclusión), Médicos (ficha), Mi empresa (firma y sello), Certificados (firma y sello) e informe de PACS (firmante) | Se guarda como PNG en base64. Médico-legales guarda además fecha, IP, navegador, tiempo de lectura, puntos confirmados y huella |
| **Escaneo** | Lector de cédula y pasaporte (`pacientes/lector`: cámara, recorte con el aspecto del documento, ubicar, MRZ y OCR), Gasto Express (fotos del comprobante), Inventario (código de barras), PACS (subida de imágenes) | El recorte es un rectángulo. No se corrige la perspectiva cuando la foto sale inclinada |

## 2 · Lo que dice la investigación (y lo que ya se ve en el código)
1. **Espacios de Quill.** Quill guarda los espacios tal cual y los muestra con `white-space: pre-wrap` en `.ql-editor`.
   Fuera del editor, sin esa regla, el navegador junta dos o más espacios en uno, que es justo el caso de Carlos.
   `htmlPdf.ts` no la pone ([lightrun](https://lightrun.com/answers/quilljs-quill-cant-add-space-at-the-end-of-a-line-only-firefox),
   [W3 wiki](https://w3.org/wiki/CSS/Properties/white-space)).
   También hay casos en que el portapapeles de Quill pierde el segundo espacio al pegar: entonces el espacio ya no está
   guardado ([quill#4143](https://github-redirect.dependabot.com/quilljs/quill/issues/4143)). Hay que revisar las dos cosas.
2. **PDF como imagen.** Con `html2canvas` + `jsPDF` el texto queda como imagen:
   - no se puede seleccionar ni buscar;
   - se ve borroso al acercar y el archivo pesa más;
   - html2canvas vuelve a acomodar el texto a su manera, así que el espaciado, el justificado y el interlineado pueden diferir
     de la pantalla.

   Las salidas con texto real son tres: imprimir con el navegador, un Chromium en el servidor (Playwright) o texto nativo de
   jsPDF
   ([joyfill](https://joyfill.io/blog/creating-pdfs-from-html-css-in-javascript-what-actually-works),
   [nutrient](https://www.nutrient.io/blog/how-to-convert-html-to-pdf-using-html2pdf/)).
3. **mPDF** (el del CRM PHP) es software viejo, con soporte limitado de CSS: no tiene flex, y los floats y los bloques
   anidados son limitados. Su propio manual recomienda Chrome sin interfaz cuando se necesita fidelidad
   ([soporte de CSS de mPDF](https://github.com/mpdf/mpdf.github.io/blob/master/css-stylesheets/supported-css.md),
   [manual](https://mpdf.github.io)).
   **No se copia mPDF:** se toma del CRM solo el contenido y el orden.
4. **Collages:**
   - el mosaico da a cada imagen el tamaño que pide su proporción. Si Carlos espera que todas midan igual, hace falta una
     **cuadrícula de celdas iguales** con «ajustar» (sin recortar, con franjas) o «llenar» (recortando un poco);
   - para reducir imágenes grandes sin dientes ni moiré, la reducción nativa del canvas es pobre y `resizeQuality` no
     funciona en Firefox. Se usa reducción por pasos (ya está) o una librería como **pica**
     ([pica](https://github.com/nodeca/pica), [caniuse](https://caniuse.com/mdn-api_createimagebitmap_options_resizequality_parameter));
   - las imágenes médicas son de 8 bits por canal en el navegador.
5. **Firmas** (`signature_pad`):
   - se corrige `devicePixelRatio`, y al cambiar el tamaño se conserva el trazo con `toData()`/`fromData()`;
   - se puede guardar **el trazo vectorial** (`toData`/`toSVG`) además del PNG, para volver a dibujarlo nítido a cualquier
     tamaño
     ([README de signature_pad](https://github.com/szimek/signature_pad/blob/master/README.md)).
   - En RD, la **Ley 126-02** distingue la firma digital certificada (INDOTEL) de los mecanismos de identificación que
     acuerdan las partes. La firma manuscrita en el pad es de este segundo tipo: su valor depende de la evidencia de
     autoría (fecha, IP, dispositivo, huella del documento, testigo)
     ([Ley 126-02, INDOTEL](https://indotel.gob.do/wp-content/uploads/2022/10/ley-no-126-02.pdf),
     [Decreto 335-03](https://indotel.gob.do/wp-content/uploads/2022/10/decreto-335-03.pdf)).
     El alcance legal lo confirma un abogado; aquí solo se cuida la evidencia técnica.
6. **Escaneo:** el escáner en el navegador sigue los pasos detectar bordes → contorno → **corregir la perspectiva** → umbral.
   Hay librerías abiertas como **jscanify** (OpenCV.js, pesada: se carga solo al usarla) y **Scanic** (WASM, liviana).
   Corregir la perspectiva mejora mucho la lectura por OCR
   ([jscanify](https://www.github.com/ColonelParrot/jscanify), [Scanic](https://marquaye.github.io/scanic),
   [OpenCV](https://opencv.org/smart-document-scanning-with-live-ocr-using-opencv-js/)).

## 3 · Agentes especializados (creados en `.claude/agents/`)
| Agente | Qué audita | Puede editar |
|---|---|---|
| **auditor-editor-pdf** | Que cada contenedor Quill salga en el PDF y en la vista previa igual que en el editor: espacios, líneas en blanco, interlineado, listas, sangrías, alineación, fuentes y tamaños, colores, cuadros, saltos de página, tildes y símbolos. Compara texto y captura del editor contra el PDF | Sí, **solo lo que Carlos apruebe** |
| **auditor-collage** | Collages e imágenes de PACS: celdas del mismo tamaño en cada disposición, proporción sin deformar, calidad completa (ppp reales), márgenes iguales, igual en pantalla, PDF y papel; brillo, contraste e invertir; peso del archivo | Sí, solo lo aprobado |
| **auditor-firmas** | Todos los pads de firma: trazo nítido en cada pantalla y densidad, nada que dependa del mouse, conservar el trazo al girar el celular, firma vacía rechazada, tamaño y fondo transparente, cómo sale en el PDF, evidencia (fecha, IP, dispositivo, huella), firmas nunca públicas | Sí, solo lo aprobado |
| **auditor-escaneo** | Lector de cédula y pasaporte, comprobantes de Gasto Express, código de barras de Inventario y subida de PACS: encuadre, perspectiva, luz y sombras, resolución, OCR o MRZ, peso, privacidad (nada se guarda sin querer), funciona en celular y en escritorio sin cámara | Sí, solo lo aprobado |

**Reglas comunes de los cuatro:**
1. Primero auditan **solo leyendo**. Dejan el informe en `docs/auditoria/<agente>.md`, con captura de «editor o pantalla»
   contra «PDF o papel».
2. Editan **solo** cuando el pedido dice que Carlos aprobó ese arreglo.
3. Después vuelven a medir y adjuntan la captura de antes y después.
4. Usan datos ficticios, el kit y `npm run verificar`.

## 4 · Fases (cada una con capturas a Carlos, PR en verde y paridad con el CRM)
| Fase | Qué se hace |
|---|---|
| **opt-1 · Fidelidad de Quill** | Una hoja de estilos única para «contenido de Quill fuera del editor», usada en el PDF, la vista previa y el correo. Lleva `white-space: pre-wrap` y las mismas medidas del editor: sangría, márgenes de párrafo, líneas en blanco, listas y cuadros. El portapapeles de Quill no debe perder espacios al pegar. Un **texto de prueba** con todos los formatos sale idéntico en los 4 editores. Lo hace el agente `auditor-editor-pdf` |
| **opt-2 · Motor del PDF** | Decisión 1 (abajo). Sin ella se sube la nitidez del motor actual (escala y PNG para el texto) y se verifica el peso. Con ella, PDF con texto real: los documentos se pueden buscar y copiar, se ven nítidos y pesan menos. Se compara documento por documento contra el actual antes de cambiar |
| **opt-3 · Collages** | Disposición «Cuadrícula igual» (2, 4, 6, 8, 9 o 12) con «Ajustar» o «Llenar» por casilla, junto al mosaico actual. Vista previa = lámina = PDF, la misma geometría. Reducción de alta calidad (pica o por pasos) y aviso si una imagen no alcanza los ppp del papel. Lo hace `auditor-collage` |
| **opt-4 · Firmas** | Una sola pieza `PadFirma` en todos los módulos (hoy hay variantes). Se guarda también el trazo vectorial (decisión 3) para un PDF nítido. Recorte automático del espacio en blanco, mismo tamaño de firma en todos los impresos y evidencia uniforme (fecha, IP, dispositivo, huella del documento) donde aplique. Lo hace `auditor-firmas` |
| **opt-5 · Escaneo** | Corrección de perspectiva y detección automática de los bordes (decisión 4), mejora de luz y sombras para comprobantes, guía en pantalla («acércate», «hay reflejo»), resolución mínima para OCR y peso controlado. Lo hace `auditor-escaneo` |
| **opt-6 · Pruebas fijas** | Pruebas automáticas (Playwright) que comparan editor contra PDF, collage contra lámina y firma contra impreso con imágenes de referencia, para que no se rompan en el futuro |

## 5 · Decisiones para Carlos (con la propuesta por defecto)
1. **Motor del PDF:** *(propuesta: PDF con texto real generado en el servidor con Chromium, el mismo motor de
   «Imprimir»; el de imagen queda de respaldo)*. Pide instalar Chromium en el servidor de producción
   (`docs/pendientes-produccion.md`). La otra opción es mantener el de imagen con más nitidez.
2. **Collage «cuadrícula igual»:** *(propuesta: sí, como disposición nueva; el mosaico actual queda)*. ¿Ajustar (sin
   recortar) o llenar (recortando bordes) por defecto? *(propuesta: ajustar, para no cortar nada clínico)*.
3. **Firma vectorial:** *(propuesta: guardar el trazo además del PNG, en las firmas nuevas)*.
4. **Escáner:** *(propuesta: Scanic, liviano, cargado solo al abrir el escáner; jscanify si Scanic no alcanza)*.
5. **Orden:** *(propuesta: opt-1 primero, porque es lo que se nota en cada informe; luego opt-3, opt-4, opt-2, opt-5 y
   opt-6)*.
