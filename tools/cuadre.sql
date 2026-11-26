\pset footer off
\echo C01 cita con mas de una factura vigente
SELECT cita_id, count(*) n, string_agg(coalesce(numero,'borrador'), ', ') FROM ventas.documentos WHERE cita_id IS NOT NULL AND tipo='factura' AND estado<>'anulada' AND deleted_at IS NULL GROUP BY cita_id HAVING count(*)>1;
\echo C02 pagado distinto de la suma de cobros vigentes
SELECT d.id, d.numero, d.pagado, coalesce(sum(c.monto) FILTER (WHERE c.anulado_en IS NULL),0) cobros FROM ventas.documentos d LEFT JOIN ventas.cobros c ON c.documento_id=d.id WHERE d.deleted_at IS NULL AND d.tipo='factura' GROUP BY d.id HAVING d.pagado <> coalesce(sum(c.monto) FILTER (WHERE c.anulado_en IS NULL),0);
\echo C03 estado incoherente con lo cobrado
SELECT id, numero, estado, total, pagado FROM ventas.documentos WHERE deleted_at IS NULL AND tipo='factura' AND estado NOT IN ('borrador','anulada') AND estado <> CASE WHEN pagado>=total THEN 'pagada' WHEN pagado>0 THEN 'parcial' ELSE 'emitida' END;
\echo C04 factura anulada o borrador con cobros vigentes
SELECT d.id, d.numero, d.estado, c.numero FROM ventas.documentos d JOIN ventas.cobros c ON c.documento_id=d.id AND c.anulado_en IS NULL WHERE d.estado IN ('anulada','borrador') OR d.deleted_at IS NOT NULL;
\echo C05 cita sin cobro (anulado en Agenda) con factura vigente cobrada
SELECT ci.id cita, d.numero, d.estado, d.pagado FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.estado<>'anulada' AND d.deleted_at IS NULL WHERE ci.pagado_at IS NULL AND d.pagado>0;
\echo C06 cita cobrada cuya factura vigente esta sin cobrar o a medias
SELECT ci.id cita, ci.monto_pagado, d.numero, d.estado, d.total, d.pagado FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.estado<>'anulada' AND d.deleted_at IS NULL WHERE ci.pagado_at IS NOT NULL AND d.estado IN ('borrador','emitida','parcial');
\echo C07 monto cobrado en la cita distinto del total de su factura (redondeo del descuento repartido)
SELECT ci.id cita, ci.monto_pagado, ci.costo_final, d.numero, d.total FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.estado<>'anulada' AND d.deleted_at IS NULL WHERE ci.pagado_at IS NOT NULL AND coalesce(ci.monto_pagado, ci.costo_final) <> d.total;
\echo C08 factura anulada pero la cita sigue cobrada (con asiento y dinero en la caja chica o banco)
SELECT ci.id cita, ci.asiento_id, d.numero FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.estado='anulada' WHERE ci.pagado_at IS NOT NULL AND NOT EXISTS (SELECT 1 FROM ventas.documentos d2 WHERE d2.cita_id=ci.id AND d2.tipo='factura' AND d2.estado<>'anulada' AND d2.deleted_at IS NULL);
\echo C09 D2 cobro de cita facturado contado en los DOS cierres (con el criterio vigente de la Agenda: debe dar 0)
SELECT ci.id cita, d.numero, c.numero recibo FROM agenda.citas ci JOIN ventas.documentos d ON d.cita_id=ci.id AND d.tipo='factura' AND d.estado<>'anulada' AND d.deleted_at IS NULL JOIN ventas.cobros c ON c.documento_id=d.id AND c.anulado_en IS NULL AND c.caja_sesion_id IS NOT NULL WHERE ci.deleted_at IS NULL AND ci.estado<>'cancelada' AND (ci.pagado_at IS NOT NULL OR ci.estado='completada') AND NOT EXISTS (SELECT 1 FROM ventas.documentos vd JOIN ventas.cobros vc ON vc.documento_id=vd.id AND vc.anulado_en IS NULL AND vc.caja_sesion_id IS NOT NULL WHERE vd.cita_id=ci.id AND vd.tipo='factura' AND vd.estado<>'anulada' AND vd.deleted_at IS NULL);
\echo C10 asiento duplicado por origen (referencia) confirmado
SELECT referencia, count(*), string_agg(numero, ', ') FROM contabilidad.asientos WHERE estado='confirmado' AND deleted_at IS NULL AND referencia ~ '^(cita|venta|cobro|reversa):' GROUP BY referencia HAVING count(*)>1;
\echo C11 asiento descuadrado (cabecera o detalle)
SELECT a.id, a.numero, a.total_debe, a.total_haber, sum(d.debe) debe, sum(d.haber) haber FROM contabilidad.asientos a JOIN contabilidad.asientos_detalle d ON d.asiento_id=a.id AND d.deleted_at IS NULL WHERE a.deleted_at IS NULL AND a.estado='confirmado' GROUP BY a.id HAVING sum(d.debe)<>sum(d.haber) OR sum(d.debe)<>a.total_debe OR a.total_debe<>a.total_haber;
\echo C12 doble asiento del mismo dinero de la cita (Agenda y Ventas)
SELECT d.id, d.numero, d.asiento_id doc_asiento, c.numero recibo, c.asiento_id cobro_asiento FROM ventas.documentos d LEFT JOIN ventas.cobros c ON c.documento_id=d.id AND c.anulado_en IS NULL WHERE d.origen='cita' AND (d.asiento_id IS NOT NULL OR c.asiento_id IS NOT NULL);
\echo C13 cita cobrada en la Agenda sin asiento confirmado (las del POS se asientan en Ventas: no cuentan)
SELECT ci.id, ci.pagado_at, ci.monto_pagado FROM agenda.citas ci WHERE ci.deleted_at IS NULL AND ci.pagado_at IS NOT NULL AND coalesce(ci.origen,'')<>'pos' AND NOT EXISTS (SELECT 1 FROM ventas.documentos dp WHERE dp.cita_id=ci.id AND dp.origen='pos' AND dp.estado<>'anulada') AND NOT EXISTS (SELECT 1 FROM contabilidad.asientos a WHERE a.id=ci.asiento_id AND a.estado='confirmado' AND a.deleted_at IS NULL);
\echo C14 cobro vigente sin asiento cuya factura si lo tiene (no aparece en Contabilizar pendientes)
SELECT c.id, c.numero, d.numero FROM ventas.cobros c JOIN ventas.documentos d ON d.id=c.documento_id WHERE c.anulado_en IS NULL AND c.asiento_id IS NULL AND d.asiento_id IS NOT NULL;
\echo C15 cobro anulado con asiento confirmado (no revertido)
SELECT c.id, c.numero, a.numero FROM ventas.cobros c JOIN contabilidad.asientos a ON a.id=c.asiento_id WHERE c.anulado_en IS NOT NULL AND a.estado='confirmado';
\echo C16 factura anulada con asiento confirmado sin reversa
SELECT d.id, d.numero, a.numero FROM ventas.documentos d JOIN contabilidad.asientos a ON a.id=d.asiento_id WHERE d.estado='anulada' AND a.estado='confirmado' AND NOT EXISTS (SELECT 1 FROM contabilidad.asientos r WHERE r.referencia='reversa:'||a.id AND r.estado='confirmado');
\echo C17 turno cerrado cuyos totales guardados ya no cuadran con sus cobros (H8: lo anulado despues con devolucion en otro turno sigue contando aqui)
SELECT s.id, s.numero, (s.totales->>'total')::numeric guardado, coalesce(sum(c.monto),0) hoy FROM ventas.caja_sesiones s LEFT JOIN ventas.cobros c ON c.caja_sesion_id=s.id AND (c.anulado_en IS NULL OR c.anulado_caja_sesion_id IS NOT NULL) WHERE s.estado='cerrada' GROUP BY s.id HAVING (s.totales->>'total')::numeric <> coalesce(sum(c.monto),0);
\echo C18 cobro fuera de todo turno (no sale en ningun cierre de Ventas)
SELECT c.id, c.numero, c.fecha, c.monto, c.metodo FROM ventas.cobros c WHERE c.anulado_en IS NULL AND c.caja_sesion_id IS NULL;
\echo C19 cobro cuya fecha cae fuera del rango de su turno
SELECT c.id, c.numero, c.fecha, s.numero, s.abierta_en, s.cerrada_en FROM ventas.cobros c JOIN ventas.caja_sesiones s ON s.id=c.caja_sesion_id WHERE c.fecha < s.abierta_en OR (s.cerrada_en IS NOT NULL AND s.reabierta_en IS NULL AND c.fecha > s.cerrada_en);
\echo C20 venta del POS sin conexion cuyo cobro entro a un turno abierto despues de la venta (hora real vs turno)
SELECT d.numero, d.emitida_en, s.numero turno, s.abierta_en FROM ventas.documentos d JOIN ventas.cobros c ON c.documento_id=d.id AND c.anulado_en IS NULL JOIN ventas.caja_sesiones s ON s.id=c.caja_sesion_id WHERE d.pos_equipo_id IS NOT NULL AND d.emitida_en < s.abierta_en;
\echo C21 uuid del POS atascado: borrador vivo con mas de 1 hora (los borrados ya no bloquean: H13 los libera al reintentar)
SELECT id, numero, estado, creado_en FROM ventas.documentos WHERE uuid_origen IS NOT NULL AND estado='borrador' AND deleted_at IS NULL AND creado_en < now()-interval '1 hour';
\echo C22 venta del POS de contado emitida y no cobrada del todo
SELECT d.id, d.numero, d.estado, d.total, d.pagado FROM ventas.documentos d WHERE d.uuid_origen IS NOT NULL AND d.tipo='factura' AND d.estado IN ('emitida','parcial') AND d.vence <= d.fecha;
\echo C23 caja chica o banco: saldo distinto de la suma de sus movimientos (solo informativo: depende del saldo inicial)
SELECT 'caja' t, k.id, k.saldo_actual, coalesce(sum(CASE WHEN m.tipo='ingreso' THEN m.monto ELSE -m.monto END),0) mov FROM contabilidad.caja_chica k LEFT JOIN contabilidad.caja_chica_movimientos m ON m.caja_chica_id=k.id AND m.deleted_at IS NULL WHERE k.deleted_at IS NULL GROUP BY k.id HAVING k.saldo_actual <> coalesce(sum(CASE WHEN m.tipo='ingreso' THEN m.monto ELSE -m.monto END),0);
\echo C24 cita cobrada en el cierre de Agenda sin haberse cobrado (completada sin pagado_at)
SELECT id, estado, costo_final FROM agenda.citas WHERE deleted_at IS NULL AND estado='completada' AND pagado_at IS NULL AND coalesce(costo_final,0)>0;
