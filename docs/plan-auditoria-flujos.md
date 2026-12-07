# Plan: auditoría del flujo lógico de todo el sistema (por módulo y entre módulos)

> Pedido de Carlos (26-nov-2026): que Agenda, Finanzas y POS encajen sin duplicidad ni errores (cobros dobles, facturas
> repetidas, asientos de más o de menos). **Si se vende en el POS, la venta se agenda sola** en la Agenda con sus datos,
> fecha, día y hora exactos, con su asiento contable. Esto se hace después de la ronda de arreglos de las etapas 0–1 y de pos-3.
> Complementa `docs/plan-auditoria-agentes.md` (calidad, UI, seguridad…): aquí se audita **que los datos cuadren entre módulos**.

## 1. Cómo se trabaja
- **Agente:** `auditor-flujos` (`.claude/agents/auditor-flujos.md`). Recorre un flujo de punta a punta en el código: pantalla
  → API → transacciones → tablas → asientos → impresos. Comprueba las invariantes de §2 con consultas de cuadre sobre
  datos **ficticios**. Solo lee; los arreglos los aplica la sesión principal.
- **Resultado:** `docs/auditoria/flujo-<clave>.md` con el diagrama del flujo, las invariantes que cumple o rompe
  (evidencia `archivo:línea` o consulta SQL), el arreglo propuesto y su estado.
- **Prueba viva:** cada flujo se repite con Playwright sobre PostgreSQL local, con datos ficticios. Al final se corren las
  consultas de cuadre, que deben dar 0 filas.
- **Lo que cambie el comportamiento visible** (p. ej. que el POS cree citas) se le muestra a Carlos antes. Lo que corrija
  un descuadre se arregla directo y se avisa.

## 2. Invariantes (lo que nunca puede pasar)
| # | Invariante | Cómo se comprueba |
|---|---|---|
| I1 | **Una venta = un documento.** Una cita tiene como máximo una factura vigente, y una venta del POS una sola factura, aunque se toque dos veces o se caiga la red. | Índice único parcial + clave de idempotencia (UUID) en cada POST que mueve dinero |
| I2 | **Un cobro = un recibo = una entrada de dinero.** Lo cobrado en Agenda y en Ventas no se cuenta dos veces en cajas, cierres ni reportes. | Cuadre: Σ cobros vigentes de la factura = `pagado`; el cierre de Agenda y el de Ventas no comparten cobros |
| I3 | **Un hecho contable = un asiento.** Factura, cobro, gasto, pago, transferencia y anulación llevan su asiento una sola vez, o un aviso visible de por qué no. | Cuadre: documentos sin asiento y sin aviso = 0; asientos duplicados por `origen` = 0; debe = haber |
| I4 | **NCF / e-NCF** secuenciales, sin repetir ni saltar; cada uno con un solo documento; anulados en el 608. | Índice único (tipo, ncf); huecos contra `ncf_secuencias.actual` |
| I5 | **Anular revierte todo:** asiento de reverso, cobros, caja, inventario devuelto y nota de crédito o e-CF de anulación, en una sola transacción. | Recorrido de cada anulación |
| I6 | **Una sola hora:** todo en `timestamptz` y se muestra en America/Santo_Domingo. La cita del POS tiene la hora exacta de la venta. | Revisión de `now()`, `::date` y zonas |
| I7 | **Inventario:** cada consumo tiene su origen (cita, venta POS, salida) una vez, y al reabrir o anular se devuelve una vez. | Índice único de consumo activo por origen |
| I8 | **Permisos y bitácora:** cada paso exige su permiso del PHP y deja su registro (quién, cuándo, qué documento). | `revisar-rutas` + bitácora por flujo |
| I9 | **Nada a medias:** si un paso posterior falla (factura, asiento, e-CF), el anterior queda coherente y aparece en «Por revisar», no se pierde en silencio. | Lista «Por revisar» por módulo |
| I10 | **Mismo cálculo en todas partes:** totales, ITBIS, descuentos y redondeo salen de `packages/shared` (una sola función). | Búsqueda de cálculos propios (etapa 1 #2) |

## 3. Hallazgos preliminares (lectura del 26-nov, a confirmar en flu-1)
| # | Hallazgo | Evidencia | Propuesta |
|---|---|---|---|
| P1 | «Una cita, una factura» solo lo revisa el código: no hay índice único. Dos cobros a la vez podrían emitir dos facturas. | `ventas/desdeCita.ts` `facturaDeCita`; `sql/pg/043-ventas.sql` (`cita_id` sin índice único) | Migración: índice único parcial en `ventas.documentos (cita_id)` para facturas vigentes |
| P2 | **Dos caminos de dinero para la misma cita:** la Agenda lo asienta a su cuenta destino (caja chica o banco) y la factura lo cobra otra vez en el turno de Ventas. El asiento no se duplica (`contab.ts:11,32`), pero el cobro aparece en el cierre de Ventas **y** en el cierre de caja de la Agenda. | `agenda/cobros.ts:58-90`; `ventas/desdeCita.ts` (`cobrarVenta`) | Decidir un solo cierre o marcar esos cobros como «de la Agenda» en el de Ventas (decisión D2) |
| P3 | El POS no crea la cita (pedido de Carlos). | `ventas/pos.ts` | §4 |
| P4 | El POS no tiene clave de idempotencia: un doble toque o un reintento por red puede emitir dos facturas. | `pos/PaginaPos.tsx` (`vender`), `ventas/pos.ts` | UUID por venta, guardado con índice único (sirve también para pos-3) |
| P5 | Si la factura de una cita falla, la cita queda cobrada sin factura (se avisa, pero no hay lista para reintentar). | `agenda/cobros.ts` (`factura_error`) | Sección «Por revisar» con «Emitir factura» |

## 4. POS → Agenda (propuesta para que Carlos apruebe)
- **Cuándo:** al vender en el POS un ítem **agendable** (servicio con duración o de una familia clínica: consulta, laboratorio,
  imágenes) a un **paciente**.
- **Qué se crea:** una cita **completada y pagada** con la fecha, el día y la hora exactos de la venta.
  - Sus estudios son las líneas del recibo.
  - Su `costo_final` es el total; queda con su médico, si el ítem lo pide (selector en el POS, D3).
  - Queda con `origen = 'pos'` y la factura enlazada (`cita_id`).
- **Sin duplicar:** si el paciente ya tiene una cita de hoy pendiente con esos estudios, el POS la muestra («Cita de hoy
  10:30 · Dr. …») y **cobra esa cita** en vez de crear otra.
- **Un solo asiento:** la factura del POS lleva el asiento de Ventas. La cita queda pagada **sin** asiento propio
  (`asiento_por = 'ventas'`), al revés de lo que pasa al cobrar desde la Agenda (I3).
- **Inventario:** los insumos por estudio se consumen una sola vez, por la cita (I7).
- **Anular la factura del POS:** la cita vuelve a «sin cobrar» o se cancela (D4), y el inventario se devuelve.
- **Consumidor final sin paciente:** no se crea cita, o se crea un paciente rápido (D1).

## 5. Flujos a auditar (rondas)
| Ronda | Flujo | Módulos |
|---|---|---|
| flu-0 | Agente `auditor-flujos`, consultas de cuadre (`tools/cuadre.sql`) y base ficticia de prueba | — |
| flu-1 (**hecha 26-nov**, `docs/auditoria/flujo-1-dinero.md`) | **Dinero de la cita y del POS:** agendar → cobrar (Agenda) → factura → caja → asiento; POS → factura → cita → caja → asiento; P1–P5 | Agenda, Ventas, POS, Caja, Contabilidad |
| flu-2 | **Anulaciones y reversos:** anular cobro, factura, cita cobrada y venta del POS; reabrir caja; nota de crédito y 608 | Ventas, Agenda, Caja, e-CF |
| flu-3 | **Inventario:** consumo por cita, por POS, salida y devolución; lotes FEFO; órdenes de compra → recepción | Inventario, Agenda, POS, Compras |
| flu-4 | **Lo que sale:** compras, gastos, Gasto Express, pagos, transferencias y conciliación → asientos | Compras, Tesorería, Contabilidad |
| flu-5 | **e-CF y NCF:** secuencias, emisión, cola, rechazo y reenvío, contingencia (pos-3), 606/607/608 | Fiscal, Ventas, Compras |
| flu-6 (**con fin-13**, 7-dic) | **Clínico:** factura → orden «Solicitado» → cita → evaluación → nota → receta, orden o certificado → PACS → reporte de salud (un documento por cita, firmas, QR) | Agenda, Historia, Evaluación, Docmed, PACS |
| flu-7 | **Seguro (ARS)** cuando llegue fin-9: cobertura, copago y reclamación sin doble cobro al paciente | Ventas, Agenda |
| flu-8 | **Cuadre automático:** las consultas de cuadre corren cada noche (cron) y avisan en la campanita si algo no cuadra | Todos |

## 6. Decisiones de Carlos (26-nov-2026)
- **D1. Consumidor final:** se crea igual una cita rápida en la Agenda como «Consumidor final».
  - Lleva datos que dicen de dónde viene: origen POS, la factura y el nombre o la cédula si se escribieron.
  - Después se puede convertir en paciente desde la cita. Es opcional.
- **D2. Cobro de cita facturado:** cuenta **solo en el cierre de Ventas**; el cierre de la Agenda no lo suma.
- **D3. Médico:** el POS **selecciona el médico** para la cita.
- **D4. Anular una venta del POS que creó una cita:** la cita vuelve a **«sin cobrar»** con estado **pendiente**.
