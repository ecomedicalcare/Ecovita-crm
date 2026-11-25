-- 048 · Finanzas, ronda fin-7c1 (docs/plan-finanzas.md): Compras › facturas de proveedor y sus pagos.
-- compras.facturas guarda lo que pide el Formato 606 de la DGII (tipo de bienes, servicios/bienes, ITBIS y si va al costo,
-- retenciones de ITBIS e ISR, ISC, otros impuestos, propina) y el saldo por pagar; compras.pagos son los pagos parciales
-- desde caja o banco con su movimiento y asiento. contabilidad.gastos gana tipo_bienes para entrar en el 606.
-- Idempotente; no toca datos del CRM.
CREATE SCHEMA IF NOT EXISTS compras;

CREATE TABLE IF NOT EXISTS compras.facturas (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero           text NOT NULL UNIQUE,
  proveedor_id     bigint REFERENCES finanzas.contactos (id),
  proveedor        text NOT NULL,
  rnc              text,
  ncf              text,
  ncf_modificado   text,
  tipo_bienes      text NOT NULL DEFAULT '02',
  fecha            date NOT NULL,
  vence            date,
  concepto_id      bigint REFERENCES contabilidad.conceptos (id) ON DELETE SET NULL,
  cuenta_id        bigint REFERENCES contabilidad.cuentas (id) ON DELETE SET NULL,
  centro_costo_id  bigint REFERENCES contabilidad.centros_costo (id) ON DELETE SET NULL,
  orden_id         bigint REFERENCES compras.ordenes (id),
  servicios        numeric(14,2) NOT NULL DEFAULT 0 CHECK (servicios >= 0),
  bienes           numeric(14,2) NOT NULL DEFAULT 0 CHECK (bienes >= 0),
  itbis            numeric(14,2) NOT NULL DEFAULT 0 CHECK (itbis >= 0),
  itbis_costo      boolean NOT NULL DEFAULT true,
  ret_itbis_pct    numeric(7,3) NOT NULL DEFAULT 0,
  itbis_retenido   numeric(14,2) NOT NULL DEFAULT 0,
  isr_tipo         text,
  ret_isr_pct      numeric(7,3) NOT NULL DEFAULT 0,
  isr_retenido     numeric(14,2) NOT NULL DEFAULT 0,
  isc              numeric(14,2) NOT NULL DEFAULT 0,
  otros            numeric(14,2) NOT NULL DEFAULT 0,
  propina          numeric(14,2) NOT NULL DEFAULT 0,
  total            numeric(14,2) NOT NULL DEFAULT 0,
  a_pagar          numeric(14,2) NOT NULL DEFAULT 0,
  pagado           numeric(14,2) NOT NULL DEFAULT 0,
  estado           text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'parcial', 'pagada', 'anulada')),
  asiento_id       bigint,
  notas            text,
  motivo_anulacion text,
  anulada_en       timestamptz,
  creado_por       bigint,
  creado_en        timestamptz NOT NULL DEFAULT now(),
  actualizado_en   timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  deleted_by       bigint
);
CREATE INDEX IF NOT EXISTS facturas_compra_estado_idx ON compras.facturas (estado, fecha DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS facturas_compra_proveedor_idx ON compras.facturas (proveedor_id);
CREATE INDEX IF NOT EXISTS facturas_compra_ncf_idx ON compras.facturas (upper(ncf)) WHERE ncf IS NOT NULL AND deleted_at IS NULL;
DROP TRIGGER IF EXISTS facturas_compra_tocar ON compras.facturas;
CREATE TRIGGER facturas_compra_tocar BEFORE UPDATE ON compras.facturas FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS compras.pagos (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  factura_id   bigint NOT NULL REFERENCES compras.facturas (id),
  fecha        date NOT NULL,
  monto        numeric(14,2) NOT NULL CHECK (monto > 0),
  origen_tipo  text NOT NULL CHECK (origen_tipo IN ('caja', 'banco')),
  origen_id    bigint NOT NULL,
  forma        text NOT NULL DEFAULT '02',
  referencia   text,
  asiento_id   bigint,
  anulado      boolean NOT NULL DEFAULT false,
  anulado_en   timestamptz,
  motivo_anulacion text,
  creado_por   bigint,
  creado_en    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pagos_compra_factura_idx ON compras.pagos (factura_id);

ALTER TABLE contabilidad.gastos ADD COLUMN IF NOT EXISTS tipo_bienes text;
