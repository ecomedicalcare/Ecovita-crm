# Plan: auditoría completa de la Agenda (funciones, cierre, estilo y flujo sin cita)

> Pedido de Carlos (27-nov-2026). Hay que saber:
> - qué le falta al **modal de Nueva cita** y al **cierre de caja**;
> - cómo deben verse y qué **datos deben mostrar** los modales y el **panel lateral** (detalle de la cita);
> - cómo se comporta el flujo de **registrar un paciente y facturarle un estudio sin agendarlo**: su orden en el tiempo y
>   lo que se pierde en el camino.
>
> Complementa `docs/plan-auditoria-agentes.md` (por etapas) y `docs/plan-auditoria-flujos.md` (invariantes I1–I10).
> Todo es de lo ya migrado: **primero se le muestra a Carlos** y solo se aplica lo que apruebe. Los informes van en
> `docs/auditoria/agenda-<n>.md`.

## 1. Cómo se trabaja
- **Agentes** (solo leen; la sesión principal arregla lo aprobado):
  - `auditor-paridad`: contra el PHP (`MAPA-CRM.md`, `agenda*.php`), antes con `git pull` en carcopilator y
    `tools/extraer-*.mjs`;
  - `auditor-ui`, `auditor-responsive`, `auditor-accesibilidad`, `auditor-estados`, `auditor-textos`: estilo, kit y
    parámetros;
  - `auditor-flujos` y `auditor-finanzas`: cierre y dinero;
  - `auditor-roles`: lo que ve cada rol;
  - `auditor-pruebas`: recorridos con Playwright.
- **Skills:** Impeccable (`critique` + `audit` + `polish`), `ecovita-uiux` y `healthcare-emr-patterns` (flujos clínicos y
  datos de la cita).
- **Prueba viva:** PostgreSQL local con datos **ficticios** y capturas en 240–1440 px, menú lateral abierto y cerrado,
  claro y oscuro.
- **Referencias de funciones** (nunca de diseño): las agendas médicas comerciales y lo que pida la operación de
  ECOMEDICC.

## 2. Rondas
| Ronda | Qué | Agentes | Resultado |
|---|---|---|---|
| ag-1 | Modal **Nueva cita / Editar** (§3) | paridad, ui, accesibilidad, textos | `agenda-1-nueva-cita.md` |
| ag-2 | **Cierre de caja** de la Agenda y su encaje con Ventas › Caja (§4) | flujos, finanzas, paridad | `agenda-2-cierre.md` |
| ag-3 | **Estilo y parámetros** de los modales y el panel lateral (§5) | ui, responsive, estados, accesibilidad | `agenda-3-estilo.md` |
| ag-4 | **Paciente → factura sin cita** (§6) | flujos, finanzas | `flujo-4-sin-cita.md` |
| ag-5 | Roles, permisos y bitácora de la Agenda | roles, seguridad | `agenda-5-roles.md` |
| ag-6 | Vistas (Día, Semana, Mes, Lista), sala de espera, TV y rendimiento con 2,000 citas ficticias | rendimiento, humo | `agenda-6-vistas.md` |

Orden sugerido: ag-4 y ag-2 primero (tocan dinero y datos clínicos), después ag-1, ag-3, ag-5 y ag-6.

## 3. ag-1 · Modal Nueva cita: qué revisar y qué podría faltar
**Hoy tiene** (`apps/web/src/modulos/agenda/cita/ModalCita.tsx`, `Secciones.tsx`):
- el paciente (buscar, vincular o quitar);
- uno o varios estudios, cada uno con su médico, su duración, su costo y su descuento;
- descuento de la cita con tipo, valor y motivo;
- fecha y hora con los horarios del día;
- urgente, confirmada, notas, y confirmación por correo y por WhatsApp.

**Lista de verificación** (cada punto: ¿está en el PHP?, ¿hace falta?, ¿lo aprueba Carlos?):
1. **Paciente nuevo sin salir del modal:** alta rápida con nombre, cédula o pasaporte, teléfono, fecha de nacimiento y
   sexo, con el lector de cédula y sin duplicados (misma cédula o mismo nombre y teléfono).
2. **Menor o dependiente:** tutor o responsable y su teléfono, y a quién se envían los avisos.
3. **Tipo de visita:** primera vez o seguimiento, control, resultado, procedimiento; para reportes y duración por defecto.
4. **Seguro (ARS):** ARS, número de afiliado, autorización y cobertura (se conecta con fin-9 Seguros). Lo que paga el
   paciente y lo que paga la ARS.
5. **Referido por** (médico o empresa) y **orden médica** adjunta (foto o PDF, archivo privado).
6. **Preparación del estudio** (ayuno, vejiga llena…) desde el ítem, y que vaya en el recordatorio.
7. **Recursos:** sala o equipo además del médico; choque de horario por médico **y** por equipo; sobrecupo con permiso.
8. **Horario y feriados:** avisar fuera de horario, en feriado o con el médico ausente, y ofrecer el primer hueco libre
   (`primer_hueco`).
9. **Citas repetidas** (terapias o controles): cada N días o semanas, con fin, y lista de las que chocan.
10. **Anticipo o depósito** al agendar: se cobra en Ventas como anticipo y luego se aplica a la factura (fin-9 o fin-11).
11. **Canal preferido de aviso** del paciente (correo, SMS, WhatsApp) y su consentimiento para recibirlos.
12. **Notas internas y notas para el paciente**, separadas.
13. **Precio**: precio del ítem, lista de precios o ARS, y quién puede cambiarlo (permiso).
14. **Origen** (web, teléfono, presencial, POS) y quién agendó; ya existe `Origen.tsx`: revisar que se pida al crear.
15. **Validaciones y estados:** guardar sin cerrar (borrador), avisos claros, no perder lo escrito si falla la red.

## 4. ag-2 · Cierre de caja: qué revisar y qué podría faltar
**Hoy:** `apps/web/src/modulos/agenda/cierre/*` (período, cobros, formato de impresión, recibo de cierre, monto por paciente,
cierre automático) y Ventas › Caja (turnos, fondo, conteo de billetes, diferencia tolerada, reabrir con historial —H16—,
devoluciones).

**Pregunta de fondo** (D2 de `plan-auditoria-flujos.md`): hay **un solo cierre de caja, el de Ventas**. Entonces el de la
Agenda, ¿es un reporte del día o un cierre real? Hay que decidir cuál manda y que los dos den el mismo total (C09, C17).

**Lista de verificación:**
1. **Por cajero y por turno:** quién cobró, fondo inicial, conteo, diferencia y firma de quien entrega y de quien recibe.
2. **Por método:** efectivo, tarjeta (con lote del datáfono), transferencia, cheque y ARS; el efectivo esperado contra el
   contado.
3. **Devoluciones y notas de crédito** (nuevo, flu-2 H3) y anulaciones de cobros de turnos cerrados (H8): restadas
   y listadas.
4. **Por médico y por estudio:** producción del día (para comisiones u honorarios), descuentos dados y quién los autorizó.
5. **Por cobrar:** completadas sin cobro (H7), facturas «Por revisar» (H4) y crédito a empresas o ARS.
6. **Gastos pagados de la caja** del día (caja chica o Gasto Express) y depósitos al banco: el efectivo que debe quedar.
7. **Cierre ciego** (opcional): quien cuenta no ve el esperado hasta guardar el conteo.
8. **Aprobación del supervisor** cuando la diferencia pasa la tolerancia, y su motivo.
9. **Reimpresión y envío** del recibo de cierre (58/80 mm y carta), exportar a Excel, historial de cierres y reaperturas.
10. **Cierre automático** a una hora (ya existe): qué pasa con un turno abierto, aviso en la campanita.
11. **Cuadre contable:** el cierre coincide con los asientos de caja y banco del día (C17, C33, C34).

## 5. ag-3 · Estilo y parámetros de los modales y del panel lateral
**Piezas:** Nueva cita, Cobrar (`cobro/ModalCobro.tsx`), Corregir cobro, Anular cobro, Recibo, Cierre y sus opciones, Lista
de espera, Papelera (`Zafacon.tsx`), Tareas y el **panel lateral** del detalle (`Detalle.tsx`).

**Estilo** (CLAUDE.md, `docs/flujo-migracion.md` §1b–1h, `/kit` como referencia):
- `Modal`, `Panel`, `Alternar`, `Interruptor`, `ck-btn` y `ck-field` del kit; acento con `var(--ck-acc)`; nada fijo;
- nada cortado ni que ensanche la página en 240–1440 px; hoja desde abajo en el celular;
- sin cajas dentro de cajas; pie con la acción principal a la derecha y «Cancelar» a la izquierda;
- foco en el primer campo y Esc para cerrar;
- botones con verbo y el mismo término para lo mismo (Cobrar, Anular, Factura);
- estados de carga, vacío y error con reintento; avisos con «Deshacer» donde aplique.

**Parámetros que debe mostrar el panel lateral de la cita** (propuesta para validar con Carlos):
1. **Encabezado:**
   - paciente (con enlace a su ficha), edad y sexo, cédula, teléfono con WhatsApp;
   - alertas clínicas (alergias, embarazo) si el usuario tiene permiso de historia clínica.
2. **Cita:**
   - fecha, hora y duración, estudios con su médico, sala o equipo;
   - estado con su línea de tiempo: agendada → confirmada → llegó → en atención → completada;
   - origen y quién agendó.
3. **Dinero:**
   - costo, descuento y total;
   - cobrado, método y recibo; la factura con su NCF y su enlace;
   - las notas de crédito y devoluciones (nuevo); y «Por cobrar» si falta.
4. **Clínico:**
   - estudio en PACS y su estado; evaluación médica; documentos y receta;
   - insumos consumidos y faltantes.
5. **Avisos:** recordatorios enviados o fallidos, y confirmación del paciente.
6. **Acciones:**
   - las principales según el estado (Llegó, Atender, Cobrar, Completar);
   - el resto en el menú ⋯;
   - cada una visible solo con su permiso (H14 y `auditor-roles`).
7. **Historial:** cambios de estado, quién y cuándo.

**Parámetros comunes de cada modal:**
- título con el sujeto («Cobrar la cita de María P. · 10:30»);
- subtítulo con el dato clave (saldo, NCF);
- montos con `es-DO`, con la moneda y el redondeo único;
- validación en vivo;
- y, en lo que toca dinero, un resumen de lo que va a pasar antes de confirmar (como «Anular venta y cobros»).

## 6. ag-4 · Paciente → factura de un estudio **sin cita**: el flujo en orden
**Lo que hace hoy el código** (lectura del 27-nov):
| Paso | Qué pasa hoy | Evidencia |
|---|---|---|
| 1. Registrar el paciente | Alta en Pacientes (lector de cédula; si hay datos clínicos, crea la historia clínica). | `pacientes/guardar.ts`, `pacientes/hcAlta.ts` |
| 2. Ventas › Nueva factura con el paciente | La factura se guarda **sin cita**: el servidor fuerza `cita_id = null` (flu-1 / H6). | `ventas/[accion]/route.ts` (`guardar`) |
| 3. Emitir y cobrar | NCF, asiento de venta, cobro en el turno: correcto. | `ventas/emitir.ts`, `ventas/cobros.ts` |
| 4. El estudio en la Agenda | **No aparece**: la sala de espera, la TV, la producción del médico y el «estudio más rentable» no lo ven. | sin cita |
| 5. PACS | **No se crea el estudio**: `pacsDesdeCita` solo corre al completar una cita (Agenda o vincular paciente). | `agenda/escribir.ts:47`, `pacientes/extra.ts:51` |
| 6. Evaluación médica | **No se solicita** (`evaluacionDesdeCita`, igual que PACS). | `agenda/escribir.ts:49` |
| 7. Inventario | **No salen los insumos** del estudio (`consumirCita` solo con cita). | `agenda/escribir.ts:51`, `ventas/posCita.ts:60` |
| 8. Médico | La factura no tiene médico: no hay producción ni comisión por médico. | `ventas.documentos` sin médico |
| 9. Historia clínica | El estudio no queda en la línea de tiempo del paciente (solo la factura en su pestaña de facturas). | — |

**En el POS** (D1 de flu-1) la venta sí crea la cita, con su médico y su hora, y gasta los insumos. Pero tampoco crea el
estudio en PACS ni la evaluación (`ventas/posCita.ts` no llama a `pacsDesdeCita`): **hallazgo nuevo**, a confirmar en ag-4.

**Caminos posibles** (para que Carlos elija):
- **A (recomendado):** la factura manual de Ventas, si el cliente es un **paciente** y una línea es un **estudio** (ítem de
  servicio con agenda), crea la cita sola, como el POS:
  - hora actual y médico elegido en la línea;
  - completada y con el cobro de la factura (`sincronizarCitaPos`);
  - con PACS, evaluación e insumos.

  Un solo camino para POS y Ventas, sin dobles (I1 y I2).
- **B:** Ventas no factura estudios a pacientes: manda a la Agenda o al POS (más simple, pero cambia la operación).
- **C:** factura sin cita, pero con una «orden de servicio» que el técnico marca como realizada. Agrega una pieza nueva.

**Decisión de Carlos (27-nov): camino A.** ag-4 audita el estado actual y después se construye el camino A en una ronda
propia: Ventas crea la cita al facturar un estudio a un paciente. De paso, el POS también debe crear el estudio en PACS y la
evaluación, igual que la Agenda.

**Parámetros a evaluar en ag-4** (con datos ficticios y `tools/cuadre.sql`):
- **Orden en el tiempo:** alta del paciente → factura → cobro → cita → realización → PACS → informe. Comprobar que cada
  hora es real (I6) y que el informe no puede salir antes del estudio.
- **Una sola cita** por estudio facturado, aunque la factura se edite, se anule (D4: la cita vuelve a pendiente) o tenga
  nota de crédito (nuevo: §4 de la investigación en `flujo-2-anulaciones.md`).
- **Dinero:** un solo ingreso, un solo asiento y el turno correcto (I2, I3).
- **Producción por médico** y reporte de la Agenda iguales a lo facturado.
- **Insumos:** salen al realizar, no al facturar; vuelven si se anula (I7).
- **Paciente sin datos fiscales** (B02 / E32) o con RNC (B01 / E31).
- **Paciente de empresa** (salud ocupacional): factura a la empresa y la cita a nombre del paciente.
- **Permisos:** quien factura sin permiso de la Agenda, ¿puede crear la cita sola?

## 7. Decisiones para Carlos antes de empezar
1. ~~Orden de las rondas~~ **ag-4 → ag-2 → ag-1 → ag-3 → ag-5 → ag-6** (Carlos, 27-nov).
2. ~~Para ag-4: ¿A, B o C?~~ **A** (Carlos, 27-nov).
3. ~~Cierre~~ **Manda el de Ventas** (Carlos, 27-nov). El cierre real es el turno de Ventas › Caja (fondo, conteo,
   diferencia). El de la Agenda queda como reporte del día por médico y estudio, con el mismo total.
4. **Lo que Carlos quiere** (27-nov), por rondas:
   - §3.1 paciente nuevo en el modal y §3.4 seguro (ARS);
   - §3.7 recursos (sala o equipo), §3.8 horario, feriados y primer hueco, y §3.9 citas repetidas;
   - §4.1 cierre por cajero y turno con firmas, y §4.4 producción por médico y estudio (con §4.3 devoluciones y notas de
     crédito, y §4.6 gastos y depósitos del día);
   - §4.7 cierre ciego y §4.8 aprobación del supervisor.
5. **ag-1 por partes** (Carlos, 27-nov, `docs/auditoria/agenda-1-nueva-cita.md`): ag-1a (choques, horario y sobrecupo con
   permiso) ✓ → **fin-9 (ARS)** → ag-1b (paciente en el modal) → ag-1c (horario, ausencias, salas y equipos) → ag-1d (citas
   repetidas).

   Lo demás de §3 y §4 queda para después.
