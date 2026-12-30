-- 177 · Avisos al celular, ronda av-2 (30-dic-2026): los celulares donde cada persona activó la notificación (Web Push).
-- Una fila por equipo; si el servicio de push dice que ya no existe (404/410), se borra. Nunca guarda el contenido. Idempotente.
CREATE TABLE IF NOT EXISTS sistema.avisos_push (
  id          bigserial PRIMARY KEY,
  usuario_id  bigint NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  endpoint    text NOT NULL UNIQUE,
  p256dh      text NOT NULL,
  auth        text NOT NULL,
  equipo      text,
  creado_en   timestamptz NOT NULL DEFAULT now(),
  ultimo_ok   timestamptz
);
CREATE INDEX IF NOT EXISTS avisos_push_usuario_idx ON sistema.avisos_push (usuario_id);
