-- 105 · Nómina nom-4 (docs/propuesta-nom4.md, aprobada por Carlos el 14-dic-2026 con lo recomendado, D1–D8). Idempotente.
-- D1: el asiento de lo que se debe nace al aprobar la quincena; el pago de cada recibo lleva el suyo (D6: por empleado).
ALTER TABLE nomina.periodos ADD COLUMN IF NOT EXISTS asiento_id bigint REFERENCES contabilidad.asientos(id);

ALTER TABLE nomina.recibos
  ADD COLUMN IF NOT EXISTS forma_pago text CHECK (forma_pago IS NULL OR forma_pago IN ('transferencia', 'cheque', 'efectivo')),
  ADD COLUMN IF NOT EXISTS referencia text,                                   -- número del cheque o de la transferencia
  ADD COLUMN IF NOT EXISTS pago_origen_tipo text CHECK (pago_origen_tipo IS NULL OR pago_origen_tipo IN ('caja', 'banco')),
  ADD COLUMN IF NOT EXISTS pago_origen_id bigint,
  ADD COLUMN IF NOT EXISTS pago_asiento_id bigint REFERENCES contabilidad.asientos(id),
  ADD COLUMN IF NOT EXISTS pagado_en date,
  ADD COLUMN IF NOT EXISTS pagado_por bigint REFERENCES seguridad.usuarios(id);
CREATE INDEX IF NOT EXISTS recibos_pendientes_pago_idx ON nomina.recibos (periodo_id) WHERE pagado_en IS NULL;

-- D3: el volante llega por un enlace firmado de un solo uso que vence a los 7 días; aquí queda solo su huella.
CREATE TABLE IF NOT EXISTS nomina.volante_enlaces (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  recibo_id   bigint NOT NULL REFERENCES nomina.recibos(id) ON DELETE CASCADE,
  huella      text NOT NULL UNIQUE,                                           -- sha256 del token; el token no se guarda
  correo      text NOT NULL,
  vence_en    timestamptz NOT NULL,
  usado_en    timestamptz,
  creado_por  bigint REFERENCES seguridad.usuarios(id),
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS volante_enlaces_recibo_idx ON nomina.volante_enlaces (recibo_id);
