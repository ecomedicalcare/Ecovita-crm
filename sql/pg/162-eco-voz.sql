-- 162 · eco-9 (Carlos, 26-dic-2026): la voz de ElevenLabs para Eco, con tope de letras al mes. Una fila por lectura: quién, qué
-- voz y cuántas letras. Nunca el texto. `reservado` = se está pidiendo y ya cuenta, para que varias a la vez no pasen del tope;
-- `guardado` = salió del audio que ya estaba hecho y no gastó. Idempotente.
CREATE TABLE IF NOT EXISTS sistema.eco_voz_uso (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id  bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  voz         text NOT NULL,
  modelo      text NOT NULL,
  estado      text NOT NULL DEFAULT 'reservado' CHECK (estado IN ('reservado', 'hecho', 'guardado', 'fallo')),
  letras      integer NOT NULL DEFAULT 0 CHECK (letras >= 0),
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS eco_voz_uso_creado_idx ON sistema.eco_voz_uso (creado_en);
CREATE INDEX IF NOT EXISTS eco_voz_uso_usuario_idx ON sistema.eco_voz_uso (usuario_id);
