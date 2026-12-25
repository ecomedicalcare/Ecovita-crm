# lim-0 · Inventario del CRM viejo en Ecognia (9-dic-2026)

Lista cerrada de cada conexión, texto y dato del CRM PHP que queda en Ecognia, con su acción en lim-1 o lim-2. La lista
línea por línea (comentarios, código y textos a la vista) está en `docs/modulos/limpio-anexo.md`, generada con
`node tools/inventario-crm-viejo.mjs` (`--resumen` solo da los totales). Se vuelve a correr al cerrar lim-1: la sección
«Viejo» del anexo tiene que quedar vacía.

**Totales del 9-dic:** 865 archivos revisados · 75 textos a la vista (37 usan «CRM» como nombre de Ecognia) · 115 líneas
de código · 1218 líneas de comentario · 14 archivos de `/migracion` o generados, que se van enteros.

## 1. Decisión de Carlos (9-dic-2026)

> «Lo único que quiero conservar son los datos de los pacientes, para no tener que agregarlos nuevamente.»

Por eso **D1 cambia**: al vaciar se queda la **ficha de cada paciente** y nada más del CRM viejo. Lo que se queda y lo
que se borra está en §4.

## 2. Conexiones en tiempo de ejecución (lim-1)

| # | Qué | Dónde | Acción en lim-1 |
|---|---|---|---|
| C1 | Conexión al MySQL viejo | `DB_HOST/PORT/NAME/USER/PASSWORD` en `apps/api/src/lib/env.ts` y `.env.example`; `mysql2` en `apps/api/package.json`; `migracion/mysql.ts` | Se borran después de la copia final de pacientes (D4) |
| C2 | Imágenes pedidas al CRM | `CRM_PUBLICO_URL` (por defecto `https://ecomedicc.do`) en `lib/env.ts:19`; `lib/imagenes.ts:48`; `migracion/archivos/copiar.ts` | ✅ lim-1b. Se borran; sin archivo propio se muestra el vacío del kit |
| C3 | Enlaces al CRM desde la web | `VITE_CRM_PUBLICO_URL` y `lib/crm-pendiente.ts`, usados en `configuracion/Paneles.tsx:37,51-52`, `configuracion/PaginaCentro.tsx:36`, `medicos/api.ts:65` (firma) y `marco/PaginaPendiente.tsx` (ruta comodín de `main.tsx:111`); claves `crm:` de `packages/shared/src/menu-ecognia.ts` | ✅ lim-1b. `crm-pendiente.ts` se vacía y se borra; cada función que falta queda como «pendiente de Ecognia» en su módulo, sin enlace |
| C4 | Pantalla `/migracion` | `modulos/migracion/*` (10 áreas: seguridad, sistema, clínico, contabilidad, finanzas, inventario, agenda, historia, documentos, PACS) y `api/migracion/{copiar,vaciar,archivos}` | Queda solo la copia de **pacientes** hasta la copia final (D4); después se borra |
| C5 | **Migraciones del esquema** | La misma pantalla aplica `sql/pg` (`aplicarEsquema`, `api/migracion/esquema`) | ✅ lim-1a: pantalla `/base-datos` (módulo `basedatos`, solo superadmin, en Ctrl+K). Siguen aplicándose solas al arrancar la API |
| C6 | Envíos automáticos apagados «hasta el corte» | Interruptor `ecognia_envios_automaticos` en `agenda/avisos/programados.ts:34`, `resumenDiario.ts:19`, `pacs/retencion/recordatorio.ts:18`; aviso en `configuracion/hub/Viaje.tsx:21` | Se enciende el día del corte (D6) y el interruptor se borra |
| C7 | Página web de la clínica | `clinic_website` por defecto `https://ecomedicc.do` en `configuracion/clinica.ts:17`; `APP_URL` = `medicrm.ecomedicc.do` | ✅ lim-1b. El valor por defecto queda vacío; la clínica lo escribe en Mi empresa |
| C8 | `legacy_id` | Casi todas las tablas copiadas | Se dejan en la base (no estorban); el código deja de leerlas en lim-1 |

## 3. Textos a la vista

**Hablan del CRM viejo (se quitan en lim-1):** 38 filas «Viejo» del anexo. Las principales:

- **Imágenes y archivos:** «Esta imagen todavía no se copió del CRM» en `pacs/imagenes/ver.ts:20` y
  `evaluaciones/archivos.ts:54`; PACS `estudio/Control.tsx:22`, `visor/Comparar.tsx:42`, `visor/Escenario.tsx:74` y
  `historia/Actual.tsx:20`; `evaluaciones/form/Adjuntos.tsx:58-59` y `Conclusion.tsx:69`; `notas/episodio/Estudios.tsx:30-31`.
  Todos pasan al vacío del kit («Sin imagen»), que desaparece cuando no quedan archivos viejos (§4).
- **Convivencia:** `pacientes/form/Pasos.tsx:133`, `gastoexpress/comprobante.ts:77`, `contabilidad/Periodos.tsx:100`,
  `items/ModalPapelera.tsx:27`, `usuarios/edicion.ts:25`, `evaluaciones/ModalAgenda.tsx:25`,
  `configuracion/secciones/NotaEvolucion.tsx:56`.
- **Correo:** `acceso/correo.ts:40` (pie con el CRM viejo).

**Usan «CRM» como nombre de Ecognia (D7):** 37 filas «Nombre» del anexo: correos de `acceso/solicitud.ts`,
`verificacionCorreo.ts`, `usuarios/alta.ts`, `solicitudes.ts`, `perfil/cuenta.ts` y `admin.ts`, y «usuario del CRM» en
Médicos y Sucursales.

**Comentarios (1218 líneas):** no se ven, pero se limpian en lim-1 los que mandan a leer o comparar el PHP; los que solo
explican de dónde vino un dato se quedan hasta que cada módulo pase su fase M0.

## 4. Datos: qué se queda y qué se borra (lim-2)

| Se queda | Cómo |
|---|---|
| `clinico.pacientes` | La ficha completa (nombre, cédula, sexo, nacimiento, contacto, dirección…). `foto` queda vacía (D1c) y `empresa_id` según D1b |
| `clinico.paciente_seguros` + `finanzas.ars` | El seguro de cada paciente y el catálogo de ARS que lo sostiene |
| Lo hecho en Ecognia | Usuarios y permisos, Mi empresa, sucursales y la configuración. No vienen del CRM viejo (D2) |

**Se borra todo lo demás:** citas, historia, notas, evaluaciones, documentos médico-legales, certificados, PACS
(estudios, informes e imágenes), ventas, caja, NCF usados, contabilidad con asientos, inventario con movimientos, gastos,
bitácora de la copia y los archivos copiados en `Ecognia/`. El vaciado (`tools/limpiar-datos.mjs`) corre en producción
solo con la confirmación escrita de Carlos y después de su respaldo.

### 4b. Por confirmar con Carlos antes del 30-dic (lim-2)

`tools/limpiar/tablas.mjs` clasifica las 236 tablas (48 agregadas el 23-dic). Estos son los puntos que no salen directo de D1 y D2; el script usa
el default de la derecha hasta que Carlos diga otra cosa:

| | Tabla | Default propuesto |
|---|---|---|
| V1 | Médicos (`clinico.medicos`, horarios y ausencias) | **Se quedan**, con su foto, firma y sello |
| V2 | Clientes y proveedores (`finanzas.contactos`) | **Se quedan** como directorio, sin sus facturas |
| V3 | Personal de la clínica (`nomina.empleados`, cargos, salarios) | **Se quedan**: no es historia clínica |
| V4 | Empresas de salud ocupacional y su tarifario | **Se borran** (sigue D1b) |
| V5 | Artículos de inventario | **Se quedan con existencia 0**: el 1-ene se carga el conteo inicial |
| V6 | Catálogo de cuentas y bancos | **Se quedan**; saldos de bancos en 0 y la apertura se hace con un asiento el 1-ene |
| V7 | Secuencias NCF, bloques del POS y numeración | **No se reinician**: un NCF nunca se repite ante la DGII |
| V8 | Bitácora (`sistema.auditoria`) | **Se borra**; el vaciado queda como primer registro |
| V9 | Fotos de pacientes subidas en Ecognia antes del corte | **Se borran** con la carpeta `pacientes/` (sigue D1c) |
| V10 | Nómina, Honorarios y Ponche (23-dic, **aprobado por Carlos**) | **Se borran** las nóminas, recibos, liquidaciones, préstamos, declaraciones, marcas de ponche y honorarios calculados; **se quedan** empleados, turnos y su asignación, conceptos, relojes y dispositivos, ajustes del ponche y acuerdos y reglas de honorarios |
| V11 | Equipos de PACS (23-dic, **aprobado por Carlos**) | **Se quedan** el puente, los equipos, las frases, las versiones de plantillas y «Lo que recuerdo» del asistente (no guarda pacientes); **se borran** la bandeja sin asignar, eventos, códigos de vinculación, medidas, mapas, adendas, críticos y mediciones de IA |
| V12 | Documentos (23-dic, **aprobado por Carlos**) | **Se quedan** los diseños de hoja y las paletas; **se borran** las visitas del portal, los consentimientos de cita y los registros de validación del QR |

### 4c. El 30 de diciembre, paso a paso (lim-2)

1. Carlos hace el **respaldo completo** de la base (`/base-datos` › Respaldos › «Crear respaldo ahora» y «Descargar», o
   `pg_dump -Fc`) y lo guarda fuera del servidor y del repositorio. Se comprueba que abre con
   `node tools/restaurar-respaldo.mjs ARCHIVO.eco`. **También copia por FTP la carpeta privada de archivos:** el respaldo
   de la base no trae las imágenes y el paso 4 borra las carpetas clínicas.
2. Copia final de pacientes desde `/migracion` (D4) y revisión de la ficha de algunos pacientes.
3. **Plan sin cambios:** `node tools/limpiar-datos.mjs`. Muestra qué se borra, qué se queda, qué se reinicia, las carpetas
   de archivos y los puntos de §4b. Se detiene si hay una tabla sin clasificar o una referencia que se rompería.
4. Con la confirmación escrita de Carlos: `node tools/limpiar-datos.mjs --ejecutar --respaldo RUTA_DEL_RESPALDO
   --confirmo "VACIAR <base>"`. Exige un respaldo de menos de 24 h y el nombre exacto de la base. Todo va en una sola
   transacción: si algo falla, no cambia nada. Después borra las carpetas clínicas de la carpeta privada de archivos.
5. Se encienden `ecognia_envios_automaticos` y se apaga el envío del sistema anterior.
6. Siguiente ronda: se borran `/migracion`, las variables `DB_*` y `mysql2`.

**Ensayo con 147 migraciones (23-dic):** con las 48 tablas nuevas sin clasificar, el script se negaba a correr. Ya
clasificadas, en una base ficticia con dos pacientes, un seguro, una cita, un estudio, una imagen sin asignar, un puente,
un equipo, un empleado y una nómina: sin respaldo o con otra base se niega; con las tres llaves vacía 141 tablas en una
transacción, conserva pacientes, seguro, puente, equipo y empleado, borra cita, estudio, bandeja y nómina, y la cita
siguiente vuelve a ser la 1. Si se agrega una migración con tablas nuevas antes del 30-dic, hay que clasificarlas.

**Probado con datos ficticios (10-dic):** sin las tres llaves se niega. La primera corrida falló dentro de la transacción y
no cambió nada; ahora vacía 109 tablas, conserva al paciente y su seguro (sin empresa ni foto), reinicia la numeración
(la cita siguiente es la 1), mantiene usuarios, médicos, configuración y las 96 migraciones, y borra solo la carpeta
`pacientes/`.

## 5. La «Agenda conectada»

**En el código no hay sincronización:** los únicos crons son `agenda` (recordatorios) y `padron`, y ninguna ruta de la API
recibe escrituras del PHP. Lo más probable es una copia manual desde `/migracion` › Agenda, que trae lo nuevo del CRM
cada vez. Para confirmarlo en producción, Carlos (o quien tenga acceso a la base) corre:

```sql
-- ¿Cuándo y quién copió desde /migracion?
SELECT creado_en, usuario_id, descripcion FROM sistema.auditoria
 WHERE accion = 'migracion_copia' ORDER BY creado_en DESC LIMIT 20;
-- Citas que vinieron del CRM viejo y la más nueva
SELECT count(*), max(fecha) FROM agenda.citas WHERE legacy_id IS NOT NULL;
```

Si la fecha de la última copia coincide con las citas «nuevas», la causa es la copia. Sea cual sea, lim-1 la corta.

## 6. Decisiones de Carlos

| | Decisión | Respuesta |
|---|---|---|
| D1 | Qué se queda | ✅ Solo la ficha de los pacientes y su seguro (9-dic) |
| D1b | Empresa de cada paciente | Sin respuesta: se aplica lo recomendado, **no se conserva** (`empresa_id` vacío) |
| D1c | Foto del paciente | ✅ No se conserva (10-dic) |
| D2 | Algo más hecho a mano | ✅ No (10-dic): queda solo lo de §4 |
| D3 | Formulario de citas | ✅ **Las dos** (10-dic): un script para la página web de la clínica, que reemplaza el formulario de `procesar-cita.php` y envía a `POST /api/publico/cita`, y la página `/reservar` de Ecognia para enlazarla en redes sociales |
| D3b | Cancelar o cambiar desde el correo | ✅ **Sí** (Carlos, 10-dic): enlace privado «Mi cita» en el correo; cambia día y hora o cancela; si elige una hora ocupada, aviso para que no choque. Hecho en lim-3b |
| D4 | Datos viejos | ✅ Copia final de pacientes el día del corte y después `/migracion` se borra (10-dic) |
| D5 | Foto, firma y sello (lim-5) | ✅ Carlos pidió seguir con lim-5 (10-dic): adelantada a la Parte A |
| D6 | Día del corte | ✅ **30 de diciembre de 2026** (10-dic). Ese día: copia final de pacientes, vaciado (lim-2), se encienden `ecognia_envios_automaticos` y se apaga el envío del PHP. Ecognia arranca limpio el 1-ene-2027 |
| D7 | «CRM» → nombre correcto | ✅ Sí (10-dic), sin nombres dobles: regla «Un solo nombre por lugar» en `docs/marca-ecognia.md` §2 |

**Ojo con la copia final (D4):** la copia se empareja por `legacy_id`. Si en Ecognia se corrige la ficha de un paciente
que vino del CRM viejo, la copia final la vuelve a dejar como estaba allá. Lo creado solo en Ecognia no se toca.

**Hecho en lim-1b (10-dic):** sin `CRM_PUBLICO_URL` ni imágenes pedidas o buscadas en copias del sistema anterior
(`lib/imagenes.ts` solo sirve `ecognia:`); sin `crm-pendiente.ts` ni botones «Abrir en el CRM» (Configuración, firma del
médico, módulos pendientes); los 38 avisos «sigue en el CRM» fuera; «CRM» cambiado según la regla de un solo nombre
(37 textos y correos); `tools/extraer-menu.mjs` borrado; regla dura en `sin-sistema-anterior.mjs --tope`. Queda a
propósito: `DB_*` y `mysql2` hasta la copia final del 30-dic; el lema «CRM clínico» bajo el logo de acceso (describe
qué es Ecognia, no es un nombre doble); el permiso `puede_ver_compatibilidad_php` (se quita con una migración en lim-2).
**Pendiente nuevo:** la foto del paciente no se podía subir en Ecognia: resuelto en lim-5.

**Hecho en lim-3 (10-dic):** página pública `/reservar` (servicio → día y hora libres → datos → confirmar) con la cabecera
de la clínica; endpoint `GET /api/publico/cita/horas` que solo da la hora y si está libre; reglas en
`packages/shared/src/reserva-web.ts` (las mismas en el navegador y en la API); verificación humana con las claves del
login (Turnstile o reCAPTCHA) y, sin claves, en producción no se aceptan reservas; la cita guarda cédula o pasaporte y
revisa que la hora quepa en el horario y no choque. Script `reservar.js` para la página web: `data-ecognia-reservar`
abre `/reservar` y `form[data-ecognia-cita]` envía el formulario que ya tiene la web sin salir de ella. En
Configuración → Horarios, la tarjeta «Reserva en línea» copia el enlace y el script. **Lo que hace Carlos el día del
cambio:** poner el dominio de la web en `WEB_RESERVA_ORIGENES`, agregarlo a la clave de Turnstile o reCAPTCHA, pegar el
script en ecomedicc.do y quitar el `action` a `procesar-cita.php`.

**Hecho en lim-5 (10-dic):** se sube, se cambia y se quita en Ecognia la foto en Mi perfil y en la cuenta de cada usuario
(superadmin), la foto, la firma y el sello del médico (su ficha → «Foto, firma y sello») y la foto del paciente (al editar
su ficha). La pieza `components/ecognia/SubirImagen` recorta la foto cuadrada al centro (600 px, JPG) y achica firma y
sello (900 px, PNG con fondo transparente); muestra cómo quedará antes de guardar. La API (`lib/imagenPersona.ts`) revisa
que sea PNG, JPG o WEBP de menos de 1 MB, la guarda en la carpeta privada y deja cada cambio en la bitácora. Mi empresa
ya subía logos, firma y sello. La web ya no acepta rutas de imagen del dominio anterior.

**Orden hasta el 30-dic:** lim-1 (cortar conexiones, con el esquema movido a Configuración) → lim-3 (script de la web y
`/reservar`) → lim-5 → lim-2 preparado y probado con datos ficticios → el 30-dic, respaldo de Carlos, copia final de
pacientes y vaciado con su confirmación escrita.

**Hecho en lim-3b (10-dic-2026, D3b):** el correo de confirmación y el recordatorio llevan el botón «Cambiar o cancelar mi
cita». Abre `/mi-cita?c=…` (código = número de la cita + firma HMAC con la clave del servidor; no se guarda en la base).
El paciente ve su primer nombre, el servicio, el día, la hora y el estado, y puede:
- **Cambiar el día y la hora:** calendario con las horas libres y las **ocupadas** (no se eligen; al tocarlas sale el
  aviso «Esa hora ya está ocupada por otra cita…»). La API repite todas las reglas (rango de días, horario, tope del día,
  choque por médico, sala o equipo, con el candado del día) y responde 409 `ocupada` si se acaba de ocupar. Los
  recordatorios ya enviados se reinician para la hora nueva.
- **Cancelar:** con un paso de confirmación.

No se puede si la cita está cancelada, atendida, pagada o facturada, ni dentro de las horas antes que fija Configuración
→ Horarios → «Cambios del paciente (horas antes)» (2 por defecto). Todo queda en el historial de la cita y en la
bitácora, y avisa al paciente (correo) y a la administración (correo y WhatsApp de «nueva cita»).

**Hecho en lim-4 (12-dic-2026, prueba de corte):** `e2e/flujos/11-corte.spec.ts`, que corre en el CI con cada PR.
- Alta de punta a punta con datos ficticios: paciente, médico, estudio (con su categoría y unidad) y una cita con ese
  paciente, médico y estudio; todo se lee de vuelta de la API.
- Las 40 rutas fijas del menú con toda salida fuera del equipo local cortada: cero peticiones al dominio anterior o a
  páginas `.php`, cero enlaces o formularios que lleven allí y cero respuestas 5xx.
- La API no lee el MySQL viejo fuera de `/migracion` (búsqueda en `apps/api/src`), así que nada creado en el sistema
  anterior puede aparecer en Ecognia; el candado `tools/auditoria/sin-sistema-anterior.mjs` lo mantiene.
