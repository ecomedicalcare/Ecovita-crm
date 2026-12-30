-- 175 · Avisos al celular, ronda av-1 (Carlos, 30-dic-2026; docs/plan-avisos-tiempo-real.md). Idempotente.
-- Quién recibe qué (suscripciones), perfiles listos que el superadministrador asigna, la bandeja de salida que se llena
-- dentro de la misma transacción del cobro o la marca, y la bitácora de cada envío por persona y canal.

CREATE TABLE IF NOT EXISTS sistema.avisos_perfiles (
  id             bigserial PRIMARY KEY,
  nombre         text NOT NULL,
  suscripciones  jsonb NOT NULL DEFAULT '[]'::jsonb,
  creado_por     bigint REFERENCES seguridad.usuarios(id),
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS avisos_perfiles_nombre_uq ON sistema.avisos_perfiles (lower(nombre)) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS sistema.avisos_suscripciones (
  usuario_id     bigint NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  tema           text NOT NULL,
  canal          text NOT NULL CHECK (canal IN ('push', 'whatsapp', 'correo')),
  frecuencia     text NOT NULL CHECK (frecuencia IN ('momento', 'hora', 'cierre')),
  activo         boolean NOT NULL DEFAULT true,
  perfil_id      bigint REFERENCES sistema.avisos_perfiles(id),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (usuario_id, tema, canal)
);
CREATE INDEX IF NOT EXISTS avisos_suscripciones_tema_idx ON sistema.avisos_suscripciones (tema) WHERE activo;

-- Bandeja de salida: un evento = una fila (evento_id único), así un cobro nunca avisa dos veces.
CREATE TABLE IF NOT EXISTS sistema.avisos_cola (
  id             bigserial PRIMARY KEY,
  evento_id      text NOT NULL UNIQUE,
  tema           text NOT NULL,
  irregular      boolean NOT NULL DEFAULT false,
  titulo         text NOT NULL,
  cuerpo         text NOT NULL,
  url            text,
  datos          jsonb NOT NULL DEFAULT '{}'::jsonb,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  despachado_en  timestamptz,
  intentos       int NOT NULL DEFAULT 0,
  error          text
);
CREATE INDEX IF NOT EXISTS avisos_cola_pendientes_idx ON sistema.avisos_cola (creado_en) WHERE despachado_en IS NULL;

-- Bitácora de envíos: quién lo recibió, cuándo y por qué canal (plan §5).
CREATE TABLE IF NOT EXISTS sistema.avisos_envios (
  id             bigserial PRIMARY KEY,
  cola_id        bigint REFERENCES sistema.avisos_cola(id) ON DELETE SET NULL,
  usuario_id     bigint NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  tema           text NOT NULL,
  canal          text NOT NULL,
  frecuencia     text NOT NULL,
  estado         text NOT NULL CHECK (estado IN ('enviado', 'fallido', 'pendiente')),
  error          text,
  enviado_en     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (cola_id, usuario_id, canal)
);
CREATE INDEX IF NOT EXISTS avisos_envios_fecha_idx ON sistema.avisos_envios (enviado_en DESC);
CREATE INDEX IF NOT EXISTS avisos_envios_pendientes_idx ON sistema.avisos_envios (usuario_id, frecuencia) WHERE estado = 'pendiente';

-- Perfiles de partida (como los de HubSpot); el superadministrador los cambia o borra.
INSERT INTO sistema.avisos_perfiles (nombre, suscripciones)
SELECT v.nombre, v.s::jsonb FROM (VALUES
  ('Dueño', '[{"tema":"cobros","canal":"correo","frecuencia":"hora","activo":true},{"tema":"anulaciones","canal":"correo","frecuencia":"momento","activo":true},{"tema":"caja","canal":"correo","frecuencia":"cierre","activo":true},{"tema":"ponche","canal":"correo","frecuencia":"momento","activo":true},{"tema":"seguridad","canal":"correo","frecuencia":"momento","activo":true}]'),
  ('Administrador', '[{"tema":"anulaciones","canal":"correo","frecuencia":"momento","activo":true},{"tema":"caja","canal":"correo","frecuencia":"cierre","activo":true}]'),
  ('Recursos Humanos', '[{"tema":"asistencia","canal":"correo","frecuencia":"hora","activo":true},{"tema":"ponche","canal":"correo","frecuencia":"momento","activo":true}]')
) AS v(nombre, s)
WHERE NOT EXISTS (SELECT 1 FROM sistema.avisos_perfiles p WHERE lower(p.nombre) = lower(v.nombre) AND p.deleted_at IS NULL);
