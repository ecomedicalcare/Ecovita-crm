-- 164 · eco-11 (Carlos, 26-dic-2026): quién hizo cada recorrido de Eco. Una fila por persona y recorrido; hasta hoy solo se
-- recordaba en cada equipo (`de_equipo` = lo que se sumó de ahí). `bienvenida` = cuándo Eco se presentó, una vez por persona.
-- Los ajustes (obligatorios, apagados y textos) van en sistema.configuracion (eco_recorridos). Idempotente.
CREATE TABLE IF NOT EXISTS sistema.eco_recorridos (
  usuario_id     bigint NOT NULL REFERENCES seguridad.usuarios (id) ON DELETE CASCADE,
  clave          text NOT NULL,
  paso           smallint NOT NULL DEFAULT 0,
  total          smallint NOT NULL DEFAULT 0,
  veces          integer NOT NULL DEFAULT 0,
  sirvio         boolean,
  de_equipo      boolean NOT NULL DEFAULT false,
  empezado_en    timestamptz NOT NULL DEFAULT now(),
  terminado_en   timestamptz,
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (usuario_id, clave)
);
ALTER TABLE sistema.eco_avisos ADD COLUMN IF NOT EXISTS bienvenida timestamptz;
