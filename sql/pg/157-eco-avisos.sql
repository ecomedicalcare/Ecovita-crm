-- 157 · eco-5 (Carlos, 26-dic-2026): Eco habla primero. Una fila por persona: si quiere los avisos y qué se le dijo ya, para
-- no repetirlo. Solo fechas y cuentas (`vistos` = {"ecf": 2, "pacs": 5}); nunca nombres ni textos. Idempotente.
CREATE TABLE IF NOT EXISTS sistema.eco_avisos (
  usuario_id  bigint PRIMARY KEY REFERENCES seguridad.usuarios (id) ON DELETE CASCADE,
  encendidos  boolean NOT NULL DEFAULT true,
  dia         date,
  cierre      date,
  semana      date,
  vistos      jsonb NOT NULL DEFAULT '{}'::jsonb,
  actualizado_en timestamptz NOT NULL DEFAULT now()
);
