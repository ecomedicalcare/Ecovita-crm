-- 050 · Finanzas, ronda fin-7d2 (docs/plan-finanzas.md): tasas de cambio del dólar y el euro por día (compra y venta,
-- la referencia del Banco Central o la del banco de la clínica). Ventas toma la de venta del día del documento.
CREATE TABLE IF NOT EXISTS finanzas.tasas_cambio (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  fecha       date NOT NULL,
  moneda      text NOT NULL CHECK (moneda IN ('USD', 'EUR')),
  compra      numeric(12,4) NOT NULL CHECK (compra > 0),
  venta       numeric(12,4) NOT NULL CHECK (venta > 0),
  fuente      text NOT NULL DEFAULT 'manual',
  notas       text,
  creado_por  bigint,
  creado_en   timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz,
  deleted_by  bigint
);
CREATE UNIQUE INDEX IF NOT EXISTS tasas_cambio_dia_uq ON finanzas.tasas_cambio (fecha, moneda) WHERE deleted_at IS NULL;
