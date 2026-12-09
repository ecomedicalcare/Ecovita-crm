-- 093 · Empresas (empresas-6, plan-empresas §7): factura consolidada, cobro y estado de cuenta.
-- La factura de una empresa es un documento de Ventas (borrador → emitir con su NCF o e-CF de crédito fiscal) que junta a
-- los empleados atendidos en sus jornadas: cada fila de ocupacional.jornada_empleados guarda la factura que la cobró, para
-- no facturarla dos veces y para el anexo por empleado. Si esa factura se borra o se anula, la fila vuelve a quedar por
-- facturar (la consulta lo revisa; no hace falta limpiar nada). En la empresa queda la fecha del último recordatorio de
-- cobro enviado. Idempotente.

ALTER TABLE ocupacional.jornada_empleados ADD COLUMN IF NOT EXISTS factura_id bigint REFERENCES ventas.documentos(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS jornada_empleados_factura_idx ON ocupacional.jornada_empleados (factura_id) WHERE factura_id IS NOT NULL;

ALTER TABLE ocupacional.empresas ADD COLUMN IF NOT EXISTS cobro_recordado_en timestamptz;
