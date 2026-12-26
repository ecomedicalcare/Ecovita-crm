-- 163 · eco-10 (Carlos, 26-dic-2026): los mensajes propios de la clínica en el globito de Eco. `publico` = paneles que lo ven
-- (vacío = todos) y las fechas son opcionales, en hora de RD. Los ajustes van en sistema.configuracion (eco_globo). Idempotente.
CREATE TABLE IF NOT EXISTS sistema.eco_mensajes (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  texto          text NOT NULL,
  toque          text NOT NULL CHECK (toque IN ('nada', 'eco', 'pregunta', 'recorrido')),
  valor          text NOT NULL DEFAULT '',
  publico        text[] NOT NULL DEFAULT '{}',
  desde          date,
  hasta          date,
  activo         boolean NOT NULL DEFAULT true,
  creado_por     bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz,
  CHECK (hasta IS NULL OR desde IS NULL OR hasta >= desde)
);
CREATE INDEX IF NOT EXISTS eco_mensajes_creado_por_idx ON sistema.eco_mensajes (creado_por);
