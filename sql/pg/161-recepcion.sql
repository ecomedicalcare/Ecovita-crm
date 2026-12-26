-- 161 · eco-8 (Carlos, 26-dic-2026): la recepcionista de la página de reservas. `recepcion_uso` anota qué pasó, sin decir quién:
-- ni IP ni teléfono. La pregunta solo se guarda si no supo contestarla, ya sin correos, números largos ni nombres
-- (modulos/eco/registro.ts › limpiar), y se borra a los 90 días. `recepcion_respuestas` son las que escribe la clínica. Idempotente.
CREATE TABLE IF NOT EXISTS sistema.recepcion_uso (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo        text NOT NULL CHECK (tipo IN ('respuesta', 'no_entendida', 'emergencia', 'mensaje', 'reserva')),
  tema        text,
  pregunta    text,
  clave       text,
  atendida_en timestamptz,
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS recepcion_uso_creado_idx ON sistema.recepcion_uso (creado_en);
CREATE INDEX IF NOT EXISTS recepcion_uso_pendientes_idx ON sistema.recepcion_uso (clave) WHERE clave IS NOT NULL AND atendida_en IS NULL;

CREATE TABLE IF NOT EXISTS sistema.recepcion_respuestas (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  pregunta       text NOT NULL,
  respuesta      text NOT NULL,
  creado_por     bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz
);
CREATE INDEX IF NOT EXISTS recepcion_respuestas_creado_por_idx ON sistema.recepcion_respuestas (creado_por);
