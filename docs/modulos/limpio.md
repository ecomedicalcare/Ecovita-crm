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
| C2 | Imágenes pedidas al CRM | `CRM_PUBLICO_URL` (por defecto `https://ecomedicc.do`) en `lib/env.ts:19`; `lib/imagenes.ts:48`; `migracion/archivos/copiar.ts` | Se borran; sin archivo propio se muestra el vacío del kit |
| C3 | Enlaces al CRM desde la web | `VITE_CRM_PUBLICO_URL` y `lib/crm-pendiente.ts`, usados en `configuracion/Paneles.tsx:37,51-52`, `configuracion/PaginaCentro.tsx:36`, `medicos/api.ts:65` (firma) y `marco/PaginaPendiente.tsx` (ruta comodín de `main.tsx:111`); claves `crm:` de `packages/shared/src/menu-ecognia.ts` | `crm-pendiente.ts` se vacía y se borra; cada función que falta queda como «pendiente de Ecognia» en su módulo, sin enlace |
| C4 | Pantalla `/migracion` | `modulos/migracion/*` (10 áreas: seguridad, sistema, clínico, contabilidad, finanzas, inventario, agenda, historia, documentos, PACS) y `api/migracion/{copiar,vaciar,archivos}` | Queda solo la copia de **pacientes** hasta la copia final (D4); después se borra |
| C5 | **Migraciones del esquema** | La misma pantalla aplica `sql/pg` (`aplicarEsquema`, `api/migracion/esquema`) | **No se puede borrar con lo demás.** Pasa a Configuración › Sistema › «Base de datos» (mismo permiso `superadmin`) antes de borrar `/migracion` |
| C6 | Envíos automáticos apagados «hasta el corte» | Interruptor `ecognia_envios_automaticos` en `agenda/avisos/programados.ts:34`, `resumenDiario.ts:19`, `pacs/retencion/recordatorio.ts:18`; aviso en `configuracion/hub/Viaje.tsx:21` | Se enciende el día del corte (D6) y el interruptor se borra |
| C7 | Página web de la clínica | `clinic_website` por defecto `https://ecomedicc.do` en `configuracion/clinica.ts:17`; `APP_URL` = `medicrm.ecomedicc.do` | El valor por defecto queda vacío; la clínica lo escribe en Mi empresa |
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

## 6. Decisiones para Carlos

- **D1. ✅ Solo los pacientes** (Carlos, 9-dic). Quedan dos detalles:
  - **D1b.** ¿Se conserva la **empresa** de cada paciente (salud ocupacional) o solo el paciente? Recomendado: solo el
    paciente; la empresa se vuelve a poner cuando haga falta.
  - **D1c.** La **foto** del paciente es una imagen del CRM viejo. Recomendado: no se conserva.
- **D2.** ¿Hay algo hecho a mano en Ecognia (`medicrm.ecomedicc.do`) que quieras conservar, aparte de usuarios y Mi
  empresa? Si no, se queda solo lo de §4.
- **D3.** Formulario de citas: ¿página `/reservar` de Ecognia (recomendado) o script dentro de la página web? **D3b.** ¿El
  paciente puede cancelar o cambiar la cita desde el correo?
- **D4.** Recomendado ahora: **una copia final de pacientes el día del corte** (trae los que se agregaron en el CRM viejo
  hasta ese día) y después `/migracion` se borra entero. Así no queda nada apagado esperando.
- **D5.** ¿lim-5 (foto, firma y sello) se adelanta a la Parte A o espera la fase M3 de Configuración?
- **D6.** ¿Qué día es el **corte**? Ese día se encienden los recordatorios y resúmenes automáticos de Ecognia
  (`ecognia_envios_automaticos`) y se apaga el envío del PHP, para que el paciente no reciba dos avisos.
- **D7.** ¿Cambiamos «CRM» por «Ecognia» en los correos y textos a la vista (37)? Recomendado: sí.
