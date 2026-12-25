-- 153 · eco-1 (Carlos, 25-dic-2026): Eco gratis. Lo que se le preguntó y lo que el superadministrador le enseñó.
-- La pregunta solo se guarda cuando no supo contestarla, dudó o dijeron que no sirvió, ya sin correos, números largos ni
-- nombres (modulos/eco/texto.ts), y se borra sola a los 90 días. De lo contestado queda el tema, sin el texto. Idempotente.
CREATE TABLE IF NOT EXISTS sistema.eco_preguntas (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id  bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  resultado   text NOT NULL CHECK (resultado IN ('respuesta', 'opciones', 'sin_permiso', 'no_entendida')),
  tema        text,
  modulo      text,
  pregunta    text,
  clave       text,
  elegido     text,
  sirvio      boolean,
  atendida_en timestamptz,
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS eco_preguntas_creado_idx ON sistema.eco_preguntas (creado_en);
CREATE INDEX IF NOT EXISTS eco_preguntas_pendientes_idx ON sistema.eco_preguntas (clave) WHERE clave IS NOT NULL AND atendida_en IS NULL;
CREATE INDEX IF NOT EXISTS eco_preguntas_usuario_idx ON sistema.eco_preguntas (usuario_id);

CREATE TABLE IF NOT EXISTS sistema.eco_frases (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tema       text NOT NULL,
  frase      text NOT NULL,
  clave      text NOT NULL,
  creado_por bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  creado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS eco_frases_clave_uk ON sistema.eco_frases (clave) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS eco_frases_creado_por_idx ON sistema.eco_frases (creado_por);
