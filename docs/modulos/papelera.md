# Papelera general (`papelera`)

> Ficha de pap-0 (1-ene-2027). Plan: [`../plan-papelera.md`](../plan-papelera.md) (v2, P1–P5 aprobadas por Carlos el
> 1-ene-2027). Plazos legales: [`../papelera-plazos-legales.md`](../papelera-plazos-legales.md) (borrador de `asesor-legal`,
> lo revisa un abogado). El boceto aprobado (1-ene-2027) ya es la pantalla (pap-3).

## Origen
- Pedido de Carlos (1-ene-2027): el módulo que falta, **Papelera**, con **una pestaña por cada módulo que permite
  eliminar**: Agenda, PACS, Evaluación médica, Consultorio, Historia clínica, Recetas/órdenes/referimientos, Médico-legales,
  Empresas, Certificados, Pacientes, Notas de evolución, Ítems, Inventario, Seguros, Usuarios y Contactos.
- El CRM anterior solo sirve de antecedente (copiaba a tablas aparte; de ahí salen los 4 permisos). No se porta nada.
- Permisos que ya existen (grupo «Papelera general»): `puede_ver_papelera`, `puede_restaurar_citas` («Restaurar
  elementos»), `puede_eliminar_permanente`, `puede_vaciar_papelera`. Hoy el menú la tiene oculta y `papelera_total` solo
  suma citas y pacientes.

## Destino en Ecognia
| Parte | Archivo(s) |
|---|---|
| Registro de tipos y Zod | `packages/shared/src/papelera.ts` (`TIPOS_PAPELERA`) |
| Servicio | `apps/api/src/modulos/papelera/` (`comun.ts`, `leer.ts`, `escribir.ts`, `vencidos.ts`) |
| Endpoints | `apps/api/src/app/api/papelera/[accion]/route.ts` (`resumen`, `lista`, `detalle`, `restaurar`, `borrar`, `vaciar`) |
| Datos | `sql/pg/NNN-papelera.sql`: columnas que faltan (abajo), índices parciales `WHERE deleted_at IS NOT NULL`, plazos por pestaña |
| Pantalla | `apps/web/src/modulos/papelera/` (`PaginaPapelera.tsx`, `api.ts`, `usePapelera.ts`, `PanelVer.tsx`) |
| Registro | entrada `papelera` en `apps/web/src/modulos/registro.ts`, permiso `puede_ver_papelera` o el de la pestaña |
| Kit | `AvisoDeshacer` (aviso al borrar con «Deshacer») |

## Revisión tabla por tabla (pap-0)
Leído de `sql/pg/*.sql` (columnas) y de cada `UPDATE … SET deleted_at` en `apps/api/src/modulos` (quién y motivo).
«by» = guarda `deleted_by`; «mot» = guarda `motivo_borrado`. ✗ = la columna no existe o el módulo no la llena.

| Pestaña | Tabla principal | by | mot | Vuelven con él (cascada) | Archivos | Protección (plazos legales §6) | Falta para la papelera |
|---|---|---|---|---|---|---|---|
| Agenda | `agenda.citas`, `agenda.lista_espera` | ✓ | ✓ | `cita_estudios`, `cita_pagos` pendientes, recordatorios | — | Por **estado**: atendida o facturada no se borra para siempre | `lista_espera` hoy no se borra (solo cambia de estado): entra solo si se le agrega borrar; el Zafacón (`papelera_citas_dias`) pasa a ser esta pestaña |
| PACS | `pacs.estudios` | ✓ | ✓ | `archivos`, `informes`, `informes_versiones`, `entregas` | Imágenes y collages (carpeta privada) | Informe firmado: nunca. Imágenes: 10 años desde el estudio | `pacs/retencion/purga.ts` trae 60 meses: subir a 120; la papelera no duplica esa purga |
| Evaluación médica | `clinico.evaluaciones` | ✓ | ✓ | `evaluacion_archivos` | Adjuntos | Expediente: nunca (finalizada). Borrador: 30 días | Restaurar (hoy «por revisar») |
| Consultorio | `clinico.hc_consultas` | ✓ | ✓ | `hc_signos_vitales`, `hc_tratamientos` | — | Expediente: nunca. Hoy solo se descartan borradores | Restaurar; decidir si una consulta cerrada se puede enviar (hoy no) |
| Historia clínica | `historias_clinicas`, `hc_alergias`, `hc_vacunas`, `hc_antecedentes_*`, `hc_adendas` | ✓ | ✓ | — | — | Expediente: nunca | Restaurar antecedentes (hoy solo alergias y vacunas) |
| Recetas y órdenes | `documentos.indicaciones` | ✓ | ✓ | `indicacion_medicamentos`, `indicacion_envios` | PDF de envío | Emitida: nunca. Borrador: 30 días | `documentos.recetas` es la tabla copiada vieja: confirmar si queda algo antes de listarla |
| Médico-legales | `documentos.medico_legales` | ✓ | ✗ | `medico_legal_eventos` | Firmas (privadas) | Firmado: nunca. Sin firmar: 30 días | Guardar `motivo_borrado` (la columna existe, el módulo no la llena) |
| Empresas | `ocupacional.empresas` | ✓ | ✓ | `tarifario`, `plantillas_correo`; los empleados quedan vinculados | Logo | Con facturas: 10 años. Sin nada: 30 días | — |
| Certificados | `documentos.certificados` | ✓ | ✓ | `certificado_envios`, `certificado_historial` | Firma y sello del PDF | Emitido: nunca. Borrador: 30 días | Su ventana fija de 60 días pasa a ser el plazo de la pestaña |
| Pacientes | `clinico.pacientes` | ✓ | ✓ | `historias_clinicas`, seguros | Foto, documentos | Con expediente o facturas: se **bloquea**, no se borra (L172 art. 15). Sin nada: 30 días | Choque por cédula; `paciente_seguros` no tiene `deleted_by` |
| Notas de evolución | `clinico.notas_evolucion` | ✓ | ✓ | `notas_evolucion_adjuntos` | Adjuntos | Finalizada: nunca (se anula). Borrador: 30 días | Restaurar; las notas de control no se envían (ya es así) |
| Ítems | `finanzas.items` | ✓ | ✓ | — | Imagen | Usado en facturas: 10 años. Nunca usado: 30 días | Su papelera propia se quita (P4) |
| Inventario | `inventario.articulos` | ✓ | ✓ | — | — | Con movimientos: 10 años | `inventario.almacenes` no tiene `deleted_at` (solo `activo`): migración |
| Seguros | `finanzas.ars` | ✓ | ✗ | `ars_tarifas` | — | Con reclamos o lotes: 10 años (por confirmar) | Hoy no se puede borrar una ARS (solo desactivar): agregar «Enviar a la papelera» y `motivo_borrado` |
| Usuarios | `seguridad.usuarios` | ✓ | ✓ | permisos, sesiones | Firma y foto | Con bitácora o firmas: nunca | `usuarios/papelera.ts` borra en firme hoy: pasa por la regla de protección |
| Contactos | `finanzas.contactos` | ✓ | ✗ | — | — | Con compras u órdenes: 10 años (ya no deja borrar si tiene) | Agregar `motivo_borrado` |

Fuera de las 16 (no las nombró Carlos; quedan como están): Tareas, Médicos, Vademécum, plantillas, Nómina, Finanzas y
Configuración. Lo fiscal (facturas, e-CF, NCF, asientos, pagos) nunca entra: se anula.

## Cambios al plan que salen de pap-0
1. **Tres clases de protección**, no dos (plazos legales §6): `expediente` (nunca se destruye; al vencer se archiva),
   `plazo_anios` (10 años desde el estudio u operación: imágenes, empresas con facturas, inventario con movimientos,
   ARS con reclamos) y `ninguna` (los días de la pestaña, 30 de fábrica).
2. **La protección depende del estado**, no solo del tipo: borrador libre; emitido, firmado, atendido o facturado protegido.
3. Un paciente con expediente no se borra para siempre: se **bloquea** (queda fuera de todo, sigue en la base).
4. Destruir expediente digitalizado, si algún día se hace, es un acto del comité con acta (RT 7.6.5), nunca el cron.
5. Tres módulos necesitan migración antes de pap-1: `motivo_borrado` en `medico_legales` (llenarlo), `finanzas.ars` y
   `finanzas.contactos`; `deleted_at`/`deleted_by` en `inventario.almacenes` y `deleted_by` en `clinico.paciente_seguros`.

## Hecho en pap-1 (1-ene-2027)
- **Registro** `TIPOS_PAPELERA` (`packages/shared/src/papelera.ts`): 16 pestañas y 21 tipos (Historia junta historia,
  alergias, vacunas, antecedentes personales y familiares y adendas). Cada tipo dice su pestaña, los permisos de su módulo
  para ver, restaurar y borrar, su protección máxima y la ruta de su módulo.
- **SQL por tipo** (`apps/api/src/modulos/papelera/tipos-sql.ts`): título, detalle, código, paciente, la condición que lo
  vuelve `expediente` o `plazo_anios` según su estado, lo que arrastra y sus choques. Solo lee `deleted_at IS NOT NULL AND
  archivado_en IS NULL`.
- **API** `GET /api/papelera/resumen | lista | detalle` (`conAuth` + permiso por pestaña en el servicio). Restaurar, borrar
  y vaciar llegan en pap-2 y pap-4.
- **Migración 190:** `motivo_borrado` en `finanzas.ars` y `finanzas.contactos`; `deleted_by` en `inventario.almacenes` y
  `clinico.paciente_seguros`; `archivado_en` en las 21 tablas (P2); `sistema.papelera_plazos` (P1, 30 días; la Agenda toma
  `papelera_citas_dias`); índices parciales `WHERE deleted_at IS NOT NULL`.
- **Decisiones técnicas de pap-1:**
  - `documentos.recetas` no se lista: es la tabla copiada vieja y nada escribe en ella; la pestaña lee `documentos.indicaciones`.
  - Almacenes no entran: no se pueden enviar a la papelera (solo se desactivan).
  - Los almacenes no tenían `deleted_at` según pap-0, pero sí lo tenían: solo faltaba `deleted_by`.
  - Médico-legales ya tiene la columna `motivo_borrado`; el módulo la llena cuando pida el motivo (pap-5). Seguros y
    Contactos tampoco lo piden todavía: la columna ya existe.
  - Usuarios y Empresas solo se ven con la papelera general o siendo superadministrador (eliminarlos es solo suyo hoy).
  - Los plazos legales siguen siendo el borrador de `asesor-legal`: lo revisa un abogado antes de pap-4 (borrar para siempre).

## Hecho en pap-2 (1-ene-2027)
- **API** `POST /api/papelera/restaurar` `{ elementos: [{ tipo, id }] }`, de 1 a 100 y de varias pestañas a la vez. Con uno solo
  contesta el error; en lote vuelve lo que puede y dice en `fallidos` qué no volvió y por qué. Un doble clic no falla.
- **Cada tipo vuelve con la función de su módulo** (`papelera/restaurar.ts` › `DEVOLVER`): sus efectos y su bitácora son los
  mismos que en el módulo (el ítem toma el siguiente número). Se escribió la que faltaba en Pacientes, PACS, Evaluación, Notas, Consultorio, Historia, Inventario, Seguros y Contactos.
- **Cascada:** el paciente vuelve con la historia que se fue en el mismo borrado (y su puesto en la empresa si lo quitó un lote de
  nómina). Lo borrado antes por su cuenta se queda. En un lote, el paciente, la historia y la consulta van primero.
- **Choques** (en `detalle` y al restaurar): su paciente, historia, consulta o evaluación sigue en la papelera; documento, RNC,
  código, nombre, usuario o correo que ya usa otro activo; la hora de la cita que ya tomó otra; la orden con otro registro o con
  la factura anulada; la nota de una consulta de control.
- **Nada vuelve a medias:** la cita completada vuelve con su reclamo a la ARS y con las órdenes y estudios de lo que la ARS cubre al
  100 %, en la misma transacción; también con el «Deshacer» de la Agenda. Si no se pueden descontar sus insumos, se avisa.
- **Alergias y vacunas:** al volver, quitan la marca «Niega alergias» (o «sin vacunas») que se haya puesto mientras tanto.
- **Permisos:** el general, el del módulo, o lo propio en 24 h (P3). Sin permiso se contesta lo mismo exista o no el elemento.
- **Diferencia con el plan §6 (por confirmar con Carlos):** «Restaurar elementos» no restaura **cuentas de usuario**, porque devuelve
  el acceso con todos sus permisos. Solo lo hace quien gestiona usuarios (`soloModulo` en el registro).
- **Pendiente:** dos personas que crean y restauran la misma cédula en el mismo instante podrían dejar dos fichas (pap-4);
  con la retención automática de PACS encendida, un estudio viejo que se restaura vuelve a la papelera en la siguiente
  pasada (pap-6). Seguros todavía no tiene «Enviar a la papelera» (pap-5).

## Hecho en pap-3 (1-ene-2027)
- **Decisiones de Carlos (1-ene-2027, «acepto las recomendaciones»):**
  - Una cita vuelve aunque otra tenga su hora, **como sobrecupo**, solo para quien tiene «Agendar sobrecupo»
    (`puede_agendar_sobrecupo`): `restaurar` acepta `sobrecupo: true`; sin él contesta 409 `hora_ocupada` (o `choque` a quien no puede).
  - Una cuenta o un ítem **desactivado** antes de borrarse vuelve desactivado. Migración **193** (`usuarios.activo_antes`,
    `items.estatus_antes`); lo que ya estaba en la papelera no lo tenía anotado y vuelve activo, como antes.
- **Pantalla `/papelera`** (`apps/web/src/modulos/papelera/`), según el boceto aprobado, que sale de `/kit`: «Todo» y una pestaña por
  módulo, filtros, lista con lote, panel Ver y una ventana con lo que no volvió y por qué. En la dirección: `?tab ?q ?por ?vence ?p`.
- **Menú:** Gestión › Papelera, con `PERMISOS_VER_PAPELERA` (la general o el permiso de cualquier pestaña), igual en menú y ruta.
- **Contador:** `papelera_total` cuenta solo las pestañas que ve cada persona, con el mismo registro.
- La cita que se agendó solo con un nombre muestra ese nombre. En el celular, el 0 de las pestañas no lleva insignia roja.
- **Pendiente para pap-5 y pap-6:** el «Deshacer» y el Zafacón de la Agenda siguen devolviendo la cita a una hora ocupada sin pedir
  el permiso de sobrecupo (es su función de siempre; al pasar a esta papelera quedan con la misma regla). Usuarios dice 90 días y la
  Agenda usa `papelera_citas_dias`, pero la Papelera usa `sistema.papelera_plazos`: un solo plazo antes de borrar vencidos (pap-4).
  Al borrar desde un módulo, el contador del menú tarda hasta 5 minutos.

## Hecho en pap-4 (1-ene-2027)
- **Decisiones de Carlos (1-ene-2027):** borra para siempre **solo el superadministrador**; lo protegido se conserva **5 años**; la
  **evaluación anulada** se ve y se restaura, pero no se borra nunca.
- **Tres casos** (`tipos-sql.ts`): libre (borradores y lo que nunca se usó) se borra cuando se quiera; `expediente` y `plazo` a los 5
  años desde su última fecha o desde que se borró, lo más reciente (también lo firmado que se reabrió y las imágenes quitadas del visor); `nunca` para lo cobrado, facturado, con movimientos o reclamos, las cuentas que
  firman la bitácora y la evaluación anulada.
- **Nada vivo se pierde:** `partes.ts` lista qué es parte de cada tipo. Cualquier otra tabla que le apunte lo frena («Todavía lo usan:
  artículos») y no se borra nada. Una tabla nueva frena por defecto: si es parte, se agrega ahí; si no tiene llave, en `SIN_LLAVE`.
- **API:** `borrar` `{ elementos, confirma }` y `vaciar` `{ pestana, confirma }`, con la contraseña confirmada. Cada elemento va en su
  transacción con la fila bloqueada, y la bitácora se escribe en ella: si no queda anotado, no se borra. Los archivos salen del disco
  después. «Vaciar» borra hasta 200 cada vez, y lo que algo todavía usa no gasta ese tope.
- **Pantalla:** ⋯ › «Borrar para siempre», en el lote y «Vaciar vencidos (N)» arriba (no sale con un filtro puesto: vacía la pestaña
  entera). La columna «Plazo» dice «Vence en N días», «Protegido hasta dd/mm/aaaa» o «No se borra»; antes prometía archivar solo, y
  eso llega con pap-6, que debe definir desde dónde se borra lo archivado que cumpla 5 años.
- **Permisos viejos:** `puede_eliminar_permanente`, `puede_vaciar_papelera` y los `…_perm_…` de cada módulo ya no abren nada en esta
  Papelera. Las papeleras propias de Ítems y Usuarios ya no borran para siempre (ni en pantalla ni en la API): solo esta.
- **Paciente de prueba:** ahora tampoco se borra si tiene pagos de citas, y la imagen de otra persona propuesta para su estudio solo se
  suelta. Desde pap-4b tampoco si tiene algo firmado o emitido (abajo).
- **Pendiente:** que el abogado confirme los 5 años (`papelera-plazos-legales.md`).

## Borrar pacientes de prueba (Carlos, 1-ene-2027)
- «Mientras se valida con el abogado, una forma de eliminar los pacientes de prueba, solo superadmin.» Es la única excepción a
  P2: menú ⋯ de la fila en Pacientes › «Borrar para siempre (prueba)», contraseña confirmada y nombre completo escrito.
- Borra el paciente y todo lo que cuelga de él (citas, historia, consultas, estudios, documentos) y sus archivos del disco.
  Nunca lo fiscal: si tiene documentos de venta, citas con asiento o reclamos a la ARS, no borra nada. La bitácora lo guarda.
- **Solo sin nada firmado (Carlos, 1-ene-2027, pap-4b):** con una evaluación, consulta, receta, orden, certificado, nota, documento o
  informe de imágenes firmado o emitido (también anulado, reabierto o en la papelera) no se borra, y se dice qué tiene. Usa la misma
  condición que lo protege en la Papelera (`expediente.si` de `tipos-sql.ts`).

## Lista de lo aprobado
### Pantalla (boceto en /kit)
- [x] Encabezado «Papelera» con el total y cuántos vencen esta semana; «Vaciar vencidos» (con permiso).
- [x] `PestanasGoo`: «Todo» + las 16 pestañas en el orden del menú, con contador; las vacías se ven con 0 (P5); solo las
      que el usuario puede ver; la pestaña en la URL (`?tab=`).
- [x] Filtros: buscar (nombre, código, paciente), quién lo borró, «Vence esta semana».
- [x] Lista del kit (`Tabla`): casilla, Elemento (título, código, paciente, marca «Expediente»), Borrado por (quién,
      cuándo, motivo), Plazo (ámbar la última semana, rojo el último día; «Protegido hasta…» o «No se borra» si se conserva), Acciones.
- [x] Acciones por fila: Ver, Restaurar, ⋯ (Ir a su módulo, Borrar para siempre). Lo protegido no ofrece borrar.
- [x] Lote: N elegidos → Restaurar · Borrar para siempre (salta lo protegido y lo dice) · Quitar selección.
- [x] Panel Ver en solo lectura: qué era, quién, cuándo, motivo, plazo, qué vuelve con él, choque que impide restaurar,
      aviso «lo borraste tú hace menos de 24 h» (P3).
- [x] Borrar para siempre pide escribir el nombre (o «BORRAR» en lote) y la identidad de acciones delicadas.
- [x] Estados: cargando con la forma de la lista, vacío por pestaña, filtro sin resultados, error con reintento.

### Acciones (API `papelera/[accion]`)
- [x] `resumen` · `lista` · `detalle` — `puede_ver_papelera` o el permiso de la pestaña (pap-1).
- [x] `restaurar` (cascada y choques) — `puede_restaurar_citas` o el de la pestaña; quien borró, 24 h (P3) (pap-2).
- [x] `borrar` y `vaciar` (con archivos) — solo superadministrador (Carlos, 1-ene-2027); nunca lo protegido (pap-4).
- [ ] Todo a la bitácora (enviar, restaurar, borrar, vaciar, exportar).

### En cada módulo (pap-5)
- [x] Aviso con «Deshacer» al borrar; «Ver la papelera» del «⋯» lleva a su pestaña; se quitan las papeleras propias (P4).
  - **Deshacer** (`modulos/papelera/deshacer.ts`, `avisarPapelera`) va por `papelera/restaurar`: mismos choques, permisos y 24 h de quien
    borró. Una cita con la hora tomada pregunta por el sobrecupo. En lote dice cuántos volvieron y cuántos siguen, con el motivo.
  - **Ver la papelera** (`enlace.ts`, `usePapeleraDe`) sale solo a quien ve esa pestaña.
  - **Nuevo:** ARS se elimina si nadie la usa (`seguros/eliminar`; si no, 409 «desactívala»); médico-legales guarda el motivo.
  - **Un solo plazo:** «Citas en la papelera» de Configuración › Horarios lee y guarda el de la pestaña Agenda.
  - **Siguen aparte**, porque no tienen pestaña en el registro: tareas, cuentas de Tesorería, médicos y especialidades, plantillas
    de PACS, collages y adjuntos de una evaluación.
    Médicos no se restaura hoy desde ninguna pantalla (su aviso ya no lo promete): se le propuso a Carlos sumarlo al registro.
  - La búsqueda también mira SKU, código de barras y referencia (ítems) y el correo (usuarios); el panel Ver de una cuenta dice sus permisos.
  - Al pasar el plazo nada se archiva todavía: lo hará el cron de pap-6. Los textos ya no dicen «queda archivada».

### Diseño
- [x] Celular · [x] Tablet · [x] Escritorio · [x] Claro · [x] Oscuro

## Diseño normalizado al kit
Zafacón de la Agenda, modales de papelera de Empresas, Ítems, Usuarios, Certificados, PACS, Recetas y Médico-legales →
una sola pantalla con `PestanasGoo`, `Lista`/`Tabla`, `Panel` y `confirmar` del kit.

## Diferencias aceptadas
- P4: cada módulo pierde su papelera propia; su botón lleva a su pestaña aquí.
- El expediente clínico no se destruye desde la papelera (P2); al vencer se archiva.

## Notas para soporte
- La papelera no copia nada: lista `deleted_at IS NOT NULL` de cada tabla del registro `TIPOS_PAPELERA`.
- Restaurar llama a la función del módulo cuando existe; no se duplica la lógica.
