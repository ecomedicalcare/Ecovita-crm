# Propuesta: el agente del flujo clínico de PACS (`auditor-pacs-flujo`) y lo que le falta al módulo

> Pedida por Carlos el 17-dic-2026: «qué agente me haría falta para PACS e interfaz, que permita auditar las acciones de
> collages y el flujo de crear el informe con la conexión del plan de PACS», con investigación de los sistemas clínicos
> que trabajan con modalidades (RIS/PACS). Nada del CRM PHP.
>
> **Aprobada por Carlos el 17-dic-2026** («Apruebo lo recomendado»): A1–A5 y R1–R4 con lo recomendado, y el ticket de
> resultados **aparte** de la factura («Lo ideal es un segundo ticket aparte para que no se mezcle»).

## 1. Qué cubren hoy los agentes y dónde está el hueco
| Agente | Qué revisa en PACS | Qué NO revisa |
|---|---|---|
| `auditor-collage` | Geometría y calidad de la lámina: celdas iguales, ppp, márgenes, pantalla = PDF = papel | Las **acciones** del collage (quién, cuándo, qué imágenes, si llega al informe y al envío, bitácora) |
| `auditor-editor-pdf` | Que el texto del editor Quill salga igual en el PDF | El flujo del informe (plantilla → borrador → firma → corrección → entrega) |
| `auditor-impresos` | Cómo se imprime el informe | Si el informe impreso es del estudio y paciente correctos |
| `auditor-seguridad-paciente` | Reglas generales (paciente visible antes de firmar o imprimir) | Lo propio de imágenes: unión por número de estudio, lado, conciliación, críticos |
| `auditor-flujos` | Invariantes de Finanzas (una venta = una factura…) | No tiene invariantes de imágenes |
| `probador-botones` / `escritor-pruebas-modulo` | Clics y pruebas genéricas | El recorrido clínico completo ni el puente DICOM |

**El hueco:** ningún agente recorre el **estudio de imágenes de punta a punta** como lo hace un RIS/PACS:
orden → lista de trabajo → adquisición → llegada y conciliación → imágenes clave / collage → informe → firma →
corrección → entrega y aviso de críticos. Tampoco hay quién vigile el contrato con el **puente PACS** del plan
`docs/plan-pacs-equipos.md` (pacs-d1 … d6) cuando se construya.

## 2. Qué hacen los sistemas clínicos con modalidades (investigación)
- **IHE «Scheduled Workflow» (SWF / SWF.b):** la orden genera la lista de trabajo (MWL), el equipo manda las imágenes
  con el número de acceso y el PACS las une a la orden. Es la base del plan pacs-dicom.
- **IHE «Import Reconciliation Workflow» (IRWF.b):** lo que llega sin coincidir se concilia con el paciente y la orden
  locales antes de usarse (la bandeja «Imágenes sin asignar» del plan).
- **IHE «Key Image Note» (KIN):** el médico marca las imágenes clave y quedan unidas al informe. En Ecognia el collage
  cumple ese papel, pero hoy no queda unido a una versión del informe.
- **IHE «Consistent Presentation of Images» (CPI):** brillo, contraste, giro y encuadre se ven igual en todas partes.
  Es justo lo que mide `auditor-collage`.
- **DICOM SR de ultrasonido (OB-GYN TID 5000, vascular):** el ecógrafo manda sus medidas y el informe se llena solo.
  Un estudio publicado mostró menos errores de transcripción, con la condición de que el técnico use los campos de
  medida y el médico revise. El soporte cambia por marca y modelo.
- **Comunicación de hallazgos (ACR, revisada en 2020):** el informe documenta, pero lo crítico o inesperado se avisa en
  directo al médico tratante, con **circuito cerrado**: quién avisó, a quién, cuándo y que el otro lo recibió. Debe
  haber una lista de hallazgos críticos y tiempos definidos.
- **Seguridad del paciente:** en Pensilvania, el 51 % de 993 eventos de radiología fueron de paciente o lado
  equivocado. Las imágenes con lado o proyección mal marcados son de los errores de mayor riesgo. La foto del paciente
  junto al estudio aumentó la detección de errores de paciente.
- **Operación de un centro de imágenes:** estudios previos visibles al instante (la RCR del Reino Unido pide menos de
  3 s), comparación con el previo, tiempo de entrega del informe (TAT) como indicador, segunda lectura o revisión entre
  pares, y portal o enlace para que el paciente reciba su resultado.
- **Visores abiertos:** OHIF (sobre Orthanc con DICOMweb) trae protocolos de presentación, medidas y seguimiento; es
  la opción D1-B del plan.

## 3. Lo que ya tiene Ecognia y lo que le falta (revisado en el código el 17-dic)
**Ya tiene:**
- estados solicitado → en proceso → completado → informado → entregado, más cancelar y reabrir;
- bitácora de casi todas las acciones (crear, estado, subir, ver o descargar imagen, collage guardado o editado,
  informe, PDF, envíos, ZIP, IA, purga);
- informe con plantillas, firma, corrección con motivo (versión +1), versiones firmadas, QR y verificación pública;
- comparar con estudios previos en el visor;
- aviso por correo al administrador al crear un estudio urgente.

**Le falta (huecos frente a un RIS/PACS):**
| # | Hueco | Principio |
|---|---|---|
| F1 | **Hallazgo crítico con circuito cerrado:** marcar el informe como crítico, avisar al médico que lo pidió y registrar quién lo recibió y cuándo. Hoy solo hay «urgente» al crear, por correo y sin acuse. | P0 |
| F2 | **Lado y región** (derecho, izquierdo, bilateral) en el estudio, visible en la lista de trabajo, el visor, el collage y el informe; aviso si el texto del informe dice otro lado. | P0 |
| F3 | **Collage unido al informe:** qué collage o imágenes clave van con cada versión firmada, para que el PDF y el envío lleven exactamente lo que el médico vio al firmar. | P0 |
| F4 | **Conciliación e idempotencia** del plan pacs-dicom: unión por número + ID y bandeja sin asignar. Espera D1–D8. | P0 |
| F5 | **Adenda:** después de entregado, una nota agregada sin reescribir el informe original, que también se avisa al paciente o al médico. Hoy la corrección crea otra versión. | P1 |
| F6 | **Medidas del ecógrafo (DICOM SR)** al informe (pacs-d6), con revisión del médico antes de firmar. | P1 |
| F7 | **Indicadores:** tiempo de cada paso (orden → imágenes → informe → entrega), pendientes por médico y por modalidad. | P1 |
| F8 | **Segunda lectura o revisión entre pares**, opcional por modalidad. | P2 |
| F9 | **Foto del paciente** junto al estudio en el visor y en la conciliación. | P2 |

## 4. El agente ideal: `auditor-pacs-flujo` (prefijo `PAC`)
**Qué es:** el auditor del recorrido clínico de imágenes. No reemplaza a `auditor-collage` ni a `auditor-editor-pdf`;
los llama cuando un hallazgo es de geometría o de fidelidad del PDF.

**Cómo trabaja:**
1. Lee esta propuesta, `docs/plan-pacs-equipos.md`, la ficha `docs/modulos/pacs.md`, `docs/sistema-ecognia.md` y la skill
   `ecognia-arquitectura`. Pregunta al mapa (`graphify`) antes de leer código.
2. **Recorre el flujo con Playwright y datos ficticios** como cada rol (recepción, técnico, médico, administrador):
   crear estudio → subir o recibir imágenes → collage → informe → firmar → corregir → enviar.
3. **Revisa la base después de cada paso:** estado, fechas, bitácora, versiones, archivos y entregas.
4. **Cuando exista pacs-d1:** usa un equipo DICOM simulado (pynetdicom: `findscu`, `storescu`) contra un Orthanc de
   prueba para la lista de trabajo, el envío repetido (que no duplique) y los casos que van a la bandeja.
5. Entrega `docs/auditoria/pacs-flujo.md`: un caso por fila con paso, rol, esperado, real, evidencia (captura, consulta
   o línea de código), causa y arreglo propuesto. No cambia código: los arreglos van por `reparador-funciones`.

**Invariantes que comprueba (cada una es un caso de prueba):**
- **I1 · Paciente correcto:** toda imagen, collage, informe, PDF y envío pertenece al mismo estudio y paciente. Nada se
  une por adivinanza; lo dudoso va a la bandeja.
- **I2 · Un estado a la vez y sin saltos:** no hay informado sin informe firmado, ni entregado sin entrega registrada,
  ni imágenes en un estudio cancelado.
- **I3 · Todo deja rastro:** cada acción clínica (ver, descargar, collage, firmar, corregir, enviar, conciliar, aviso
  crítico) está en la bitácora con usuario, fecha y estudio; las exportaciones, en modo estricto.
- **I4 · Lo firmado no cambia:** una versión firmada no se edita; corregir crea otra con motivo; el PDF verificado por QR
  es el de esa versión, con sus imágenes clave (F3).
- **I5 · Collage fiel:** la receta guardada vuelve a armar la misma lámina; reemplazar deja la anterior en la papelera;
  el collage del PDF y del envío es el vigente al firmar.
- **I6 · Permisos por acción:** ver, crear, editar, informar, eliminar y configurar responden 403 a quien no los tiene,
  y la pantalla no muestra el botón.
- **I7 · Privacidad:** ninguna imagen, DICOM, informe o firma sale por una URL pública; el enlace del paciente es de un
  solo uso y vence.
- **I8 · Idempotencia del puente (pacs-d1):** el mismo `SOPInstanceUID` dos veces no duplica; el puente con clave
  revocada no entra.
- **I9 · Críticos cerrados (con F1):** todo hallazgo crítico tiene aviso y acuse dentro del tiempo definido.
- **I10 · Lado coherente (con F2):** el lado del estudio, el del collage y el del informe coinciden.

**Herramientas:** Read, Glob, Grep y Bash (Playwright, psql a la base `e2e` ficticia, pynetdicom en pacs-d1). Sin
Edit ni Write sobre el código, igual que los demás auditores.

**Cuándo se corre:** al cerrar cada ronda de PACS, en cada ronda pacs-d* del plan de equipos y dentro de `/auditar`
(el orquestador junta sus hallazgos `PAC`).

**Además:** una skill corta `ris-pacs-flujo` en `.claude/skills/` con el conocimiento del dominio (IHE, DICOM SR,
críticos, lado) para que el agente y quien construya PACS hablen lo mismo; y ampliar `auditor-collage` con una sección
«acciones del collage» que remita a I5.

## 4b. Ticket de resultados y portal del paciente (R1–R4, aprobados el 17-dic-2026)
**De dónde sale el número:** lo crea Ecognia al facturar (el número del estudio, p. ej. `US-2026-000123`) y viaja **hacia**
el ecógrafo por la lista de trabajo (plan de equipos); las imágenes vuelven con ese mismo número. El equipo no inventa el
ID: así nadie lo teclea y no se mezclan pacientes.
- **R1 · Segundo ticket, aparte de la factura** (Carlos: «para que no se mezcle»). La factura queda solo fiscal (e-NCF,
  QR de la DGII). Al cobrar un estudio de imágenes sale un **ticket de resultados** en la misma impresora (80 o 58 mm,
  y en carta o A5 si se pide) con:
  - nombre de la clínica, paciente (nombre e iniciales del documento), estudio, fecha y **fecha estimada de entrega**;
  - **número del estudio con código de barras** (el técnico lo escanea en los equipos sin lista de trabajo);
  - **QR al portal** y la **clave de acceso** (6 a 8 caracteres, sin letras que se confundan);
  - cómo entrar: «Escanee el QR o entre a … con su número de estudio, la clave y su fecha de nacimiento».
  Se reimprime desde la factura o el estudio (con permiso, queda en la bitácora) y se puede mandar por WhatsApp.
- **R2 · Portal del paciente:** se entra con el QR o con número + clave + **fecha de nacimiento** (segundo dato).
  Muestra el estado («en proceso», «listo») y, cuando el informe está **firmado, vigente y la factura cobrada**
  (fin-13), descarga el PDF, el collage y las imágenes; luego la adenda (F5) debajo del informe. Cada entrada y
  descarga va a la bitácora y el estudio pasa a «Entregado» la primera vez que el paciente descarga.
- **R3 · Seguridad (Ley 172-13):** la clave es **por estudio**, se guarda cifrada (hash), **vence** (90 días, lo mismo
  que la vigencia de las imágenes si es menor) y se puede **regenerar** (la anterior deja de servir); límite de intentos
  por conexión y por estudio; nada clínico en la URL. Una cuenta permanente con todos los estudios queda para después,
  si Carlos la pide.
- **R4 · Encender fin-13** (factura primero), que une la factura, la orden y el estudio. Antes: dar «Atender sin
  factura» y «Aprobar crédito a clientes» y cargar empresas, ARS y convenios con crédito; después poner `fin13_desde`.

## 5. Rondas propuestas
| Ronda | Contenido |
|---|---|
| **pacs-ag1** | Crear el agente `auditor-pacs-flujo` y la skill `ris-pacs-flujo`; correrlo sobre lo que hay hoy (I1–I7) y traer el informe de hallazgos a Carlos |
| **pacs-m1** | Arreglos P0 que Carlos apruebe del informe, más F2 (lado) y F3 (collage unido a la versión firmada) |
| **pacs-m2** | F1 (hallazgo crítico con circuito cerrado) y F5 (adenda) |
| **pacs-r1** | R1 ticket de resultados aparte (migración: clave por estudio con hash y vencimiento), reimprimir y enviar por WhatsApp |
| **pacs-r2** | R2 y R3 portal del paciente (QR o número + clave + nacimiento), descargas con bitácora y «Entregado» al descargar; R4 se coordina con Carlos (fecha `fin13_desde`) |
| **pacs-d0 … d6** | El plan de equipos (cuando Carlos apruebe D1–D8), con el agente revisando I8 en cada ronda |
| **pacs-m3** | F7 indicadores, F8 segunda lectura y F9 foto del paciente, si Carlos los aprueba |

## 6. Decisiones (aprobadas por Carlos el 17-dic-2026, con lo recomendado)
- **A1 · Crear el agente y la skill** (pacs-ag1). Recomendado: sí; solo lee y mide.
- **A2 · Hallazgo crítico (F1):** quién recibe el aviso (el médico que pidió el estudio, recomendado; o recepción), por
  qué canal (campana + correo + WhatsApp) y en cuánto tiempo hay que confirmarlo. **Resuelto en pacs-m2 (22-dic):** acuse
  registrado y 60 min, luego correo al administrador (`docs/modulos/pacs.md` §«pacs-m2»).
- **A3 · Lado y región (F2):** obligatorio solo en los estudios que lo necesitan (mamas, extremidades, riñones,
  tiroides…), recomendado; u obligatorio en todos.
- **A4 · Adenda (F5):** mantener solo la corrección por versión, o agregar la adenda después de entregado (recomendado).
- **A5 · Orden:** primero pacs-ag1 y los P0 (recomendado), y luego el plan de equipos cuando estén D1–D8.
- **R1–R4:** ticket de resultados aparte, portal con número + clave + fecha de nacimiento, clave por estudio que vence y
  se regenera, y encender fin-13 antes de pacs-r2. Orden: pacs-ag1 → pacs-m1 → pacs-r1 → pacs-r2 → pacs-m2 → equipos.
- **Siguen pendientes:** A2 en detalle (canal y minutos para confirmar un crítico) se propone en pacs-m2; D1–D8 del plan
  de equipos.

## Fuentes
- IHE Radiology: [perfiles](https://profiles.ihe.net/RAD/), [SWF.b](https://ihe.net/uploadedFiles/Documents/Radiology/IHE_RAD_Suppl_SWF.b.pdf),
  [IRWF.b](https://ihe.net:443/uploadedFiles/Documents/Radiology/IHE_RAD_Suppl_IRWF.b.pdf), [Scheduled Workflow](https://wiki.ihe.net/index.php/Scheduled_Workflow).
- DICOM: [plantillas OB-GYN (PS3.16)](https://dicom.nema.org/medical/dicom/current/output/chtml/part16/sect_OB-GYNReportTemplates.html),
  [plantillas de ultrasonido (PS3.17)](https://dicom.nema.org/medical/dicom/2024c/output/chtml/part17/chapter_I.html),
  [SR de Philips por modelo](https://www.philips.com/c-dam/b2bhc/master/support/Customer-Support/system-dicom-sr-readme-2020.pdf).
- Medidas automáticas: [Radiology Business](https://radiologybusiness.com/topics/health-it/medical-informatics/auto-filling-ultrasound-software-decreases-error-radiology-reports).
- Comunicación de hallazgos: [ACR, parámetro de práctica](https://gravitas.acr.org/PPTS/GetDocumentView?docId=74),
  [ACR, informe accionable](https://acr.org/Practice-Management-Quality-Informatics/Imaging-3/Imaging-Value-Chain/Communication),
  [ACEP](https://acep.org/patient-care/policy-statements/interpretation-of-imaging-diagnostic-tests),
  [informe estructurado y críticos](https://pmc.ncbi.nlm.nih.gov/articles/PMC7387326).
- Seguridad del paciente: [Pennsylvania Patient Safety Advisory](https://patientsafety.pa.gov/ADVISORIES/Pages/201809_WrongSiteRadiology.aspx),
  [errores de identificación](https://pmc.ncbi.nlm.nih.gov/articles/PMC3649044), [foto del paciente](https://pmc.ncbi.nlm.nih.gov/articles/PMC3708142).
- Operación: [RCR, guía PACS/RIS](https://www.rcr.ac.uk/media/zhrbbplx/rcr-publications_guidelines-and-standards-for-implementation-of-new-pacs-ris-solutions-in-the-uk_june-2011.pdf),
  [RCR, IA en RIS y PACS](https://www.rcr.ac.uk/media/hu2f3pn5/rcr-publications_integrating-artificial-intelligence-with-the-radiology-reporting-workflows-ris-and-pacs-_march-2021.pdf).
- Visor: [OHIF](https://docs.ohif.org/), [plugin OHIF de Orthanc](https://orthanc.uclouvain.be/book/plugins/ohif.html).
