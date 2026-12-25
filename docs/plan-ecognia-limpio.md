# Plan: Ecognia limpio y sin conexión con el CRM viejo (Carlos, 9-dic-2026)

> «Quiero que el CRM Ecognia no tenga datos de pacientes, imágenes, reportes… que este CRM esté limpio, sin ningún tipo
> de conexión con el CRM anterior. El formulario `procesar-cita.php` hay que refactorizarlo para que vaya acorde a este
> CRM.»

Este plan **es parte de `docs/plan-ui-por-modulo.md`**: sus rondas `lim-*` están intercaladas en la Parte A, y cada
módulo de la Parte B lo comprueba en su fase M0 (§6). Toma el relevo de `docs/plan-desvincular-crm.md` (des-0 … des-2
hechos). Lo que allí queda pendiente (des-3 y des-4) entra aquí. La copia de archivos de des-1 ya no se usa (§4).

**Junto con la auditoría de arquitectura** (`docs/plan-auditoria-arquitectura.md`): arq-3 (timeouts, zona horaria e
índices) va antes de lim-2, para que el arranque limpio empiece con la base ya afinada; los índices nuevos se crean con
`CREATE INDEX CONCURRENTLY` y nunca llevan datos.

## 1. Qué ve Carlos hoy (captura del 9-dic, PACS #171)

- **Datos del CRM viejo en Ecognia:** pacientes, citas, estudios de PACS, informes y facturas copiados con `/migracion`.
  En el visor de PACS sale «Esta imagen sigue en el CRM» y «Esta imagen todavía no se copió del CRM (Migración ›
  Archivos del CRM)».
- **La Agenda parece conectada:** lo que se agenda en el CRM viejo aparece también en Ecognia, y con pacientes y médicos
  pasaría lo mismo.
- **El formulario de citas de la página web** usa `php/procesar-cita.php` del CRM viejo.

## 2. Lo que dice el código (revisado el 9-dic-2026)

| Conexión | Dónde | Estado |
|---|---|---|
| **Copia del MySQL viejo** | `/migracion` (`modulos/migracion/*`, `api/migracion/{copiar,vaciar,archivos,esquema}`), variables `MYSQL_*` | Solo se copia cuando un superadmin pulsa «Copiar». La copia es repetible: cada vez trae lo nuevo del CRM. **No hay copia automática en el código** (los crons solo son `agenda` y `padron`) |
| **Imágenes pedidas al CRM** | `CRM_PUBLICO_URL` en `lib/imagenes.ts`, `lib/env.ts` y `migracion/archivos/copiar.ts` | Se usa cuando la imagen no está en la carpeta `Ecognia/` |
| **Avisos «sigue en el CRM»** | PACS (`visor/imagenes.ts`, `Comparar.tsx`, `Escenario.tsx`, `api pacs/imagenes/ver.ts`), Médicos (`ficha/Firma.tsx`), Evaluaciones (`archivos.ts`), `lib/imagenes.ts` | Archivos con `legacy_id` sin el archivo copiado |
| **Pantallas «pendiente en el CRM»** | `lib/crm-pendiente.ts` usado en Configuración (`Paneles.tsx`, `PaginaCentro.tsx`), Médicos (`api.ts`) y `marco/PaginaPendiente.tsx` | Funciones que todavía no existen en Ecognia |
| **Reserva desde la web** | Ecognia ya tiene `POST /api/publico/cita` (`modulos/agenda/web/reserva.ts`), con reCAPTCHA, `WEB_RESERVA_ORIGENES` y límite por IP | El formulario de la página sigue enviando a `procesar-cita.php`, que escribe en el MySQL viejo |
| **Columnas `legacy_id`** | Casi todas las tablas copiadas | Solo sirven para no duplicar al recopiar |
| **Textos y comentarios** con «CRM», «PHP» o `ecomedicc.do` | Unos 75 archivos de `apps/` (muchos son comentarios) | Para revisar uno por uno en lim-0 |

**Por qué parece «conectada» la Agenda:** si en producción alguien vuelve a copiar (Agenda, Clínico…) desde `/migracion`,
llega lo nuevo del CRM viejo. La otra posibilidad es que el CRM PHP escriba en Ecognia por su lado. lim-0 lo confirma con
la bitácora (`migracion_copia`) y las fechas de las citas con `legacy_id`. Cualquiera que sea la causa, lim-1 la corta.

## 3. Rondas

| Ronda | Qué | Hecho cuando | Va en el plan unificado |
|---|---|---|---|
| **lim-0 · Inventario y decisiones** ✅ inventario (`docs/modulos/limpio.md`) | Lista cerrada de cada conexión, texto y dato del CRM viejo (tabla, archivo y línea). Confirmar la causa de la «Agenda conectada». Carlos responde D1–D5 (§5) | Inventario en `docs/modulos/limpio.md`, sin «otros» | Antes de ui-2 |
| **lim-1 · Cortar las conexiones** | 1. Se quita `/migracion` del menú y de las rutas; su código se borra o queda apagado según D4. 2. Se quitan `MYSQL_*` de la configuración de producción. 3. Se borran `CRM_PUBLICO_URL` y la lectura de imágenes del CRM. 4. Se borran los avisos «sigue en el CRM» y se reemplazan por el vacío del kit («Sin imagen»). 5. Se vacía `crm-pendiente.ts`: cada función que falte queda como pendiente de Ecognia en su módulo, sin enlace al PHP. 6. Una regla en `tools/revisar-rutas` deja el PR en rojo si aparece `ecomedicc.do`, `.php`, `mysql` o `CRM_PUBLICO_URL` en `apps/` | Ecognia arranca sin variables del CRM; `grep` vacío; nada se copia aunque alguien lo intente | Antes de ui-2 |
| **lim-2 · Arranque limpio de los datos** | 1. **Respaldo completo** de la base de Ecognia (lo guarda Carlos, nunca en el repo). 2. Script de vaciado `tools/limpiar-datos.mjs`, con lista blanca de lo que se queda (D1) y confirmación escrita. 3. Se borran los archivos copiados de `Ecognia/` (pacientes, clínico, PACS, finanzas). 4. Se reinician las secuencias. 5. Base de desarrollo y e2e solo con datos ficticios (`e2e/semilla.sql`) | Cero pacientes, citas, estudios, informes, facturas y archivos clínicos; lo de D1 sigue funcionando; **Carlos confirma antes de correrlo en producción** | Antes de ui-2 |
| **lim-3 · Formulario de citas propio** | Reemplaza `procesar-cita.php` (§4) | La página web agenda en Ecognia y el PHP ya no recibe nada | Después de ui-4 (usa Campo, Fecha, Formulario y Pasos) |
| **lim-4 · Prueba de corte** ✅ 12-dic (`e2e/flujos/11-corte.spec.ts`, corre en el CI) | `auditor-humo` en todas las rutas con el dominio del CRM bloqueado (era des-4), más alta de paciente, cita, médico y estudio de punta a punta | Cero peticiones al CRM viejo; nada de lo creado en el PHP aparece en Ecognia | Al cerrar la Parte A |
| **lim-5 · Lo que se cambiaba en el CRM** | Subir y quitar foto, firma y sello en Usuarios, Mi perfil, Médicos y Mi empresa (era des-3), y la foto del paciente, con recorte y tamaño máximo | Ningún «se cambia en el CRM» en la app | En la fase M3 de Configuración y Médicos (o antes, si D5 lo pide) |

## 4. lim-3 · El formulario de citas de la página web

El formulario se hace **desde cero en Ecognia**, sin leer ni portar el PHP (regla de `CLAUDE.md`):

- **Dónde vive (D3):** se recomienda una página pública de Ecognia, `/reservar`, en React + TypeScript con las piezas
  del kit y la marca de la clínica, que la página web abre con un botón o un enlace. La otra opción es un `<script>`
  para incrustar en la página web. La página no muestra nada privado y respeta la CSP (sin JS en línea).
- **Pasos:** servicio → médico (si aplica) → día y hora libres de la Agenda → datos del paciente (nombre, cédula o
  pasaporte, teléfono, correo) → confirmación con resumen.
- **Validación con Zod en `packages/shared`:** las mismas reglas en el navegador y en la API.
- **Protección:** verificación humana (Turnstile o reCAPTCHA, como el login), dominios permitidos y límite por IP.
- **Envío:** a `POST /api/publico/cita`, que ya existe. La cita entra con origen «web» y estado por confirmar, y avisa a
  la Agenda.
- **Después:** correo de confirmación con la plantilla de Ecognia, y enlace para cancelar o cambiar la cita (D3b).
- **Horas libres:** endpoint público nuevo que solo muestra huecos, sin nombres. Se registra en `revisar-rutas` y en
  `docs/seguridad.md`.
- **Corte:** cuando funciona, Carlos cambia el formulario de la página web a `/reservar`. `procesar-cita.php` deja de
  usarse; se apaga en el servidor del PHP.

## 5. Decisiones para Carlos (lim-0)

> **Respondidas el 9 y 10-dic** (tabla en `docs/modulos/limpio.md` §6): solo pacientes, sin foto; formulario por
> script en la web **y** `/reservar`; copia final y `/migracion` se borra; **corte el 30-dic-2026**; un solo nombre por
> lugar. Lo que sigue es el texto original de las preguntas.

- **D1. ✅ Carlos (9-dic): solo se conservan los pacientes** (su ficha y su seguro), «para no tener que agregarlos
  nuevamente». Lo que sigue era la recomendación anterior y queda solo como referencia. Detalles D1b–D7 e inventario en
  `docs/modulos/limpio.md`. Antes: usuarios y permisos, datos de la clínica (Mi empresa, logo y sucursales),
  catálogo de servicios e ítems con precios, plan de cuentas, plantillas y vademécum. Todo lo demás se borra: pacientes,
  citas, historia, notas, evaluaciones, documentos, PACS, ventas, caja, NCF usados, inventario con movimientos, empresas
  y empleados, bitácora. ¿Médicos se quedan (sin firma ni sello, que se suben de nuevo) o se borran?
- **D2. ¿La base de `medicrm.ecomedicc.do` es solo de prueba?** Si en ella hay algo hecho a mano que quieras conservar,
  se agrega a D1 antes del vaciado.
- **D3. Formulario de citas:** ¿página `/reservar` de Ecognia (recomendado) o un script dentro de la página web? **D3b.**
  ¿El paciente puede cancelar o cambiar la cita desde el correo?
- **D4. ¿Los datos viejos vuelven algún día?** Si al estrenar Ecognia quieres traer el historial de pacientes del CRM,
  `/migracion` se queda **apagado** (sin `MYSQL_*` y sin menú) hasta ese día. Si nunca, se borra. Recomendado: apagado.
- **D5. ¿lim-5 (foto, firma y sello) se adelanta a la Parte A** o espera la fase M3 de Configuración?

**Nota para el día del estreno:** la secuencia de NCF y de e-CF continúa desde la última que usó el CRM viejo (DGII). Se
configura a mano en Ecognia; no se copia nada.

## 6. Comprobación en cada módulo (fase M0 de la Parte B)

Al empezar un módulo, además de medir, se comprueba que no tenga datos, textos, enlaces ni avisos del CRM viejo
(«en el CRM», `.php`, `ecomedicc.do`, `legacy_id` a la vista). Si queda algo, se arregla en ese mismo PR.

## 7. Reglas

- Nunca se sube al repo un respaldo, un SQL con datos ni nada de pacientes.
- El vaciado de producción solo corre con la confirmación escrita de Carlos en el chat, después de su respaldo.
- Lo que falte se diseña en Ecognia y se le propone a Carlos. Nada se lee ni se porta del PHP.
