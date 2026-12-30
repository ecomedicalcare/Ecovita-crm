-- 178 · eco-21 (Carlos, 29-dic-2026): lo que Eco recuerda de cada persona (solo suyo: nadie más lo ve) y las guías de trabajo
-- que escribe la clínica para la IA de pago. `publico` = paneles a los que aplica (vacío = todos). Ninguna de las dos admite nombres,
-- cédulas ni teléfonos: lo revisa la API. Idempotente.
CREATE TABLE IF NOT EXISTS sistema.eco_recuerdos (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES seguridad.usuarios (id) ON DELETE CASCADE,
  texto      text NOT NULL,
  creado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS eco_recuerdos_usuario_idx ON sistema.eco_recuerdos (usuario_id) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS sistema.eco_guias (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cuando         text NOT NULL,
  haz            text NOT NULL,
  publico        text[] NOT NULL DEFAULT '{}',
  activa         boolean NOT NULL DEFAULT true,
  creado_por     bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz
);
CREATE INDEX IF NOT EXISTS eco_guias_creado_por_idx ON sistema.eco_guias (creado_por);
