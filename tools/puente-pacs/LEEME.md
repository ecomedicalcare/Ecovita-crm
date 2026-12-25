# Puente PACS (pacs-d2)

El mini PC de la clínica recibe las imágenes de **cualquier equipo que hable DICOM** (ecógrafo, rayos X…) y las manda
solas al estudio del paciente en Ecognia. Plan: `docs/plan-pacs-equipos.md`. Decisiones de Carlos del 22-dic-2026.

```
Equipo ──DICOM 4242──▶ Orthanc (guarda el original) ──▶ puente.mjs ──HTTPS──▶ Ecognia /api/pacs/puente/…
   ▲ lista de trabajo (C-FIND) ◀── Orthanc Worklists ◀── puente.mjs ◀── lista-trabajo
```

## Qué hace
- **Lista de trabajo:** cada 15 s copia a Orthanc los estudios «Solicitado» o «En proceso» de Ecognia. En el equipo el
  técnico elige al paciente y entran solos su ID de Ecognia, nombre, nacimiento, sexo y el número del estudio.
- **Imágenes:** cuando un estudio lleva 60 s sin imágenes nuevas («estable»), manda cada imagen a Ecognia en PNG sin
  pérdida con sus datos DICOM. Ecognia la une al estudio solo si coinciden el número del estudio **y** el ID del
  paciente; si no, queda en «Imágenes sin asignar». Un clip va como su primer cuadro y además en **MP4** (H.264, hasta
  900 cuadros), armado con ffmpeg dentro del puente; en el estudio se reproduce en el visor.
- Las **medidas** que se toman en el equipo (DICOM SR: DBP, LF, CC…) se mandan aparte y en el informe llenan los
  campos de la plantilla con «Llenar campos». En el equipo, activa el envío del **informe estructurado (SR)**.
- **Latido:** cada 60 s avisa a Ecognia que está en línea, cuántas imágenes tiene en cola y los errores.
- Lo que falla se reintenta con espera creciente (30 s … 30 min) y no se pierde si se reinicia el mini PC.
- **Solo conexiones de salida.** No se abre nada a internet. El original DICOM queda en el mini PC (D1).

## Instalar (Windows)
1. Instala **Docker Desktop** y déjalo encendido al iniciar Windows. Conecta el mini PC por cable, con IP fija y UPS.
2. En Ecognia › Configuración › PACS › «Puente con los equipos», **Vincular con código**: sale un código de 8 letras que
   vale 10 minutos y una sola vez.
3. Copia esta carpeta al mini PC y ejecuta en PowerShell como administrador:
   `powershell -ExecutionPolicy Bypass -File .\instalar.ps1`. Pide la dirección de Ecognia y el código; el puente lo canjea por su
   clave y la guarda en su volumen (`puente-estado`).
4. En Ecognia la tarjeta del puente debe pasar a **En línea** en menos de un minuto.

## Instalar (Mac o Linux)
Docker Desktop para Mac (Apple Silicon o Intel) encendido, la Mac sin reposo automático y, en Terminal dentro de esta
carpeta, `bash instalar.sh`: hace las mismas preguntas que el de Windows. Con el firewall de la Mac activado, se permite
a Docker «aceptar conexiones entrantes».

**Guía paso a paso en Ecognia:** PACS › Guía del puente (`/pacs/guia-puente`), para Windows y Mac, con el estado del
puente en vivo y el botón «Descargar el instalador» (`/descargas/puente-pacs.zip`, lo arma `tools/empacar-puente.mjs` en
el build de la web).

## Configurar cualquier equipo
En el menú de red o DICOM del equipo se agregan dos servidores, los dos con la **IP del mini PC**, **puerto 4242** y
**AE Title `ECOGNIA`**:

| Servicio en el equipo | Para qué |
|---|---|
| Storage / Almacenamiento (C-STORE) | Mandar las imágenes al terminar |
| Worklist / Lista de trabajo (MWL, C-FIND) | Traer los pacientes del día |

Después se da de alta el **AE Title del propio equipo** en Ecognia (lo que no esté dado de alta va a la bandeja).
Algunas marcas venden DICOM o Worklist como licencia aparte: si esas opciones no aparecen, el técnico del equipo debe
activarlas. Si el equipo no tiene Worklist, se teclea el número del estudio en el campo «Accession» o «ID del estudio».

## SonoScape (E2, P40 y demás) · según sus manuales
- La ficha del **E2** trae «DICOM 3.0» de serie, pero solo nombra **Storage**. Los manuales de otros SonoScape (S22/M22)
  separan Storage, Print, **Worklist**, MPPS, Storage Commitment y Q/R, y hablan de un «módulo DICOM». En el E2 hay que
  confirmar en *Configuración › DICOM* si aparece *Worklist*; si no, la activa el distribuidor.
- **Local AE Title:** el nombre del ecógrafo (por ejemplo `SONOE2`). Ese mismo se da de alta en Ecognia.
- **Storage:** IP del mini PC, puerto 4242, AE `ECOGNIA`; botón **Echo** para probar. Envío «al terminar el examen»
  (*Send At End of Exam*) o «tras cada imagen»: los dos sirven, el puente espera 60 s sin imágenes nuevas.
- **Compresión 2D: Ninguna** (sin pérdida). Los clips pueden ir en JPEG: el puente los pasa a MP4.
- **Worklist:** misma IP, puerto y AE. *Max. Result* en 50 o más. Si el equipo filtra por «hoy», el puente ya presenta
  con fecha de hoy lo pendiente de días anteriores.
- **MPPS: apagado** (Orthanc no lo recibe y no hace falta). **Storage Commitment:** opcional; Orthanc lo acepta.

## SonoScape E2 de la clínica · lo que se vio en el equipo (fotos de Carlos, 23-dic-2026)
- *System Settings › DICOM › Dicom Service* lista los servidores (Add, Edit, Ping, **Verify**). Ya tiene uno de
  **Storage** «KONTAB» (AE `ORTHANC`, 10.0.0.7, puerto 4242) de otro sistema de Carlos: se deja como está. Se pueden
  tener varios Storage activos y el equipo manda a todos.
- El equipo **sí tiene Worklist** (botón *WorkList* en *New Patient*), pero hoy dice «Connect to Scp Failed!» porque no
  hay ningún servidor de tipo **Worklist** en la lista: con *Add* se elige *Service Type › Worklist*.
- *Local Setting*: Station Name `US_Station`, **AE Title `AE`** (genérico: conviene `SONOE2`), puerto 104. Compresión 2D
  Ninguna, clips JPEG sin pérdida y *Send at end of exam* encendido: así están bien.
- En *Report* no aparece el envío de medidas en SR: si el equipo no lo manda, las medidas no llegan y se escriben a mano.
- **Piloto 23-dic:** el puente quedó en la laptop de recepción (10.0.0.5, Wi-Fi); Kontab está en otra PC (10.0.0.7), así
  que se usa el 4242. El E2 tiene IP fija 10.0.0.50 por cable (sin tarjeta Wi-Fi). Verify falló hasta permitir en el
  firewall a `com.docker.backend.exe` y `wslrelay.exe` (el instalador ya lo hace) y poner la red como **Privada**. El
  **Ping** del E2 a la laptop siempre falla (Windows no responde pings): lo que vale es **Verify**.
- **Mismo mini PC que Kontab:** si el puente de Ecognia va en la misma PC (10.0.0.7), Kontab ya usa el 4242: el
  instalador lo detecta y usa el **4243**. En el E2 los servidores de Ecognia van con ese puerto.

## Probar sin equipo (simulador)
Con DCMTK: `echoscu IP 4242 -aec ECOGNIA` (conexión), `findscu -W IP 4242 -aec ECOGNIA -k 0008,0050="*"` (lista de
trabajo) y `storescu IP 4242 -aec ECOGNIA -aet ECO1 imagen.dcm` (envío). Contra la API, sin Orthanc:
`node simular-envio.mjs --api … --clave … --numero ECO-2026-000001 --paciente 1`.

## Seguridad
- Equipos y mini PC en una red aparte de la WiFi de pacientes. La web de Orthanc solo escucha en el propio mini PC.
- La clave del puente solo sirve para PACS, vence y se revoca desde Ecognia (si roban el mini PC, revócala).
- El disco del mini PC con BitLocker y respaldo cifrado del volumen `orthanc-datos` (Ley 172-13).
