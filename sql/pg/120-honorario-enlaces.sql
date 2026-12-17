-- 120 · hon-3b2 (docs/propuesta-hon3.md, L6 y L12 aprobadas por Carlos el 16-dic-2026): envío al médico de su liquidación
-- o de su comprobante de pago por un enlace privado de un solo uso que vence en 7 días, como el volante de nómina (105).
-- Solo se guarda la huella (sha256) del enlace. Idempotente.

CREATE TABLE IF NOT EXISTS nomina.honorario_enlaces (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  liquidacion_id bigint NOT NULL REFERENCES nomina.honorario_liquidaciones(id) ON DELETE CASCADE,
  doc            text NOT NULL CHECK (doc IN ('liquidacion', 'pago')),
  huella         text NOT NULL UNIQUE,
  correo         text NOT NULL,
  vence_en       timestamptz NOT NULL,
  usado_en       timestamptz,
  creado_por     bigint REFERENCES seguridad.usuarios(id),
  creado_en      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS honorario_enlaces_liq_idx ON nomina.honorario_enlaces (liquidacion_id);
