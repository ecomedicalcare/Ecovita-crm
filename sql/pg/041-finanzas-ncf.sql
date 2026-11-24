-- 041 · Finanzas, ronda fin-2 (docs/plan-finanzas.md): comprobantes fiscales NCF (papel, serie B) y e-NCF (serie E).
-- · ncf_tipos: se completa el catálogo oficial de la DGII (los del CRM se conservan) con si es electrónico, para qué se
--   usa (ventas, compras o notas), si lleva ITBIS y su orden.
-- · ncf_secuencias: número de autorización de la DGII y nota.
-- · ncf_anulados: comprobantes anulados (uno o un rango) con el motivo del formato 608. Idempotente.
ALTER TABLE finanzas.ncf_tipos ADD COLUMN IF NOT EXISTS electronico boolean NOT NULL DEFAULT false;
ALTER TABLE finanzas.ncf_tipos ADD COLUMN IF NOT EXISTS uso text NOT NULL DEFAULT 'ventas';
ALTER TABLE finanzas.ncf_tipos ADD COLUMN IF NOT EXISTS orden integer NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS ncf_tipos_codigo_uq ON finanzas.ncf_tipos (upper(codigo)) WHERE deleted_at IS NULL;

INSERT INTO finanzas.ncf_tipos (codigo, nombre, descripcion, aplica_itbis, activo, electronico, uso, orden)
SELECT v.codigo, v.nombre, v.descripcion, v.itbis, v.activo, v.electronico, v.uso, v.orden FROM (VALUES
  ('B01', 'Crédito fiscal', 'Para empresas y contribuyentes que deducen el gasto', true, true, false, 'ventas', 1),
  ('B02', 'Consumo', 'Para el consumidor final (pacientes)', true, true, false, 'ventas', 2),
  ('B03', 'Nota de débito', 'Aumenta el monto de una factura ya emitida', true, true, false, 'notas', 3),
  ('B04', 'Nota de crédito', 'Disminuye o anula el monto de una factura ya emitida', true, true, false, 'notas', 4),
  ('B11', 'Proveedores informales', 'Compras a personas sin RNC', true, false, false, 'compras', 5),
  ('B12', 'Registro único de ingresos', 'Resumen de ventas a consumidor final del día', true, false, false, 'ventas', 6),
  ('B13', 'Gastos menores', 'Gastos menores del personal', true, false, false, 'compras', 7),
  ('B14', 'Regímenes especiales', 'Ventas a zonas francas y regímenes exentos', false, false, false, 'ventas', 8),
  ('B15', 'Gubernamental', 'Ventas al Estado', true, false, false, 'ventas', 9),
  ('B16', 'Exportaciones', 'Ventas al exterior', false, false, false, 'ventas', 10),
  ('B17', 'Pagos al exterior', 'Pagos a proveedores del exterior', false, false, false, 'compras', 11),
  ('E31', 'Crédito fiscal electrónico', 'e-CF para empresas y contribuyentes', true, false, true, 'ventas', 21),
  ('E32', 'Consumo electrónico', 'e-CF para el consumidor final', true, false, true, 'ventas', 22),
  ('E33', 'Nota de débito electrónica', 'Aumenta el monto de un e-CF', true, false, true, 'notas', 23),
  ('E34', 'Nota de crédito electrónica', 'Disminuye o anula el monto de un e-CF', true, false, true, 'notas', 24),
  ('E41', 'Compras electrónico', 'Compras a proveedores informales', true, false, true, 'compras', 25),
  ('E43', 'Gastos menores electrónico', 'Gastos menores del personal', true, false, true, 'compras', 26),
  ('E44', 'Regímenes especiales electrónico', 'Ventas a regímenes exentos', false, false, true, 'ventas', 27),
  ('E45', 'Gubernamental electrónico', 'Ventas al Estado', true, false, true, 'ventas', 28),
  ('E46', 'Exportaciones electrónico', 'Ventas al exterior', false, false, true, 'ventas', 29),
  ('E47', 'Pagos al exterior electrónico', 'Pagos a proveedores del exterior', false, false, true, 'compras', 30)
) AS v(codigo, nombre, descripcion, itbis, activo, electronico, uso, orden)
WHERE NOT EXISTS (SELECT 1 FROM finanzas.ncf_tipos t WHERE upper(t.codigo) = v.codigo AND t.deleted_at IS NULL);
-- Los que vinieron del CRM: se marcan con sus datos oficiales sin tocar nombre ni estado
UPDATE finanzas.ncf_tipos SET electronico = upper(codigo) LIKE 'E%',
  uso = CASE WHEN substr(upper(codigo), 2) IN ('03', '04', '33', '34') THEN 'notas' WHEN substr(upper(codigo), 2) IN ('11', '13', '17', '41', '43', '47') THEN 'compras' ELSE 'ventas' END
  WHERE orden = 0;

ALTER TABLE finanzas.ncf_secuencias ADD COLUMN IF NOT EXISTS autorizacion text;
ALTER TABLE finanzas.ncf_secuencias ADD COLUMN IF NOT EXISTS nota text;

CREATE TABLE IF NOT EXISTS finanzas.ncf_anulados (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ncf_tipo_id   bigint      NOT NULL,
  secuencia_id  bigint,
  desde_ncf     text        NOT NULL,
  hasta_ncf     text        NOT NULL,
  cantidad      integer     NOT NULL CHECK (cantidad > 0),
  motivo        text        NOT NULL,
  fecha         date        NOT NULL,
  factura_id    bigint,
  nota          text,
  creado_por    bigint,
  creado_en     timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,
  deleted_by    bigint
);
CREATE INDEX IF NOT EXISTS ncf_anulados_fecha_idx ON finanzas.ncf_anulados (fecha) WHERE deleted_at IS NULL;
