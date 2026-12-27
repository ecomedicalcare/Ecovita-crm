# Plan: equipos de imágenes conectados al PACS de Ecognia (pacs-dicom)

> Propuesta del 14-dic-2026, pedida por Carlos: que el ecógrafo y los demás equipos manden sus imágenes **directo** al
> estudio del paciente en Ecognia, sin descargar ni subir archivos a mano, y unidas al ID correcto. Se diseña desde cero
> en Ecognia. **Aprobado (Carlos, 22-dic-2026, «Procede»): D1–D8 y N1–N4 como se recomendaron (§8).** pacs-d1 hecha
> (§10); la lista de equipos (§9) hace falta antes de pacs-d2.

## 1. Cómo está hoy
- El estudio se crea en Ecognia (`/pacs/nuevo`) con su número (`numero_estudio`, por ejemplo `US-2026-000123`).
- Las imágenes se exportan del equipo (USB o carpeta) y se suben a mano (`pacs/imagenes/subir.ts`: JPG, PNG, GIF,
  WEBP o PDF hasta 25 MB). Riesgos: imagen subida al paciente equivocado, nombre tecleado distinto en el equipo,
  pérdida de calidad al exportar a JPG y tiempo del técnico.
- El sitio corre en SmarterASP (IIS compartido): **no puede escuchar DICOM** (protocolo propio, puerto 104/4242) ni
  guardar estudios pesados. Por eso hace falta una pieza en la clínica.

## 2. Cómo lo hacen los sistemas modernos (estándar DICOM, IHE «Scheduled Workflow»)
1. **Lista de trabajo (Modality Worklist, MWL):** el equipo pregunta «¿qué pacientes tengo hoy?» y recibe nombre, ID,
   fecha de nacimiento, sexo, estudio y **número de acceso** (AccessionNumber). El técnico solo elige; nada se teclea.
2. **Envío (C-STORE):** al terminar, el equipo manda las imágenes DICOM con esos mismos datos dentro de cada archivo.
3. **Unión por ID:** el PACS une cada imagen al estudio por el número de acceso y comprueba el ID del paciente.
4. **Visor DICOM web** (OHIF o similar) para ver la calidad original, cine (clips del ecógrafo), medidas y series.

La pieza estándar y libre para esto es **Orthanc** (servidor DICOM ligero, con plugins de Worklists con API REST,
DICOMweb y visor OHIF integrado). Es lo que se propone como «puente».

## 3. Arquitectura propuesta
```
 Ecógrafo / Rayos X / otros ──DICOM (red local)──▶  PUENTE PACS (mini PC en la clínica, Orthanc)
        ▲  lista de trabajo (MWL)                         │  solo sale por HTTPS (no se abre ningún puerto)
        └──────────────────────────────────────────────────┤
                                                           ▼
                                   Ecognia (API)  /api/pacs/puente/…  con clave del puente
                                   · entrega la lista de trabajo
                                   · recibe imágenes + datos DICOM y las une al estudio
                                   · visor, collage, informe, envío (lo que ya existe)
```
- **Puente PACS:** mini PC con Orthanc (servicio de Windows o Docker), IP fija en la red de la clínica, con UPS.
  Guarda el **original DICOM** (archivo de la clínica) y un disco de respaldo; copia cifrada fuera (plan de respaldos).
- **Solo conexiones de salida:** el puente consulta a Ecognia cada pocos segundos (lista de trabajo) y le envía lo
  recibido. La clínica no expone nada a internet.
- **Ecognia** guarda, por cada imagen, una versión web de calidad completa (PNG sin pérdida o JPG de alta calidad)
  en la carpeta privada de siempre, más los datos DICOM (UID del estudio, serie, instancia, equipo). Así el visor, el
  collage, el informe y el envío actuales funcionan sin cambios.

## 4. El flujo, paso a paso
1. **Recepción o la cita crea el estudio** (como hoy). Ecognia lo pone en la lista de trabajo del equipo de esa
   modalidad: PatientID = **ID del paciente en Ecognia**, nombre, nacimiento, sexo, AccessionNumber = **número del
   estudio**, procedimiento y equipo (AE Title).
2. **En el ecógrafo**, el técnico abre la lista de trabajo y elige al paciente. Los datos entran solos.
3. **Al terminar**, el equipo envía al puente (automático o con «Enviar»). El puente espera a que el estudio esté
   estable (sin imágenes nuevas por 60 s) y lo manda a Ecognia.
4. **Ecognia une por el número de estudio y comprueba el ID del paciente** (P0, seguridad del paciente):
   - coinciden → las imágenes entran al estudio; estado «solicitado» → «en proceso»; aviso «Llegaron 24 imágenes
     del Ecógrafo 1»;
   - no coinciden, falta el número o el estudio está cancelado → van a la **bandeja «Imágenes sin asignar»**. Nada
     se pega a un paciente por adivinanza.
5. **Bandeja de conciliación:** muestra la miniatura, nombre y fecha que trae el equipo y propone estudios del día;
   asignar pide confirmar viendo nombre, cédula y foto del paciente; queda en la bitácora.
6. El médico informa como hoy (visor, collage, plantillas, firma, envío).
7. **Repetir envío no duplica:** cada imagen se reconoce por su `SOPInstanceUID` (idempotencia).

## 5. Equipos según lo que soportan
| Tipo de equipo | Cómo se conecta |
|---|---|
| Con DICOM Store **y** Worklist (la mayoría de ecógrafos y rayos X digitales actuales) | Flujo completo §4 |
| Con DICOM Store sin Worklist | Se teclea el **número del estudio** en el campo ID/Accession del equipo (o se escanea su código de barras de la hoja del estudio); si falta, bandeja |
| Sin DICOM, con salida de video (equipos viejos, endoscopia, colposcopia) | Capturadora de video USB en una PC + la subida actual (o un capturador que «DICOMiza» la imagen) |
| Rayos X con CR (placas) | El digitalizador del CR es el que envía por DICOM |

Antes de comprar nada se revisa la **declaración de conformidad DICOM** de cada equipo: muchos fabricantes venden
«DICOM» o «Worklist» como licencia aparte que hay que activar.

## 6. Qué se construye en Ecognia
- **Datos (migración nueva):** `pacs.equipos` (nombre, modalidad, AE Title, IP, puerto, con o sin lista de trabajo,
  activo); en `pacs.estudios`: `study_instance_uid`, `equipo_id`, `origen` (manual | equipo); en `pacs.archivos`:
  `sop_instance_uid` único, serie, número de instancia, `es_cine`; `pacs.sin_asignar` (bandeja); `pacs.puente_eventos`
  (último contacto, cola, errores).
- **API del puente** (`/api/pacs/puente/…`), con una **clave del puente** (una por clínica, con alcance solo PACS,
  vencimiento, revocable; la idea de claves de `plan-integraciones.md` §2.2): `lista-trabajo`, `recibir`, `estado`.
  Cada uso a la bitácora; sin permisos de usuario más allá de eso.
- **Pantallas:**
  - Configuración › PACS › **Equipos**: alta, prueba de conexión (el puente hace C-ECHO y lo informa) y estado.
  - **Estado del puente**: en línea o no, último envío, cola, errores (con aviso si se cae).
  - PACS › **Imágenes sin asignar** (con permiso `puede_editar_pacs`).
  - En el estudio: «Llegó del Ecógrafo 1 · 10:32 · 24 imágenes · 2 clips», y clips en el visor.
- **El puente** (`tools/puente-pacs/`): configuración de Orthanc, plugin de Worklists, un script (Python o Lua de
  Orthanc) que consulta y envía, e instalador para Windows. Pruebas con un **equipo simulado** (storescu/findscu o
  pynetdicom) y pacientes ficticios, también en el CI.

## 7. Seguridad y ley (P0)
- Los DICOM llevan datos del paciente: carpeta privada, nunca URL pública (regla de Ecognia), cifrado en reposo en el
  puente y en el respaldo; Ley 172-13 y la retención que ya tiene PACS.
- Red: equipos y puente en una red aparte (VLAN) de la WiFi de pacientes; Orthanc con usuario y clave; solo acepta
  equipos dados de alta (AE Title + IP).
- La clave del puente solo sirve para PACS; si se roba el mini PC, se revoca desde Ecognia.
- Nada se une al paciente sin coincidir número **e** ID; lo dudoso va a la bandeja (seguridad del paciente).

## 8. Decisiones para Carlos
- **D1 · Dónde vive el original DICOM.** (A) en el puente de la clínica + respaldo cifrado, y Ecognia guarda la versión
  web de calidad completa (**recomendado para empezar**: sin servidor nuevo); (B) además un Orthanc en la nube con visor
  OHIF para ver el DICOM original desde cualquier lugar (cuando exista el servidor propio, tras el dominio).
- **D2 · ID del paciente en el equipo:** el ID de Ecognia (**recomendado**: todos lo tienen, menores incluidos) frente a
  la cédula.
- **D3 · Lista de trabajo:** el estudio entra a la lista al crearlo (**recomendado**) o al marcar «en sala».
- **D4 · Formato en Ecognia:** PNG sin pérdida (más peso) o JPG de alta calidad (calidad 95, la mitad del peso).
- **D5 · Clips del ecógrafo:** convertirlos a video MP4 para el visor (**recomendado**) o solo el primer cuadro.
- **D6 · Quién concilia la bandeja:** quien tiene `puede_editar_pacs` (**recomendado**) o solo el radiólogo.
- **D7 · Hardware del puente:** mini PC (procesador tipo N100, 16 GB, SSD de 1 TB + disco de respaldo de 2 TB) con
  UPS; o una PC que ya tenga la clínica, si está encendida siempre.
- **D8 · Orden de equipos:** primero el ecógrafo (piloto), luego el resto.

**Respuesta de Carlos (22-dic-2026, «Procede» sobre la propuesta de pacs-d1):** D1-A, D2 ID de Ecognia, D3 al crear,
**D4 PNG sin pérdida**, D5 MP4 (lo convierte el puente), D6 `puede_editar_pacs`, **D7 mini PC dedicado** con UPS, D8 el
ecógrafo primero. Y las nuevas:
- **N1:** el puente convierte el DICOM a imagen (Orthanc); la API en SmarterASP no lee DICOM.
- **N2:** la tarjeta para crear y revocar la clave del puente va desde pacs-d1.
- **N3:** pacs-d1 se construye con un equipo simulado, sin esperar el inventario.
- **N4:** pacs-d1 se abre como PR después de fusionar pacs-m2.

## 9. Lo que necesitamos de Carlos (antes del piloto pacs-d4)
22-dic: el puente es genérico; solo hace falta confirmar en el SonoScape E2 que *Configuración › DICOM* muestre Worklist (su ficha solo nombra Storage) y el AE Title del equipo.
Lista de equipos: **tipo, marca, modelo y año**; si en su menú aparece «DICOM», «Worklist» o «Store»; si están en
red (cable) y quién da soporte técnico (para activar la licencia y dar de alta el AE Title). Y la velocidad de
internet de la clínica (para clips pesados).

## 10. Rondas
| Ronda | Contenido |
|---|---|
| **pacs-d0** | Inventario de equipos y conformidad DICOM; decisiones D1–D8; compra del mini PC |
| **pacs-d1** ✅ (22-dic) | Migración 143, clave del puente (tarjeta en Configuración › PACS), API `lista-trabajo` / `recibir` / `estado`, unión por número + ID, idempotencia, bandeja (tabla); pruebas y `tools/puente-pacs/simular-envio.mjs`. Ficha `docs/modulos/pacs.md` §«Puente con los equipos» |
| **pacs-d2** ✅ (22-dic) | Puente genérico para cualquier equipo DICOM: `tools/puente-pacs/` (Orthanc + Worklists en Docker, `puente.mjs`, `instalar.ps1`, `LEEME.md`), alta de equipos en Configuración › PACS › «Equipos de imágenes» (con los AE Title sin alta), migración 144. Carlos: «debería tener una configuración para que cualquier equipo pueda conectarse»; hoy SonoScape E2, a futuro GE o SonoScape P40 Elite |
| **pacs-d3** ✅ (22-dic) | Bandeja «Imágenes sin asignar» por estudio (asignar a estudio, descartar), reproceso al dar de alta un equipo, «Llegaron del equipo» en el estudio, sin número: unir por el número escrito en el ID del paciente con «Confirmar paciente» antes de firmar (Carlos: «Solo si no hay Worklist»), vincular el mini PC con código de 10 minutos. Migración 145. Clips MP4 pasan a pacs-d3b |
| **pacs-d3b** ✅ (22-dic) | Clips del ecógrafo en MP4: el puente (Dockerfile con ffmpeg) arma el video con los cuadros del DICOM y lo manda junto al primer cuadro; Ecognia lo guarda (migración 146) y el visor lo reproduce |
| **pacs-d3c** ✅ (22-dic) | Medidas del ecógrafo (DICOM SR) al informe: el puente lee el SR y manda las medidas (`medidas`); Ecognia las une al estudio con las reglas de las imágenes (migración 147); en el informe, «Medidas del equipo» con «Llenar campos» (por nombre o siglas: DBP, LF, CC, CA, LCC, PFE…, en la unidad del campo). Carlos lo eligió en la tarjeta |
| **pacs-d3d** ✅ (22-dic) | Aviso del puente arriba de la lista de PACS (para editar o configurar PACS): sin latido en 10 min, imágenes atascadas (cola con error) e imágenes sin asignar con «Revisar». Sin migración |
| **pacs-d5a** ✅ (22-dic) | «Capturar desde el equipo» en el estudio para equipos sin DICOM: capturadora USB en la salida de video (el navegador la ve como cámara), imagen en PNG (o barra espaciadora) y clip MP4 de hasta 60 s con su primer cuadro, subidos al momento. Sin migración. Carlos: «sigue con otra fase» |
| **pacs-d4** | Piloto con el ecógrafo en la clínica (una semana, con la subida manual como respaldo) |
| **pacs-d5** | Resto de equipos; capturadora para los que no tienen DICOM |
| **pacs-d6** | Orthanc en la nube y visor OHIF. Carlos eligió la opción A (24-dic): Hetzner + Cloudflare R2. Plan: https://claude.ai/artifact/JbgMWFmwP4gmNh8GZjNaP1 (rondas d6-0 a d6e). Las medidas por DICOM SR ya se hicieron en pacs-d3c |
| **pacs-d6a** (26-dic) | `tools/pacs-nube/`: Orthanc (índice en PostgreSQL, originales cifrados en R2, autorización contra Ecognia, DICOMweb, OHIF), Caddy como única puerta, túnel de Cloudflare, `instalar.sh`, copia nocturna cifrada del índice y `prueba/probar.sh` (19 comprobaciones sin cuentas). En Ecognia: migración 167 `pacs.visor_sesiones`, `POST /api/pacs/visor_sesion` (clave `ecv_` de 30 min de un estudio, bitácora) y `POST /api/pacs/visor/validar` (lo llama Orthanc con `VISOR_CLAVE_SERVICIO`; la clave del puente sube). Falta d6-0 (cuentas de Carlos) para instalarlo de verdad |
| **pacs-d6b · d6c · d6d** (27-dic) | Puente `pacs-d6b`: `tools/puente-pacs/nube.mjs` sube cada original a `POST /instances` del visor (50 por vuelta, reintentos, la primera vez todo lo guardado) solo cuando el latido trae la dirección (`VISOR_URL`); el latido reporta `cola_nube` y lo subido → migración 168 `pacs.nube_instancias`. Botón «Visor avanzado» en el estudio (solo si el visor está configurado; da `sin_subir` si los originales aún no llegan). OHIF con el nombre, los colores y el español de Ecognia (`tools/pacs-nube/ohif-ecognia.js`). Aviso «originales esperan para subir» en la lista de PACS si la cola no baja en 1 h. Probado de punta a punta con datos ficticios: puente → nube → botón → visor. Con `VISOR_URL` vacío todo queda apagado |

## Fuentes
- Orthanc Book: [plugin de Worklists](https://orthanc.uclouvain.be/book/faq/worklist.html),
  [DICOMweb](https://orthanc.uclouvain.be/book/plugins/dicomweb.html), [OHIF](https://orthanc.uclouvain.be/book/plugins/ohif.html).
- IHE Radiology, perfil «Scheduled Workflow» (MWL + C-STORE + número de acceso).
