# Auditoría ag-4 · Paciente → factura de un estudio sin cita, y el POS

> Ronda ag-4 de `docs/plan-auditoria-agenda.md` §6. La hizo el agente `auditor-flujos` (solo lectura) el 27-nov-2026,
> sobre `main` (9170f39), con PostgreSQL local y datos ficticios.
> - **`tools/cuadre.sql`:** todo en 0, salvo C13 (base de prueba sin cuentas contables).
> - **C51–C62 nuevas:** dan 0, pero aún no prueban nada: la base no tiene ítems con PACS, evaluación ni insumos.
>
> **Decisión de Carlos:** camino **A**. La factura de un estudio a un paciente crea la cita sola, y el POS también crea
> PACS y la evaluación.

## Flujo actual
**A. Alta del paciente**
- `pacientes/guardar.ts` `crearPaciente`, con candado del correlativo.
- `hcAlta.ts` crea la historia clínica.
- Desde una cita, llama a `pacsDesdeCita` y `evaluacionDesdeCita`.

**B. Factura manual**
- `Editor.tsx` llama a `guardar` y después a `emitir`, sin clave de idempotencia.
- La ruta fuerza `cita_id = null`.
- `guardarVenta` guarda `origen='manual'`. Las líneas **no tienen médico**.
- `emitirVenta` (con `FOR UPDATE`, NCF y un solo asiento `venta:`) y `cobrarVenta` funcionan bien.
- **Lo que no ocurre:** no se crea cita, PACS, evaluación, consumo de insumos ni médico, y no queda en la historia.

**C. POS**
- `venderPos` crea la cita con `citaDeVentaPos`, **fuera de la transacción** de la emisión. Si el cobro falla, devuelve
  la respuesta antes de crear la cita.
- La cita sale con un solo médico para toda la venta.
- **No crea PACS ni la evaluación.**

**D. Reversos**
- `anularVenta` → `reabrirCitaPos`: no cancela PACS ni la evaluación.
- La nota total (`notaCita.ts`) cancela PACS, pero no la evaluación.
- Varias reglas dependen del literal `'pos'`.

## Invariantes
| # | Estado | Por qué |
|---|---|---|
| I1 | a medias | El editor no tiene UUID; una factura podría quedar con dos citas (no hay índice) |
| I2 | **rompe** | Una venta a crédito en el POS marca la cita cobrada, y el cierre la suma |
| I3 | cumple | Un solo asiento `venta:` |
| I4 | cumple | — |
| I5 | a medias | No se cancelan la evaluación ni PACS al anular |
| I6 | cumple | — |
| I7 | a medias | La factura manual no gasta insumos |
| I8 | a medias | — |
| I9 | **rompe** | Una venta del POS sin cita si falla la cita o el cobro |
| I10 | a medias | El monto de la cita no usa el neto |

## Hallazgos
| # | Sev. | Hallazgo | Arreglo | Carlos | Estado |
|---|---|---|---|---|---|
| H1 | Alta | El POS no crea PACS ni la evaluación | `realizarCita()` común | no | **arreglado**: el POS crea PACS y la evaluación (`realizarCita`); probado |
| H2 | Alta | «Cobrar y completar» en la Agenda completa sin PACS ni evaluación | Llamar a `realizarCita()` | no | **arreglado**: «Cobrar y completar» usa `realizarCita` |
| H3 | Alta | Una venta a crédito en el POS marca la cita pagada (C53) | La cita nace sin `pagado_at`; la marca `sincronizarCitaPos` cuando se paga | no | **arreglado**: la cita nace sin cobrar y queda cobrada cuando la factura se paga (probado con un cobro parcial y el total) |
| H4 | Alta | La factura manual de un estudio no crea cita, PACS, evaluación ni insumos (C51) | Camino A | ya decidido | **servidor hecho**: al emitir se crea la cita con estudios, médico y neto, más PACS, evaluación e insumos (probado). Falta la pantalla (médico por línea, «Paciente atendido») |
| H5 | Media | La cita del POS va fuera de la transacción; si falla, la venta queda sin cita para siempre (C62) | Crear la cita dentro de `emitirVenta` | no | **arreglado**: la cita se crea dentro de la emisión; si el cobro falla, la cita ya está |
| H6 | Media | El POS acepta cualquier `cita_id` elegida (de otro paciente u otro día) | Validar paciente, día y que no tenga factura, con `FOR UPDATE` | no | **arreglado**: la cita elegida se valida (paciente, hoy, sin cobrar, sin otra factura); sin conexión, si ya no sirve, se crea otra |
| H7 | Media | El monto de la cita y de cada estudio no usa el neto (sin descuento ni ITBIS) | Usar `subtotal − descuento` | no | **arreglado**: neto de cada línea en el estudio y en la cita; cobrada por su costo |
| H8 | Media | Anular o la nota total no cancelan PACS ni la evaluación pendientes (C57) | `revertirEstudiosCita()` común | no | **arreglado**: `revertirCitaVenta` y `revertirEstudiosCita` (PACS cancelado y evaluación anulada); la cita creada queda cancelada (D-A3); probado |
| H9 | Media | El editor de Ventas puede crear dos borradores al reintentar | `uuid_origen` + `borradorDe()` | no | **servidor hecho**: `guardar` acepta `uuid` y reutiliza el borrador (probado). Falta que el editor lo mande |
| H10 | Baja | Factura a una empresa: la cita sale a nombre de la empresa | `paciente_atendido_id` | **sí** | **servidor hecho**: `paciente_atendido_id`. Falta la pantalla |
| H11 | Baja | Un solo médico por venta en el POS; ninguno en Ventas | `ventas.lineas.medico_id` | no | **arreglado**: `lineas.medico_id`; en el POS el médico pasa a cada línea |
| H12 | Info | «Estudio» no está definido | `items.requiere_cita` | **sí** | **servidor hecho**: `items.requiere_cita` (migración 063). Falta el interruptor en Ítems |
| H13 | Alta (preventivo) | Reglas atadas al literal `'pos'` (sincronizar, reabrir, «Por revisar», alertas, C13) | Usar «factura vigente con `origen <> 'cita'`» | no | **arreglado**: «Por revisar», alertas, C13, C28 y C42 usan `origen <> 'cita'` |
| H14 | Info | Una persona física con cédula sale con B02 por defecto | — | no | pendiente |

## Decisiones del camino A (Carlos, 27-nov)
- **D-A1 · Qué es un estudio:** interruptor «Se agenda (crea cita)» en cada ítem (`items.requiere_cita`). Al empezar
  queda encendido en todos los servicios. Lo usan la Agenda, el POS y Ventas.
- **D-A2 · Estado al facturar:** **completada a la hora de la factura**, como el POS. Los insumos, PACS y la evaluación
  salen en ese momento.
- **D-A3 · Al anular** la factura o con nota total: la cita creada por la venta **pasa a cancelada**. La cita que ya
  existía (la elegida en el POS) vuelve a pendiente.
- **D-A4 · Paciente de empresa:** campo **«Paciente atendido»**. La factura sale a la empresa y la cita a nombre del
  paciente.
- **D-A5 · Permiso:** con «Facturar» basta para crear la cita, y queda en la bitácora.

## Construcción del camino A
1. Migración `063`:
   - `lineas.medico_id`;
   - `items.requiere_cita`;
   - `documentos.paciente_atendido_id`;
   - `citas.venta_id`, con índice único.
2. `medico_id` y `esEstudio()` en shared, `guardar` y `convertir`.
3. `ventas/citaVenta.ts`: `citaDeVenta()` dentro de la transacción de `emitirVenta`.
   - Si hay paciente y una línea de estudio: cita completada sin `pagado_at`, `venta_id`, un estudio por línea con su
     médico y el costo neto.
   - Si falla, se revierte toda la emisión.
4. `agenda/realizar.ts`: `realizarCita()` (insumos, PACS y evaluación) después del commit.
   - La usan Ventas, el POS, la Agenda (H2) y Pacientes.
   - Si falla: «Por revisar · estudios».
5. POS: pasa `{medico, elegida}` a `emitirVenta`; la cita se crea aunque el cobro falle.
6. `sincronizarCitaPos` y `reabrirCitaPos` con `origen <> 'cita'`; la cita queda pagada solo cuando la factura está
   pagada.
7. H13 antes que todo.
8. `revertirEstudiosCita()` para anular y para la nota.
9. Asiento sin cambios.
10. Pantalla: médico por línea, «Paciente atendido» y enlaces a la cita, PACS y evaluación (mostrar a Carlos).
11. Interruptor en Ítems.
12. UUID en el editor.
13. Documentación y C51–C62.

## Consultas de cuadre
C51–C62 están en `tools/cuadre.sql` (bloque «ag-4»).

## Estado (27-nov-2026)
- **Servidor del camino A hecho** (migración **063**):
  - `ventas/citaVenta.ts` (`citaDeVenta`, dentro de `emitirVenta`);
  - `agenda/realizar.ts` (`realizarCita`);
  - `ventas/citaReverso.ts` (`revertirCitaVenta`, `revertirEstudiosCita`);
  - `ventas/guardarUuid.ts` (H9).
- **Probado por la API con datos ficticios:**
  - factura a una paciente con eco (−10 %), certificado y producto: la cita quedó completada y sin cobrar, con costo 3,700
    (los netos, sin el producto), médico por estudio, ECO-…-000001 en PACS y EVAL-…-00001;
  - emitir dos veces da 400;
  - cobro parcial: la cita sigue sin cobrar; cobro total: cobrada;
  - la Agenda no la cobra (409);
  - «Anular venta y cobros»: la cita queda cancelada, PACS cancelado y la evaluación anulada;
  - factura sin paciente: sin cita;
  - POS a crédito: la cita sale sin cobrar y con PACS.
- **Cuadre:** C01–C63 en 0. Quedan C13 (base de prueba sin cuentas) y las informativas C22, C24 y C42.
- **Falta (pantalla, primero se le muestra a Carlos):**
  - médico en cada línea de estudio del editor de Ventas;
  - «Paciente atendido» cuando el cliente es una empresa;
  - enlaces a la cita, PACS y la evaluación en la factura;
  - interruptor «Se agenda (crea cita)» en Ítems;
  - UUID en el editor.
