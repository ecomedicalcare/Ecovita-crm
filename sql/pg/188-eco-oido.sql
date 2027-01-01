-- 188 · Micrófono de Eco (Carlos, 1-ene-2027): lo que se dice lo convierte en texto ElevenLabs, con tope de minutos al mes. Una fila
-- por vez que se le habla: quién y cuánto duró. Nunca el audio ni lo que se dijo. `reservado` ya cuenta, para que varios a la vez
-- no pasen del tope; `motivo` dice por qué falló, para enseñarlo en Configuraciones. Idempotente.
CREATE TABLE IF NOT EXISTS sistema.eco_oido_uso (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id  bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  modelo      text NOT NULL,
  estado      text NOT NULL DEFAULT 'reservado' CHECK (estado IN ('reservado', 'hecho', 'fallo')),
  motivo      text,
  ms          integer NOT NULL DEFAULT 0 CHECK (ms >= 0),
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS eco_oido_uso_creado_idx ON sistema.eco_oido_uso (creado_en);
CREATE INDEX IF NOT EXISTS eco_oido_uso_usuario_idx ON sistema.eco_oido_uso (usuario_id);
