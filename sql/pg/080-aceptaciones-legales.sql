-- Aviso «Privacidad y cookies» y aceptación de los Términos (docs/auditoria/marco-referentes.md §5, Carlos 5-dic-2026).
-- Un renglón por usuario, documento y versión: quién, cuándo, desde qué IP y equipo (prueba de aceptación tipo clickwrap).
-- «aceptado» = Términos (bloquea hasta aceptar cuando cambia la versión); «visto» = aviso de cookies (solo informativo).
-- No se borra ni se edita: es evidencia. Si la cuenta se elimina, el rastro queda (ON DELETE RESTRICT por defecto).
CREATE TABLE IF NOT EXISTS seguridad.aceptaciones_legales (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id  bigint NOT NULL REFERENCES seguridad.usuarios (id),
  documento   text NOT NULL CHECK (documento IN ('terminos', 'cookies')),
  version     text NOT NULL,
  accion      text NOT NULL CHECK (accion IN ('aceptado', 'visto')),
  ip          text,
  agente      text,
  creado_en   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (usuario_id, documento, version)
);
