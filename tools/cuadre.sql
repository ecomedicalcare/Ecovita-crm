\pset footer off
\echo C01 cita con mas de una factura vigente
SELECT cita_id, count(*) n, string_agg(coalesce(numero,'borrador'), ', ') FROM ventas.documentos WHERE cita_id IS NOT NULL AND tipo='factura' AND estado<>'anulada' AND deleted_at IS NULL GROUP BY cita_id HAVING count(*)>1;
\echo C02 pagado distinto de la suma de cobros vigentes
SELECT d.id, d.numero, d.pagado, coalesce(sum(c.monto) FILTER (WHERE c.anulado_en IS NULL),0) cobros FROM ventas.documentos d LEFT JOIN ventas.cobros c ON c.documento_id=d.id WHERE d.deleted_at IS NULL AND d.tipo='factura' GROUP BY d.id HAVING d.pagado <> coalesce(sum(c.monto) FILTER (WHERE c.anulado_en IS NULL),0);
\echo C03 estado incoherente con lo cobrado (flu-2 / H3: lo acreditado por notas de credito tambien cuenta)
SELECT id, numero, estado, total, pagado FROM ventas.documentos WHERE deleted_at IS NULL AND tipo='factura' AND estado NOT IN ('borrador','anulada') AND estado <> CASE WHEN pagado>=total-acreditado THEN 'pagada' WHEN pagado>0 THEN 'parcial' ELSE 'emitida' END;
\echo C04 factura anulada o borrador con cobros vigentes
SELECT d.id, d.numero, d.estado, c.numero FROM ventas.documentos d JOIN ventas.cobros c ON c.documento_id=d.id AND c.anulado_en IS NULL WHERE d.estado IN ('anulada','borrador') OR d.deleted_at IS NOT NULL;
\echo C05 cita sin cobro (anulado en Agenda) con factura vigente cobrada
SELECT ci.id cita, d.numero, d.estado, d.pagado FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.estado<>'anulada' AND d.deleted_at IS NULL WHERE ci.pagado_at IS NULL AND d.pagado>0;
\echo C06 cita cobrada cuya factura vigente esta sin cobrar o a medias
SELECT ci.id cita, ci.monto_pagado, d.numero, d.estado, d.total, d.pagado FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.estado<>'anulada' AND d.deleted_at IS NULL WHERE ci.pagado_at IS NOT NULL AND d.estado IN ('borrador','emitida','parcial');
\echo C07 monto cobrado en la cita distinto del total de su factura (redondeo del descuento repartido)
SELECT ci.id cita, ci.monto_pagado, ci.costo_final, d.numero, d.total FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.estado<>'anulada' AND d.deleted_at IS NULL WHERE ci.pagado_at IS NOT NULL AND coalesce(ci.monto_pagado, ci.costo_final) <> d.total;
\echo C08 factura anulada pero la cita sigue cobrada (con asiento y dinero en la caja chica o banco; ag-2b: si se volvio a cobrar en la Agenda despues de anular, no cuenta)
SELECT ci.id cita, ci.asiento_id, d.numero FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.estado='anulada' WHERE ci.pagado_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ventas.documentos d2 WHERE d2.cita_id=ci.id AND d2.tipo='factura' AND d2.estado<>'anulada' AND d2.deleted_at IS NULL) AND NOT EXISTS (SELECT 1 FROM agenda.cita_pagos cp WHERE cp.cita_id=ci.id AND cp.anulado_en IS NULL AND cp.deleted_at IS NULL AND cp.creado_en > coalesce(d.anulada_en, '-infinity'));
\echo C09 D2 cobro de cita facturado contado en los DOS cierres (con el criterio vigente de la Agenda: debe dar 0)
SELECT ci.id cita, d.numero, c.numero recibo FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.estado<>'anulada' AND d.deleted_at IS NULL JOIN ventas.cobros c ON c.documento_id=d.id AND c.anulado_en IS NULL AND c.caja_sesion_id IS NOT NULL WHERE ci.deleted_at IS NULL AND ci.estado<>'cancelada' AND (ci.pagado_at IS NOT NULL OR ci.estado='completada') AND NOT EXISTS (SELECT 1 FROM ventas.documentos vd JOIN ventas.cobros vc ON vc.documento_id=vd.id AND vc.anulado_en IS NULL AND vc.caja_sesion_id IS NOT NULL WHERE vd.cita_id=ci.id AND vd.tipo='factura' AND vd.estado<>'anulada' AND vd.deleted_at IS NULL);
\echo C10 asiento duplicado por origen (referencia) confirmado (flu-2 / H11: el que tiene reversa ya no cuenta)
SELECT a.referencia, count(*) FROM contabilidad.asientos a WHERE a.estado='confirmado' AND a.deleted_at IS NULL AND a.referencia IS NOT NULL AND a.referencia NOT LIKE 'reversa:%' AND NOT EXISTS (SELECT 1 FROM contabilidad.asientos r WHERE r.referencia='reversa:'||a.id AND r.estado='confirmado' AND r.deleted_at IS NULL) GROUP BY a.referencia HAVING count(*)>1;
\echo C11 asiento descuadrado (cabecera o detalle)
SELECT a.id, a.numero, a.total_debe, a.total_haber, sum(d.debe) debe, sum(d.haber) haber FROM contabilidad.asientos a JOIN contabilidad.asientos_detalle d ON d.asiento_id=a.id AND d.deleted_at IS NULL WHERE a.deleted_at IS NULL AND a.estado='confirmado' GROUP BY a.id HAVING sum(d.debe)<>sum(d.haber) OR sum(d.debe)<>a.total_debe OR a.total_debe<>a.total_haber;
\echo C12 doble asiento del mismo dinero de la cita (Agenda y Ventas) (la devolucion de una nota de credito va en el asiento de la nota: no cuenta)
SELECT d.id, d.numero, d.asiento_id doc_asiento, c.numero recibo, c.asiento_id cobro_asiento FROM ventas.documentos d LEFT JOIN ventas.cobros c ON c.documento_id=d.id AND c.anulado_en IS NULL AND c.monto > 0 WHERE d.origen='cita' AND (d.asiento_id IS NOT NULL OR c.asiento_id IS NOT NULL);
\echo C13 cita cobrada en la Agenda sin asiento confirmado (las del POS se asientan en Ventas: no cuentan)
SELECT ci.id, ci.pagado_at, ci.monto_pagado FROM agenda.citas ci WHERE ci.deleted_at IS NULL AND ci.pagado_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ventas.documentos dp WHERE dp.cita_id=ci.id AND dp.origen<>'cita' AND dp.tipo='factura' AND dp.estado<>'anulada' AND dp.deleted_at IS NULL) AND NOT EXISTS (SELECT 1 FROM contabilidad.asientos a WHERE a.id=ci.asiento_id AND a.estado='confirmado' AND a.deleted_at IS NULL);
\echo C14 cobro vigente sin asiento cuya factura si lo tiene (no aparece en Contabilizar pendientes)
SELECT c.id, c.numero, d.numero FROM ventas.cobros c JOIN ventas.documentos d ON d.id=c.documento_id WHERE c.anulado_en IS NULL AND c.asiento_id IS NULL AND d.asiento_id IS NOT NULL;
\echo C15 cobro anulado con asiento confirmado (no revertido)
SELECT c.id, c.numero, a.numero FROM ventas.cobros c JOIN contabilidad.asientos a ON a.id=c.asiento_id WHERE c.anulado_en IS NOT NULL AND a.estado='confirmado';
\echo C16 factura anulada con asiento confirmado sin reversa
SELECT d.id, d.numero, a.numero FROM ventas.documentos d JOIN contabilidad.asientos a ON a.id=d.asiento_id WHERE d.estado='anulada' AND a.estado='confirmado' AND NOT EXISTS (SELECT 1 FROM contabilidad.asientos r WHERE r.referencia='reversa:'||a.id AND r.estado='confirmado');
\echo C17 turno cerrado cuyos totales guardados ya no cuadran (cobros de Ventas y de la Agenda vigentes o devueltos en otro turno, menos devoluciones recibidas; igual que totalesDe)
SELECT s.id, s.numero, (s.totales->>'total')::numeric guardado, hoy.t hoy FROM ventas.caja_sesiones s, LATERAL (SELECT coalesce((SELECT sum(c.monto) FROM ventas.cobros c WHERE c.caja_sesion_id=s.id AND (c.anulado_en IS NULL OR (c.anulado_caja_sesion_id IS NOT NULL AND c.anulado_caja_sesion_id<>s.id))),0) - coalesce((SELECT sum(c.monto) FROM ventas.cobros c WHERE c.anulado_caja_sesion_id=s.id AND c.caja_sesion_id IS DISTINCT FROM s.id),0) + coalesce((SELECT sum(p.monto) FROM agenda.cita_pagos p WHERE p.caja_sesion_id=s.id AND p.deleted_at IS NULL AND (p.anulado_en IS NULL OR (p.anulado_caja_sesion_id IS NOT NULL AND p.anulado_caja_sesion_id<>s.id)) AND NOT EXISTS (SELECT 1 FROM ventas.documentos vd JOIN ventas.cobros vc ON vc.documento_id=vd.id AND vc.anulado_en IS NULL AND vc.caja_sesion_id IS NOT NULL WHERE vd.cita_id=p.cita_id AND vd.tipo='factura' AND vd.estado<>'anulada' AND vd.deleted_at IS NULL)),0) - coalesce((SELECT sum(p.monto) FROM agenda.cita_pagos p WHERE p.anulado_caja_sesion_id=s.id AND p.caja_sesion_id IS DISTINCT FROM s.id AND p.deleted_at IS NULL),0) t) hoy WHERE s.estado='cerrada' AND (s.totales->>'total')::numeric <> hoy.t;
\echo C18 cobro fuera de todo turno (no sale en ningun cierre de Ventas)
SELECT c.id, c.numero, c.fecha, c.monto, c.metodo FROM ventas.cobros c WHERE c.anulado_en IS NULL AND c.caja_sesion_id IS NULL;
\echo C19 cobro cuya fecha cae fuera del rango de su turno
SELECT c.id, c.numero, c.fecha, s.numero, s.abierta_en, s.cerrada_en FROM ventas.cobros c JOIN ventas.caja_sesiones s ON s.id=c.caja_sesion_id WHERE c.fecha < s.abierta_en OR (s.cerrada_en IS NOT NULL AND s.reabierta_en IS NULL AND c.fecha > s.cerrada_en);
\echo C20 venta del POS sin conexion cuyo cobro entro a un turno abierto despues de la venta (hora real vs turno)
SELECT d.numero, d.emitida_en, s.numero turno, s.abierta_en FROM ventas.documentos d JOIN ventas.cobros c ON c.documento_id=d.id AND c.anulado_en IS NULL JOIN ventas.caja_sesiones s ON s.id=c.caja_sesion_id WHERE d.pos_equipo_id IS NOT NULL AND d.emitida_en < s.abierta_en;
\echo C21 uuid del POS atascado: borrador vivo con mas de 1 hora (los borrados ya no bloquean: H13 los libera al reintentar)
SELECT id, numero, estado, creado_en FROM ventas.documentos WHERE uuid_origen IS NOT NULL AND estado='borrador' AND deleted_at IS NULL AND creado_en < now()-interval '1 hour';
\echo C22 venta del POS de contado emitida y no cobrada del todo (las ventas a credito con 0 dias tambien salen: revisar a mano)
SELECT d.id, d.numero, d.estado, d.total, d.pagado FROM ventas.documentos d WHERE d.uuid_origen IS NOT NULL AND d.tipo='factura' AND d.estado IN ('emitida','parcial') AND d.vence <= d.fecha;
\echo C23 caja chica o banco: saldo distinto de la suma de sus movimientos (solo informativo: depende del saldo inicial)
SELECT 'caja' t, k.id, k.saldo_actual, coalesce(sum(CASE WHEN m.tipo IN ('ingreso','reposicion') THEN m.monto ELSE -m.monto END),0) mov FROM contabilidad.caja_chica k LEFT JOIN contabilidad.caja_chica_movimientos m ON m.caja_chica_id=k.id AND m.deleted_at IS NULL WHERE k.deleted_at IS NULL GROUP BY k.id HAVING k.saldo_actual <> coalesce(sum(CASE WHEN m.tipo IN ('ingreso','reposicion') THEN m.monto ELSE -m.monto END),0);
\echo C24 (informativa desde H7 y ag-4) cita completada sin cobrar: no suma al cierre, va a «Por cobrar» o se cobra en Ventas
SELECT id, estado, costo_final FROM agenda.citas WHERE deleted_at IS NULL AND estado='completada' AND pagado_at IS NULL AND coalesce(costo_final,0)>0;
-- flu-2 (anulaciones y reversos, docs/auditoria/flujo-2-anulaciones.md). C32 se quitó: con H5 ya no resta dos veces.
\pset footer off
\echo C25 factura anulada con NCF que no esta en el 608
SELECT d.id, d.numero, d.ncf FROM ventas.documentos d WHERE d.estado='anulada' AND d.ncf IS NOT NULL AND NOT EXISTS (SELECT 1 FROM finanzas.ncf_anulados a WHERE a.deleted_at IS NULL AND left(a.desde_ncf,3)=left(d.ncf,3) AND substr(d.ncf,4)::bigint BETWEEN substr(a.desde_ncf,4)::bigint AND substr(a.hasta_ncf,4)::bigint);
\echo C26 NCF en el 608 que tiene un documento vigente (a la vez en el 607 y en el 608)
SELECT d.id, d.numero, d.ncf, d.estado, a.id anulado FROM ventas.documentos d JOIN finanzas.ncf_anulados a ON a.deleted_at IS NULL AND left(a.desde_ncf,3)=left(d.ncf,3) AND substr(d.ncf,4)::bigint BETWEEN substr(a.desde_ncf,4)::bigint AND substr(a.hasta_ncf,4)::bigint WHERE d.ncf IS NOT NULL AND d.estado<>'anulada' AND d.deleted_at IS NULL;
\echo C27 e-CF anulado en el sistema que sigue en la cola o ya fue aceptado por la DGII (necesita nota de credito E34; flu-2 / H2: «anulado» = sacado de la cola)
SELECT d.id, d.numero, d.ncf, e.estado ecf, e.track_id FROM ventas.documentos d JOIN finanzas.ecf_envios e ON e.documento_id=d.id WHERE d.estado='anulada' AND e.estado NOT IN ('rechazado','anulado');
\echo C28 factura anulada de una venta del POS cuya cita sigue completada, cobrada o con insumos sin devolver (D4 a medias)
SELECT d.numero, ci.id cita, ci.estado, ci.pagado_at, k.id consumo FROM ventas.documentos d JOIN agenda.citas ci ON ci.id=d.cita_id LEFT JOIN inventario.consumos_cita k ON k.cita_id=ci.id AND k.devuelto_en IS NULL WHERE d.origen<>'cita' AND d.estado='anulada' AND ci.deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM ventas.documentos d2 WHERE d2.cita_id=ci.id AND d2.estado<>'anulada' AND d2.deleted_at IS NULL) AND (ci.estado NOT IN ('pendiente','cancelada') OR (ci.pagado_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM agenda.cita_pagos cp WHERE cp.cita_id=ci.id AND cp.anulado_en IS NULL AND cp.deleted_at IS NULL AND cp.creado_en > coalesce(d.anulada_en, '-infinity'))) OR k.id IS NOT NULL);
\echo C29 consumo de inventario activo de una cita que ya no esta completada (cancelada, no-show, pendiente) o esta en la papelera
SELECT k.cita_id, ci.estado, ci.deleted_at, k.documentos FROM inventario.consumos_cita k JOIN agenda.citas ci ON ci.id=k.cita_id WHERE k.devuelto_en IS NULL AND (ci.estado<>'completada' OR ci.deleted_at IS NOT NULL);
\echo C30 cita cancelada, no-show o en la papelera con factura vigente
SELECT ci.id cita, ci.estado, ci.deleted_at, d.numero, d.estado, d.pagado FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.estado<>'anulada' AND d.deleted_at IS NULL WHERE ci.estado IN ('cancelada','no_show') OR ci.deleted_at IS NOT NULL;
\echo C31 doble ingreso: cita con asiento propio de la Agenda y factura vigente que tambien se asento en Ventas (POS o manual)
SELECT ci.id cita, ci.asiento_id, d.numero, d.origen, d.asiento_id FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.estado<>'anulada' AND d.deleted_at IS NULL JOIN contabilidad.asientos a ON a.id=ci.asiento_id AND a.estado='confirmado' WHERE d.asiento_id IS NOT NULL OR d.origen<>'cita';
\echo C33 cobro anulado sin devolucion despues de cerrado su turno (anular y cerrar a la vez)
SELECT c.numero, c.monto, s.numero turno, s.cerrada_en, c.anulado_en FROM ventas.cobros c JOIN ventas.caja_sesiones s ON s.id=c.caja_sesion_id WHERE c.anulado_en IS NOT NULL AND c.anulado_caja_sesion_id IS NULL AND s.estado='cerrada' AND s.reabierta_en IS NULL AND c.anulado_en > s.cerrada_en;
\echo C34 cobro guardado en un turno que ya estaba cerrado cuando se cobro (cobrar y cerrar a la vez; no aplica a lo subido sin conexion)
SELECT c.numero, c.fecha, s.numero, s.cerrada_en FROM ventas.cobros c JOIN ventas.caja_sesiones s ON s.id=c.caja_sesion_id JOIN ventas.documentos d ON d.id=c.documento_id WHERE d.pos_equipo_id IS NULL AND s.cerrada_en IS NOT NULL AND s.reabierta_en IS NULL AND c.fecha > s.cerrada_en;
\echo C35 asiento de cita repetido sin reversa (C10 contando los revertidos en periodo cerrado como vigentes)
SELECT a.referencia, count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM contabilidad.asientos r WHERE r.referencia='reversa:'||a.id AND r.estado='confirmado')) vivos FROM contabilidad.asientos a WHERE a.estado='confirmado' AND a.deleted_at IS NULL AND a.referencia LIKE 'cita:%' GROUP BY a.referencia HAVING count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM contabilidad.asientos r WHERE r.referencia='reversa:'||a.id AND r.estado='confirmado'))>1;
\echo C36 cita con asiento cancelado o revertido que sigue apuntando a el
SELECT ci.id, ci.asiento_id, a.estado FROM agenda.citas ci JOIN contabilidad.asientos a ON a.id=ci.asiento_id WHERE a.estado<>'confirmado' OR EXISTS (SELECT 1 FROM contabilidad.asientos r WHERE r.referencia='reversa:'||a.id AND r.estado='confirmado');
\echo C37 factura con NCF sin tipo de comprobante valido (al anularla no entraria al 608)
SELECT d.id, d.numero, d.ncf, d.ncf_tipo_id FROM ventas.documentos d WHERE d.ncf IS NOT NULL AND NOT EXISTS (SELECT 1 FROM finanzas.ncf_tipos t WHERE t.id=d.ncf_tipo_id);
\echo C38 anulacion sin registro en la bitacora
SELECT 'factura' t, d.id, d.numero FROM ventas.documentos d WHERE d.estado='anulada' AND NOT EXISTS (SELECT 1 FROM sistema.auditoria x WHERE x.accion='anular_factura' AND x.referencia_id=d.id) UNION ALL SELECT 'cobro', c.id, c.numero FROM ventas.cobros c WHERE c.anulado_en IS NOT NULL AND NOT EXISTS (SELECT 1 FROM sistema.auditoria x WHERE x.accion='anular_cobro' AND x.referencia_id=c.documento_id);
\echo C39 cotizacion anulada despues de convertida (su factura sigue viva)
SELECT c.id, c.numero, f.numero factura, f.estado FROM ventas.documentos c JOIN ventas.documentos f ON f.documento_origen_id=c.id AND f.deleted_at IS NULL AND f.estado<>'anulada' WHERE c.tipo='cotizacion' AND c.estado='anulada';
\echo C40 cita sin cobro que conserva un asiento confirmado de la Agenda (dinero en caja chica o banco sin cobro)
SELECT ci.id, ci.estado, a.numero FROM agenda.citas ci JOIN contabilidad.asientos a ON a.id=ci.asiento_id AND a.estado='confirmado' WHERE ci.pagado_at IS NULL AND ci.deleted_at IS NULL;
\echo C41 anulacion a medias: factura emitida sin cobros vigentes y con todos sus cobros anulados
SELECT d.id, d.numero, d.estado, d.origen, max(c.anulado_en) ultimo_anulado FROM ventas.documentos d JOIN ventas.cobros c ON c.documento_id=d.id WHERE d.tipo='factura' AND d.estado='emitida' AND d.deleted_at IS NULL GROUP BY d.id HAVING bool_and(c.anulado_en IS NOT NULL);
\echo C42 (informativa) cita de una venta por cobrar: la Agenda ya no la cobra (H4 de flu-2), se cobra en Ventas
SELECT ci.id, ci.estado, d.numero, d.estado FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.origen<>'cita' AND d.estado IN ('emitida','parcial') AND d.deleted_at IS NULL WHERE ci.pagado_at IS NULL AND ci.asiento_id IS NULL AND ci.deleted_at IS NULL AND ci.estado NOT IN ('cancelada','no_show');
-- flu-2 / H2 + H3 (nota de credito B04/E34 y ANECF)
\echo C43 acreditado de la factura distinto de la suma de sus notas de credito vigentes
SELECT d.id, d.numero, d.acreditado, coalesce(sum(n.total),0) notas FROM ventas.documentos d LEFT JOIN ventas.documentos n ON n.documento_origen_id=d.id AND n.tipo='nota_credito' AND n.estado<>'anulada' AND n.deleted_at IS NULL WHERE d.tipo='factura' AND d.deleted_at IS NULL GROUP BY d.id HAVING abs(d.acreditado-coalesce(sum(n.total),0))>0.005;
\echo C44 factura acreditada por encima de su total, o devuelta por encima de lo cobrado
SELECT id, numero, total, acreditado, pagado FROM ventas.documentos WHERE tipo='factura' AND deleted_at IS NULL AND (acreditado>total+0.005 OR pagado<-0.005);
\echo C45 devolucion (cobro negativo) mayor que su nota de credito, o nota sin el NCF modificado
SELECT n.id, n.numero, n.total, -sum(c.monto) devuelto FROM ventas.documentos n JOIN ventas.cobros c ON c.nota_credito_id=n.id AND c.anulado_en IS NULL GROUP BY n.id HAVING -sum(c.monto)>n.total+0.005
UNION ALL SELECT n.id, n.numero, n.total, NULL FROM ventas.documentos n LEFT JOIN ventas.documentos o ON o.id=n.documento_origen_id WHERE n.tipo='nota_credito' AND (o.ncf IS NULL OR n.ncf IS NULL);
\echo C46 nota de credito sin asiento cuya factura si lo tiene (no aparece en Contabilizar pendientes si falla)
SELECT n.id, n.numero, o.numero factura FROM ventas.documentos n JOIN ventas.documentos o ON o.id=n.documento_origen_id WHERE n.tipo='nota_credito' AND n.estado='emitida' AND n.asiento_id IS NULL AND o.asiento_id IS NOT NULL;
\echo C47 e-NCF anulado cuyo ANECF no fue aceptado por la DGII (pendiente, con error o rechazado)
SELECT id, desde_ncf, hasta_ncf, anecf_estado, anecf_intentos FROM finanzas.ncf_anulados WHERE deleted_at IS NULL AND upper(left(desde_ncf,1))='E' AND anecf_estado IN ('pendiente','error','rechazado'); -- sin anecf_estado: rechazado con la secuencia utilizada (no va al ANECF)
\echo C48 e-CF anulado antes de enviarse (sacado de la cola) sin su e-NCF en los anulados (no iria al ANECF)
SELECT e.encf, d.numero FROM finanzas.ecf_envios e JOIN ventas.documentos d ON d.id=e.documento_id WHERE e.estado='anulado' AND NOT EXISTS (SELECT 1 FROM finanzas.ncf_anulados a WHERE a.desde_ncf=e.encf AND a.deleted_at IS NULL);
\echo C49 nota de credito E34 rechazada por la DGII (acreditado, devolucion y asiento aplicados sin comprobante valido)
SELECT n.id, n.numero, n.ncf, e.estado FROM ventas.documentos n JOIN finanzas.ecf_envios e ON e.documento_id=n.id WHERE n.tipo='nota_credito' AND e.estado='rechazado';
\echo C50 asiento descuadrado de una nota de credito
SELECT a.numero, sum(d.debe) debe, sum(d.haber) haber FROM contabilidad.asientos a JOIN contabilidad.asientos_detalle d ON d.asiento_id=a.id WHERE a.referencia LIKE 'nota:%' GROUP BY a.id, a.numero HAVING abs(sum(d.debe)-sum(d.haber))>0.005;
-- ag-4 (paciente → factura sin cita, camino A; docs/auditoria/flujo-4-sin-cita.md)
\pset footer off
\echo C51 ag-4 factura vigente a paciente con linea de estudio y sin cita (camino A: debe crearla al emitir)
SELECT d.id, d.numero, d.origen, count(*) estudios FROM ventas.documentos d JOIN ventas.lineas l ON l.documento_id=d.id JOIN finanzas.items i ON i.id=l.item_id WHERE d.tipo='factura' AND d.estado NOT IN ('borrador','anulada') AND d.deleted_at IS NULL AND d.cita_id IS NULL AND d.origen<>'cita' AND coalesce(i.requiere_cita,false) AND coalesce(d.paciente_id,(SELECT k.paciente_id FROM finanzas.contactos k WHERE k.id=d.contacto_id)) IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ventas.documentos n WHERE n.documento_origen_id=d.id AND n.tipo='nota_credito' AND n.cita_id IS NOT NULL AND n.estado<>'anulada') GROUP BY d.id;
\echo C52 ag-4 cita creada por una venta que ninguna factura ni nota apunta (huerfana)
SELECT ci.id, ci.origen, ci.estado, ci.pagado_at FROM agenda.citas ci WHERE ci.deleted_at IS NULL AND coalesce(ci.origen,'') IN ('pos','ventas') AND NOT EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id=ci.id AND d.deleted_at IS NULL);
\echo C53 ag-4 cita cobrada cuya factura de Ventas o POS no esta pagada (credito o parcial marcada como cobrada)
SELECT ci.id cita, d.numero, d.estado, d.total, d.pagado, ci.monto_pagado FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.estado<>'anulada' AND d.deleted_at IS NULL WHERE d.origen<>'cita' AND ci.pagado_at IS NOT NULL AND d.estado<>'pagada';
\echo C54 ag-4 cita de una venta con asiento propio (el unico asiento es el venta: de la factura)
SELECT ci.id, ci.asiento_id, d.numero FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.origen<>'cita' AND d.estado<>'anulada' AND d.deleted_at IS NULL WHERE ci.asiento_id IS NOT NULL;
\echo C55 ag-4 cita completada de una venta con estudio de modalidad PACS sin su estudio en PACS
SELECT ci.id, ce.estudio, sc.pacs_modalidad FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.origen<>'cita' AND d.estado<>'anulada' AND d.deleted_at IS NULL JOIN agenda.cita_estudios ce ON ce.cita_id=ci.id AND ce.deleted_at IS NULL JOIN finanzas.items i ON i.id=ce.item_id JOIN finanzas.item_subcategorias sc ON sc.id=i.subcategoria_id WHERE ci.estado='completada' AND ci.paciente_id IS NOT NULL AND ci.deleted_at IS NULL AND upper(trim(sc.pacs_modalidad)) IN ('ECO','RX','TAC','RMN','OTR') AND NOT EXISTS (SELECT 1 FROM pacs.estudios e WHERE e.cita_id=ci.id AND e.item_id=ce.item_id AND e.deleted_at IS NULL);
\echo C56 ag-4 cita completada de una venta con estudio que genera evaluacion y sin evaluacion
SELECT ci.id FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.origen<>'cita' AND d.estado<>'anulada' AND d.deleted_at IS NULL WHERE ci.estado='completada' AND ci.paciente_id IS NOT NULL AND ci.deleted_at IS NULL AND EXISTS (SELECT 1 FROM agenda.cita_estudios ce JOIN finanzas.items i ON i.id=ce.item_id JOIN finanzas.item_subcategorias sc ON sc.id=i.subcategoria_id WHERE ce.cita_id=ci.id AND ce.deleted_at IS NULL AND coalesce(sc.genera_evaluacion, sistema.sin_tildes(coalesce(sc.nombre,'')) ~ '(certificad|evaluacion|ocupacional|pre.?empleo)')) AND NOT EXISTS (SELECT 1 FROM clinico.evaluaciones e WHERE e.cita_id=ci.id AND e.deleted_at IS NULL);
\echo C57 ag-4 PACS o evaluacion pendientes de una cita que volvio a pendiente o cuya factura se anulo (estudio no realizado)
SELECT 'pacs' t, e.numero_estudio ref, ci.id cita, ci.estado FROM pacs.estudios e JOIN agenda.citas ci ON ci.id=e.cita_id WHERE e.deleted_at IS NULL AND e.estado IN ('solicitado','en_proceso') AND (ci.estado NOT IN ('completada') OR ci.deleted_at IS NOT NULL)
UNION ALL SELECT 'evaluacion', ev.codigo, ci.id, ci.estado FROM clinico.evaluaciones ev JOIN agenda.citas ci ON ci.id=ev.cita_id WHERE ev.deleted_at IS NULL AND ev.estado='solicitada' AND (ci.estado<>'completada' OR ci.deleted_at IS NOT NULL);
\echo C58 ag-4 hora de la cita CREADA por la venta (la elegida conserva su hora) distinta de la hora de emision (mas de 5 minutos; I6)
SELECT ci.id, ci.fecha, d.numero, d.emitida_en FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.origen<>'cita' AND d.deleted_at IS NULL WHERE coalesce(ci.origen,'') IN ('pos','ventas') AND ci.venta_id=d.id AND abs(extract(epoch FROM ci.fecha-d.emitida_en))>300;
\echo C59 ag-4 produccion por medico: estudios de la cita distintos de las lineas de servicio de su factura (monto neto sin ITBIS)
SELECT d.numero, ci.id cita, (SELECT coalesce(sum(ce.costo),0) FROM agenda.cita_estudios ce WHERE ce.cita_id=ci.id AND ce.deleted_at IS NULL) cita, (SELECT coalesce(sum(l.subtotal-l.descuento),0) FROM ventas.lineas l LEFT JOIN finanzas.items i ON i.id=l.item_id WHERE l.documento_id=d.id AND coalesce(i.requiere_cita,false)) factura FROM ventas.documentos d JOIN agenda.citas ci ON ci.id=d.cita_id WHERE d.tipo='factura' AND d.origen<>'cita' AND d.estado<>'anulada' AND d.deleted_at IS NULL AND coalesce(ci.origen,'') IN ('pos','ventas') AND (SELECT coalesce(sum(ce.costo),0) FROM agenda.cita_estudios ce WHERE ce.cita_id=ci.id AND ce.deleted_at IS NULL) <> (SELECT coalesce(sum(l.subtotal-l.descuento),0) FROM ventas.lineas l LEFT JOIN finanzas.items i ON i.id=l.item_id WHERE l.documento_id=d.id AND coalesce(i.requiere_cita,false));
\echo C60 ag-4 estudio de una cita de venta sin medico
SELECT ci.id, ce.estudio FROM agenda.citas ci JOIN agenda.cita_estudios ce ON ce.cita_id=ci.id AND ce.deleted_at IS NULL WHERE ci.deleted_at IS NULL AND ci.estado<>'cancelada' AND coalesce(ci.origen,'') IN ('pos','ventas') AND ce.medico_id IS NULL;
\echo C61 ag-4 insumos consumidos de una cita de venta cuya factura esta anulada o con nota total (debieron volver; I7)
SELECT k.cita_id, k.documentos FROM inventario.consumos_cita k JOIN agenda.citas ci ON ci.id=k.cita_id WHERE k.devuelto_en IS NULL AND coalesce(ci.origen,'') IN ('pos','ventas') AND NOT EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id=ci.id AND d.tipo='factura' AND d.estado<>'anulada' AND d.deleted_at IS NULL);
\echo C62 ag-4 venta del POS con estudio sin cita (cobro fallido o cita no registrada)
SELECT d.id, d.numero, d.estado FROM ventas.documentos d WHERE d.origen='pos' AND d.tipo='factura' AND d.cita_id IS NULL AND d.estado NOT IN ('borrador','anulada') AND d.deleted_at IS NULL AND EXISTS (SELECT 1 FROM ventas.lineas l LEFT JOIN finanzas.items i ON i.id=l.item_id WHERE l.documento_id=d.id AND coalesce(i.requiere_cita,false)) AND NOT EXISTS (SELECT 1 FROM ventas.documentos n WHERE n.documento_origen_id=d.id AND n.tipo='nota_credito' AND n.cita_id IS NOT NULL);
\echo C63 una factura con mas de una cita (citas_venta_uq lo impide)
SELECT venta_id, count(*) FROM agenda.citas WHERE venta_id IS NOT NULL AND deleted_at IS NULL GROUP BY 1 HAVING count(*)>1;
-- ag-2 (cierre de caja, docs/auditoria/agenda-2-cierre.md)
\echo C64 (informativa) total del dia con una sola fuente: Ventas por turnos + Agenda sin factura (fuera_de_turno debe ir a 0 con la caja obligatoria)
WITH mov AS (
  SELECT (c.fecha AT TIME ZONE 'America/Santo_Domingo')::date d, c.monto, c.caja_sesion_id s FROM ventas.cobros c
   WHERE c.anulado_en IS NULL OR (c.anulado_caja_sesion_id IS NOT NULL AND c.anulado_caja_sesion_id IS DISTINCT FROM c.caja_sesion_id)
  UNION ALL SELECT (c.anulado_en AT TIME ZONE 'America/Santo_Domingo')::date, -c.monto, c.anulado_caja_sesion_id FROM ventas.cobros c
   WHERE c.anulado_caja_sesion_id IS NOT NULL AND c.anulado_caja_sesion_id IS DISTINCT FROM c.caja_sesion_id
  UNION ALL SELECT (ci.pagado_at AT TIME ZONE 'America/Santo_Domingo')::date, coalesce(ci.monto_pagado, ci.costo_final, 0), NULL FROM agenda.citas ci
   WHERE ci.deleted_at IS NULL AND ci.estado <> 'cancelada' AND ci.pagado_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ventas.documentos vd
     JOIN ventas.cobros vc ON vc.documento_id = vd.id AND vc.anulado_en IS NULL WHERE vd.cita_id = ci.id AND vd.tipo = 'factura' AND vd.estado <> 'anulada' AND vd.deleted_at IS NULL))
SELECT d, sum(monto) total, coalesce(sum(monto) FILTER (WHERE s IS NOT NULL), 0) en_turnos, coalesce(sum(monto) FILTER (WHERE s IS NULL), 0) fuera_de_turno FROM mov GROUP BY d ORDER BY d DESC LIMIT 7;
\echo C65 turno abierto desde un dia anterior (H6: un supervisor lo cierra)
SELECT id, numero, usuario_id, abierta_en FROM ventas.caja_sesiones WHERE estado = 'abierta' AND (abierta_en AT TIME ZONE 'America/Santo_Domingo')::date < (now() AT TIME ZONE 'America/Santo_Domingo')::date;
\echo C66 turno en revision o reabierto que recibio cobros despues de reabrirse (H5: en revision no se cobra)
SELECT s.numero, s.estado, c.numero, c.fecha, s.reabierta_en FROM ventas.caja_sesiones s JOIN ventas.cobros c ON c.caja_sesion_id = s.id WHERE s.reabierta_en IS NOT NULL AND c.fecha > s.reabierta_en AND s.estado <> 'abierta';
\echo C67 (informativa desde ag-2e) cobro en moneda extranjera dentro de un turno: cuenta en pesos con su tasa y el efectivo va aparte
SELECT c.numero, d.moneda, c.monto, s.numero FROM ventas.cobros c JOIN ventas.documentos d ON d.id = c.documento_id JOIN ventas.caja_sesiones s ON s.id = c.caja_sesion_id WHERE d.moneda <> 'DOP';
\echo C68 turno cerrado fuera de lo tolerado sin aprobacion de un supervisor (§4.8)
SELECT numero, diferencia, notas_cierre FROM ventas.caja_sesiones WHERE estado = 'cerrada' AND aprobada_por IS NULL AND cerrada_en > '2026-11-27' AND abs(diferencia) > coalesce((SELECT valor::numeric FROM sistema.configuracion WHERE clave = 'caja_diferencia_tolerada'), 100);
\echo C69 turno aprobado por su propio cajero (salvo superadmin)
SELECT s.numero, u.usuario FROM ventas.caja_sesiones s JOIN seguridad.usuarios u ON u.id = s.aprobada_por WHERE s.aprobada_por = s.usuario_id AND u.rol <> 'superadmin';
\echo C70 ag-2c cobro en efectivo de un turno con caja fisica cuyo dinero no entro a la caja (solo turnos ya con el registro de ag-2c)
SELECT c.numero, s.numero turno FROM ventas.cobros c JOIN ventas.caja_sesiones s ON s.id=c.caja_sesion_id AND s.caja_chica_id IS NOT NULL WHERE c.metodo='efectivo' AND c.monto<>0 AND EXISTS (SELECT 1 FROM contabilidad.caja_chica_movimientos m0 WHERE m0.caja_sesion_id=s.id AND m0.origen='cobro') AND NOT EXISTS (SELECT 1 FROM contabilidad.caja_chica_movimientos m WHERE m.origen='cobro' AND m.descripcion LIKE '%' || c.numero || ' %');
\echo C71 ag-2c turno cerrado cuyo esperado guardado no es fondo + efectivo + entradas - salidas de la caja
SELECT s.numero, s.esperado_efectivo, s.fondo + coalesce((s.totales->>'efectivo')::numeric,0) + coalesce((s.totales->>'entradas')::numeric,0) - coalesce((s.totales->>'salidas')::numeric,0) calculado FROM ventas.caja_sesiones s WHERE s.estado IN ('cerrada','por_aprobar') AND s.totales IS NOT NULL AND s.esperado_efectivo <> s.fondo + coalesce((s.totales->>'efectivo')::numeric,0) + coalesce((s.totales->>'entradas')::numeric,0) - coalesce((s.totales->>'salidas')::numeric,0);
-- ag-1a (docs/auditoria/agenda-1-nueva-cita.md)
\echo C72 informativa: citas vivas que comparten medico (de la cita o de un estudio) y se pisan en el tiempo (sobrecupos o choques; con ag-1a solo entran con el permiso «Agendar sobrecupo»)
SELECT a.id, b.id, a.fecha FROM agenda.citas a JOIN agenda.citas b ON b.id > a.id AND b.fecha::date = a.fecha::date AND b.deleted_at IS NULL AND b.estado NOT IN ('cancelada','no_show')
  AND array_remove(ARRAY[a.medico_id] || ARRAY(SELECT e.medico_id FROM agenda.cita_estudios e WHERE e.cita_id=a.id AND e.deleted_at IS NULL), NULL) && array_remove(ARRAY[b.medico_id] || ARRAY(SELECT e.medico_id FROM agenda.cita_estudios e WHERE e.cita_id=b.id AND e.deleted_at IS NULL), NULL)
  AND b.fecha < a.fecha + interval '1 minute' * coalesce(nullif(a.duracion_manual,0),30) AND a.fecha < b.fecha + interval '1 minute' * coalesce(nullif(b.duracion_manual,0),30)
WHERE a.deleted_at IS NULL AND a.estado NOT IN ('cancelada','no_show');
\echo C73 dos citas creadas con la misma clave del modal (doble envio): debe dar 0 por el indice unico
SELECT uuid_cliente, count(*) FROM agenda.citas WHERE uuid_cliente IS NOT NULL GROUP BY 1 HAVING count(*) > 1;
-- fin-9a (docs/plan-seguros-ars.md)
\echo C74 cita completada con ARS y cobertura sin su reclamo vigente, o reclamo vigente de una cita que ya no esta completada
SELECT ci.id, ci.estado, ci.cobertura, r.id reclamo FROM agenda.citas ci LEFT JOIN finanzas.ars_reclamos r ON r.cita_id = ci.id AND r.estado <> 'anulado'
WHERE (ci.deleted_at IS NULL AND ci.estado = 'completada' AND ci.ars_id IS NOT NULL AND ci.cobertura > 0 AND r.id IS NULL)
   OR (r.estado = 'por_reclamar' AND (ci.deleted_at IS NOT NULL OR ci.estado <> 'completada'));
\echo C75 reclamo vigente cuyo monto no es la cobertura de su cita, o cobertura de la cita distinta a la suma de sus estudios
SELECT ci.id, ci.cobertura, r.monto, (SELECT sum(e.cobertura) FROM agenda.cita_estudios e WHERE e.cita_id = ci.id AND e.deleted_at IS NULL) estudios FROM agenda.citas ci
LEFT JOIN finanzas.ars_reclamos r ON r.cita_id = ci.id AND r.estado = 'por_reclamar'
WHERE ci.cobertura > 0 AND ((r.id IS NOT NULL AND r.monto <> ci.cobertura) OR ci.cobertura <> (SELECT coalesce(sum(e.cobertura), 0) FROM agenda.cita_estudios e WHERE e.cita_id = ci.id AND e.deleted_at IS NULL));
\echo C76 cobro de caja con el metodo seguro despues de fin-9a (lo de la ARS no entra en caja): debe dar 0 en lo nuevo
SELECT c.numero, c.monto, c.fecha FROM ventas.cobros c WHERE c.metodo = 'seguro' AND c.monto > 0 AND c.anulado_en IS NULL AND c.fecha > '2026-11-27';
\echo C77 reclamo por reclamar sin asiento (falta la cuenta «ARS por cobrar» o el periodo estaba cerrado)
SELECT r.id, r.cita_id, r.monto FROM finanzas.ars_reclamos r WHERE r.estado = 'por_reclamar' AND r.asiento_id IS NULL;
-- fin-9c (lotes a la ARS)
\echo C78 lote vigente cuyo monto no es la suma de sus reclamos, o reclamo «reclamado» sin lote vigente: debe dar 0
SELECT l.numero, l.monto, (SELECT coalesce(sum(r.monto), 0) FROM finanzas.ars_reclamos r WHERE r.lote_id = l.id) reclamos FROM finanzas.ars_lotes l
WHERE l.estado <> 'anulado' AND l.monto <> (SELECT coalesce(sum(r.monto), 0) FROM finanzas.ars_reclamos r WHERE r.lote_id = l.id)
UNION ALL SELECT 'reclamo ' || r.id, r.monto, NULL FROM finanzas.ars_reclamos r LEFT JOIN finanzas.ars_lotes l ON l.id = r.lote_id
WHERE r.estado = 'reclamado' AND (l.id IS NULL OR l.estado = 'anulado');
\echo C79 lote pagado donde lo cobrado más lo glosado no es el monto del lote, o glosa mayor que su reclamo: debe dar 0
SELECT l.numero, l.monto, l.pagado, l.glosado FROM finanzas.ars_lotes l WHERE l.estado = 'pagado' AND abs(l.pagado + l.glosado - l.monto) > 0.009
UNION ALL SELECT 'reclamo ' || r.id, r.monto, NULL, r.glosa FROM finanzas.ars_reclamos r WHERE r.glosa > r.monto;

-- flu-6 / fin-13 (docs/auditoria/flujo-6-clinico.md §8). C80–C87: el esquema de hoy; C88–C93: desde la 081.
\echo C80 flu-6 PACS o evaluacion vivos de una cita sin factura vigente (lo que fin-13 elimina; informativa hasta la fecha de corte)
SELECT 'pacs' t, e.numero_estudio ref, e.cita_id FROM pacs.estudios e WHERE e.deleted_at IS NULL AND e.estado <> 'cancelado' AND e.cita_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id = e.cita_id AND d.tipo = 'factura' AND d.estado <> 'anulada' AND d.deleted_at IS NULL)
UNION ALL SELECT 'evaluacion', ev.codigo, ev.cita_id FROM clinico.evaluaciones ev WHERE ev.deleted_at IS NULL AND ev.estado <> 'anulado' AND ev.cita_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id = ev.cita_id AND d.tipo = 'factura' AND d.estado <> 'anulada' AND d.deleted_at IS NULL);
\echo C81 flu-6 H4 factura de la Agenda anulada (sin otra vigente) con PACS o evaluacion de su cita todavia por hacer
SELECT d.numero, d.cita_id, e.numero_estudio, e.estado FROM ventas.documentos d JOIN pacs.estudios e ON e.cita_id = d.cita_id AND e.deleted_at IS NULL AND e.estado IN ('solicitado','en_proceso')
 WHERE d.tipo = 'factura' AND d.origen = 'cita' AND d.estado = 'anulada' AND NOT EXISTS (SELECT 1 FROM ventas.documentos v WHERE v.cita_id = d.cita_id AND v.tipo = 'factura' AND v.estado <> 'anulada' AND v.deleted_at IS NULL)
UNION ALL SELECT d.numero, d.cita_id, ev.codigo, ev.estado FROM ventas.documentos d JOIN clinico.evaluaciones ev ON ev.cita_id = d.cita_id AND ev.deleted_at IS NULL AND ev.estado IN ('solicitada','borrador')
 WHERE d.tipo = 'factura' AND d.origen = 'cita' AND d.estado = 'anulada' AND NOT EXISTS (SELECT 1 FROM ventas.documentos v WHERE v.cita_id = d.cita_id AND v.tipo = 'factura' AND v.estado <> 'anulada' AND v.deleted_at IS NULL);
\echo C82 flu-6 H5 informe PACS firmado o estudio entregado cuya cita solo tiene facturas anuladas
SELECT e.numero_estudio, e.estado, e.cita_id FROM pacs.estudios e WHERE e.deleted_at IS NULL AND e.estado IN ('informado','entregado') AND e.cita_id IS NOT NULL
  AND EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id = e.cita_id AND d.tipo = 'factura' AND d.estado = 'anulada')
  AND NOT EXISTS (SELECT 1 FROM ventas.documentos d WHERE d.cita_id = e.cita_id AND d.tipo = 'factura' AND d.estado <> 'anulada' AND d.deleted_at IS NULL);
\echo C83 flu-6 H3 lineas de estudio PACS de una factura vigente que superan los estudios vivos de su cita (mismo item)
SELECT d.numero, l.item_id, count(*) lineas, (SELECT count(*) FROM pacs.estudios e WHERE e.cita_id = d.cita_id AND e.item_id = l.item_id AND e.deleted_at IS NULL AND e.estado <> 'cancelado') estudios
  FROM ventas.documentos d JOIN ventas.lineas l ON l.documento_id = d.id JOIN finanzas.items i ON i.id = l.item_id JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id
 WHERE d.tipo = 'factura' AND d.estado <> 'anulada' AND d.deleted_at IS NULL AND d.cita_id IS NOT NULL AND upper(trim(sc.pacs_modalidad)) IN ('ECO','RX','TAC','RMN','OTR')
 GROUP BY d.id, d.numero, d.cita_id, l.item_id HAVING sum(l.cantidad) > (SELECT count(*) FROM pacs.estudios e WHERE e.cita_id = d.cita_id AND e.item_id = l.item_id AND e.deleted_at IS NULL AND e.estado <> 'cancelado');
\echo C84 flu-6 H6 cita completada con factura vigente cuyo estudio PACS solo existe cancelado (re-facturada despues de un reverso)
SELECT ci.id, ce.item_id FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id = ci.id AND d.tipo = 'factura' AND d.estado <> 'anulada' AND d.deleted_at IS NULL
  JOIN agenda.cita_estudios ce ON ce.cita_id = ci.id AND ce.deleted_at IS NULL
 WHERE ci.estado = 'completada' AND ci.deleted_at IS NULL AND EXISTS (SELECT 1 FROM pacs.estudios e WHERE e.cita_id = ci.id AND e.item_id = ce.item_id AND e.deleted_at IS NULL AND e.estado = 'cancelado')
   AND NOT EXISTS (SELECT 1 FROM pacs.estudios e WHERE e.cita_id = ci.id AND e.item_id = ce.item_id AND e.deleted_at IS NULL AND e.estado <> 'cancelado');
\echo C85 flu-6 H3 estudios PACS vivos duplicados por (cita, item) (no hay indice unico)
SELECT cita_id, item_id, count(*) FROM pacs.estudios WHERE deleted_at IS NULL AND cita_id IS NOT NULL AND estado <> 'cancelado' GROUP BY 1, 2 HAVING count(*) > 1;
\echo C86 flu-6 H10 estudio PACS entregado sin fila en pacs.entregas
SELECT e.numero_estudio FROM pacs.estudios e WHERE e.deleted_at IS NULL AND e.estado = 'entregado' AND e.legacy_id IS NULL
  AND NOT EXISTS (SELECT 1 FROM pacs.entregas x WHERE x.estudio_id = e.id AND x.deleted_at IS NULL);
\echo C87 flu-6 H8 (informativa) cliente con credito aprobado cuya deuda viva (en pesos) pasa su limite
SELECT k.id, k.nombre, k.limite_credito, sum((d.total - d.pagado - d.acreditado) * coalesce(nullif(d.tasa_cambio, 0), 1)) saldo FROM finanzas.contactos k JOIN ventas.documentos d ON d.contacto_id = k.id
 WHERE d.tipo = 'factura' AND d.estado IN ('emitida','parcial','vencida') AND d.deleted_at IS NULL AND k.credito_aprobado AND k.limite_credito > 0
 GROUP BY k.id HAVING sum((d.total - d.pagado - d.acreditado) * coalesce(nullif(d.tasa_cambio, 0), 1)) > k.limite_credito + 0.005;
-- fin-13 (migración 081): con fin13_desde vacío, C88 no revisa nada.
\echo C88 fin-13 linea de factura vigente (con paciente) con servicio clinico y menos ordenes vigentes que unidades (I1/I9, D5)
SELECT d.numero, l.id linea FROM ventas.documentos d JOIN ventas.lineas l ON l.documento_id = d.id JOIN finanzas.items i ON i.id = l.item_id
  LEFT JOIN finanzas.contactos k0 ON k0.id = d.contacto_id LEFT JOIN agenda.citas ci0 ON ci0.id = d.cita_id
  LEFT JOIN finanzas.item_subcategorias sc ON sc.id = i.subcategoria_id
 WHERE d.tipo = 'factura' AND d.estado NOT IN ('borrador','anulada') AND d.deleted_at IS NULL AND coalesce(i.servicio_clinico, sc.servicio_clinico, 'ninguno') <> 'ninguno'
   AND d.emitida_en >= coalesce((SELECT nullif(btrim(valor), '')::timestamptz FROM sistema.configuracion WHERE clave = 'fin13_desde'), 'infinity')
   AND coalesce(d.paciente_atendido_id, d.paciente_id, k0.paciente_id, ci0.paciente_id) IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM clinico.ordenes o WHERE o.cita_estudio_id = l.cita_estudio_id AND o.origen = 'ars' AND o.estado <> 'anulada')
   AND (SELECT count(*) FROM clinico.ordenes o WHERE o.factura_linea_id = l.id AND o.estado <> 'anulada') < least(greatest(1, ceil(l.cantidad)), 50);
\echo C89 fin-13 mas de una orden vigente por linea y unidad (el indice ordenes_linea_uq lo impide)
SELECT factura_linea_id, unidad, count(*) FROM clinico.ordenes WHERE factura_linea_id IS NOT NULL AND estado <> 'anulada' GROUP BY 1, 2 HAVING count(*) > 1;
\echo C90 fin-13 orden sin informe firmado, vigente, cuya factura esta anulada o cuya linea esta acreditada completa (I5)
SELECT o.id, d.numero FROM clinico.ordenes o JOIN ventas.documentos d ON d.id = o.factura_id JOIN ventas.lineas l ON l.id = o.factura_linea_id
 WHERE o.estado IN ('solicitado','en_proceso') AND (d.estado = 'anulada'
   OR (SELECT coalesce(sum(n.total), 0) FROM ventas.lineas n JOIN ventas.documentos nc ON nc.id = n.documento_id AND nc.tipo = 'nota_credito' AND nc.estado <> 'anulada' AND nc.deleted_at IS NULL WHERE n.linea_origen_id = l.id) >= l.total - 0.005 AND l.total > 0);
\echo C91 fin-13 orden sin factura sin motivo, sin autorizado o sin su registro en la bitacora (I8)
SELECT o.id FROM clinico.ordenes o WHERE o.origen = 'sin_factura' AND (length(btrim(coalesce(o.motivo_sin_factura, ''))) < 10 OR o.autorizado_por IS NULL
  OR NOT EXISTS (SELECT 1 FROM sistema.auditoria a WHERE a.accion = 'orden_sin_factura' AND a.referencia_id = o.id));
\echo C92 fin-13 registro clinico con orden_id de otra orden ya usada (una orden = un registro)
SELECT orden_id, count(*) FROM (SELECT orden_id FROM pacs.estudios WHERE orden_id IS NOT NULL AND deleted_at IS NULL UNION ALL SELECT orden_id FROM clinico.evaluaciones WHERE orden_id IS NOT NULL AND deleted_at IS NULL
  UNION ALL SELECT orden_id FROM documentos.certificados WHERE orden_id IS NOT NULL AND deleted_at IS NULL UNION ALL SELECT orden_id FROM clinico.hc_consultas WHERE orden_id IS NOT NULL AND deleted_at IS NULL) x GROUP BY 1 HAVING count(*) > 1;
\echo C93 fin-13 estudio entregado con saldo pendiente sin urgencia, cortesia, ARS ni credito aprobado dentro del limite (la barrera fallo)
SELECT e.numero_estudio, d.numero FROM pacs.estudios e JOIN clinico.ordenes o ON o.id = e.orden_id JOIN ventas.documentos d ON d.id = o.factura_id LEFT JOIN finanzas.contactos k ON k.id = d.contacto_id
 WHERE e.estado = 'entregado' AND NOT (o.urgente OR coalesce(e.urgente, false) OR lower(coalesce(e.prioridad, '')) IN ('urgente', 'critica', 'crítica'))
   AND (d.total - d.pagado - d.acreditado) > 0.005 AND length(btrim(coalesce(d.cortesia_motivo, ''))) = 0 AND o.origen <> 'ars'
   AND NOT (coalesce(k.credito_aprobado, false) AND (coalesce(k.limite_credito, 0) = 0 OR (SELECT coalesce(sum((v.total - v.pagado - v.acreditado) * coalesce(nullif(v.tasa_cambio, 0), 1)), 0)
     FROM ventas.documentos v WHERE v.contacto_id = k.id AND v.tipo = 'factura' AND v.estado IN ('emitida', 'parcial', 'vencida') AND v.deleted_at IS NULL) <= k.limite_credito))
   AND EXISTS (SELECT 1 FROM pacs.entregas x WHERE x.estudio_id = e.id AND x.creado_en > o.creado_en);
-- Cierre de fin-13 (auditor-flujos, 8-dic-2026; migración 086)
\echo C94 fin-13 mas de una orden vigente (fuera de la ARS) por estudio de la cita (el indice ordenes_ce_uq lo impide)
SELECT cita_estudio_id, count(*) FROM clinico.ordenes WHERE cita_estudio_id IS NOT NULL AND estado <> 'anulada' AND origen <> 'ars' GROUP BY 1 HAVING count(*) > 1;
\echo C95 fin-13 orden «Por facturar» de una cita que ya no esta completada
SELECT o.id FROM clinico.ordenes o JOIN agenda.citas c ON c.id = o.cita_id WHERE o.por_facturar AND o.estado <> 'anulada' AND c.estado <> 'completada';
\echo C96 fin-13 estudio, evaluacion o certificado creado sin orden despues de la fecha de corte (puerta manual abierta, H2)
SELECT x.t, x.id FROM (SELECT 'pacs' t, id, creado_en, orden_id, deleted_at FROM pacs.estudios UNION ALL SELECT 'evaluacion', id, creado_en, orden_id, deleted_at FROM clinico.evaluaciones
  UNION ALL SELECT 'certificado', id, creado_en, orden_id, deleted_at FROM documentos.certificados) x
 WHERE x.orden_id IS NULL AND x.deleted_at IS NULL AND x.creado_en >= coalesce((SELECT nullif(btrim(valor), '')::timestamptz FROM sistema.configuracion WHERE clave = 'fin13_desde'), 'infinity');
-- fin-14a (migración 087): con los triggers de la base debe dar siempre 0 (lo del CRM viejo, legacy_id, queda fuera)
\echo C97 fin-14 asiento confirmado (no copiado del CRM viejo) que no cuadra: debe <> haber o <> total
SELECT a.numero, a.total_debe, sum(d.debe) debe, sum(d.haber) haber FROM contabilidad.asientos a JOIN contabilidad.asientos_detalle d ON d.asiento_id = a.id AND d.deleted_at IS NULL
 WHERE a.estado = 'confirmado' AND a.deleted_at IS NULL AND a.legacy_id IS NULL GROUP BY a.id
HAVING abs(sum(d.debe) - sum(d.haber)) > 0.005 OR abs(sum(d.debe) - coalesce(a.total_debe, 0)) > 0.005;
-- N · Nómina (nom-9, docs/propuesta-nom-reportes.md §4): cada consulta debe dar 0 filas
\echo C98 nom recibo cuyas lineas no suman el bruto, los descuentos o el neto
SELECT r.id, r.bruto, r.descuentos, r.neto FROM nomina.recibos r LEFT JOIN nomina.recibo_lineas l ON l.recibo_id = r.id GROUP BY r.id
HAVING abs(coalesce(sum(l.monto) FILTER (WHERE l.tipo = 'ingreso'), 0) - r.bruto) > 0.005
    OR abs(coalesce(sum(l.monto) FILTER (WHERE l.tipo = 'descuento'), 0) - r.descuentos) > 0.005 OR abs(r.bruto - r.descuentos - r.neto) > 0.005;
\echo C99 nom corrida aprobada o pagada sin su asiento confirmado (las de bruto 0 no llevan asiento)
SELECT p.id, p.tipo, p.quincena, p.estado, a.estado asiento FROM nomina.periodos p LEFT JOIN contabilidad.asientos a ON a.id = p.asiento_id
 WHERE p.estado <> 'calculada' AND p.bruto > 0 AND (a.id IS NULL OR a.estado <> 'confirmado' OR a.deleted_at IS NOT NULL);
\echo C100 nom recibo marcado pagado sin el asiento de su pago, o pagado de una corrida sin aprobar
SELECT r.id, r.periodo_id, p.estado, r.pagado_en FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id
 LEFT JOIN contabilidad.asientos a ON a.id = r.pago_asiento_id
 WHERE r.pagado_en IS NOT NULL AND r.neto > 0 AND (p.estado = 'calculada' OR a.id IS NULL OR a.estado <> 'confirmado');
\echo C101 nom totales de la corrida distintos de la suma de sus recibos
SELECT p.id, p.bruto, p.neto, sum(r.bruto) bruto_r, sum(r.neto) neto_r FROM nomina.periodos p JOIN nomina.recibos r ON r.periodo_id = p.id GROUP BY p.id
HAVING abs(p.bruto - sum(r.bruto)) > 0.005 OR abs(p.neto - sum(r.neto)) > 0.005 OR abs(p.descuentos - sum(r.descuentos)) > 0.005;
\echo C102 nom liquidacion aprobada con el empleado activo, o empleado de baja con su liquidacion anulada y sin otra
SELECT l.id, l.empleado_id, p.estado, e.estado FROM nomina.liquidaciones l JOIN nomina.periodos p ON p.id = l.periodo_id JOIN nomina.empleados e ON e.id = l.empleado_id
 WHERE l.deleted_at IS NULL AND p.estado <> 'calculada' AND e.estado = 'activo'
UNION ALL
SELECT l.id, l.empleado_id, 'anulada', e.estado FROM nomina.liquidaciones l JOIN nomina.empleados e ON e.id = l.empleado_id
 WHERE l.deleted_at IS NOT NULL AND e.estado <> 'activo' AND NOT EXISTS (SELECT 1 FROM nomina.liquidaciones x WHERE x.empleado_id = l.empleado_id AND x.deleted_at IS NULL);
\echo C103 nom IR-3 o TSS presentado (TSS + INFOTEP) que ya no coincide con lo retenido en el mes
SELECT d.tipo, d.periodo, d.monto, x.monto hoy FROM nomina.declaraciones d, LATERAL (SELECT coalesce(sum(CASE WHEN d.tipo = 'ir3' THEN r.isr
    ELSE r.afp + r.sfs + r.dependientes + r.afp_empleador + r.sfs_empleador + r.srl + r.infotep
      + coalesce((SELECT sum(l.monto) FROM nomina.recibo_lineas l WHERE l.recibo_id = r.id AND l.clave = 'infotep_bonificacion'), 0) END), 0) monto
  FROM nomina.recibos r JOIN nomina.periodos p ON p.id = r.periodo_id
  WHERE p.estado IN ('aprobada', 'pagada') AND p.quincena BETWEEN d.periodo AND (d.periodo + interval '1 month - 1 day')::date) x
 WHERE d.tipo IN ('ir3', 'tss_am') AND d.estado <> 'exportada' AND abs(d.monto - x.monto) > 0.005;
\echo C104 nom quincena aprobada con un salario bajo el minimo sin nota que lo justifique
SELECT p.id, p.quincena, r.empleado_id FROM nomina.periodos p JOIN nomina.recibos r ON r.periodo_id = p.id
 WHERE p.estado <> 'calculada' AND r.avisos @> '[{"clave": "minimo"}]'::jsonb AND coalesce(btrim(p.nota), '') = '';
