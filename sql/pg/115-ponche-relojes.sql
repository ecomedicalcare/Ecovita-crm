-- 115 · Ponche pon-3a: relojes de ponche de cualquier marca (aprobado por Carlos el 16-dic-2026, docs/propuesta-ponche.md
-- §6, R1–R10). Ecognia no se ata a un modelo sino a la forma en que el reloj entrega las marcas. Idempotente.

-- R1: cada reloj con su sede y su forma de conexión. `llave_huella` es el SHA-256 de la llave (la llave se ve una sola vez).
-- En ADMS (ZKTeco y compatibles) el protocolo no lleva llave: el reloj se reconoce por su número de serie y, si se anota,
-- por la IP desde la que llama.
CREATE TABLE IF NOT EXISTS nomina.relojes_ponche (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre          text NOT NULL,
  sucursal_id     bigint NOT NULL REFERENCES finanzas.sucursales(id),
  conexion        text NOT NULL CHECK (conexion IN ('adms', 'http', 'archivo', 'api')),
  serie           text,
  marca           text,
  modelo          text,
  zona            text NOT NULL DEFAULT 'America/Santo_Domingo',
  usa_teclas      boolean NOT NULL DEFAULT false,
  ip_permitida    text,
  llave_huella    text,
  columnas        jsonb,
  activo          boolean NOT NULL DEFAULT true,
  ultima_conexion timestamptz,
  ultima_ip       text,
  desfase_seg     integer,
  creado_por      bigint REFERENCES seguridad.usuarios(id),
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  deleted_by      bigint REFERENCES seguridad.usuarios(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS relojes_ponche_serie_uq ON nomina.relojes_ponche (upper(serie)) WHERE deleted_at IS NULL AND serie IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS relojes_ponche_nombre_uq ON nomina.relojes_ponche (lower(nombre)) WHERE deleted_at IS NULL;

-- R2: el código con el que registraron a la persona en el aparato. El general sirve para todos los relojes; si un reloj
-- usa otro número, va en reloj_codigos.
ALTER TABLE nomina.empleados ADD COLUMN IF NOT EXISTS codigo_reloj text;
CREATE UNIQUE INDEX IF NOT EXISTS empleados_codigo_reloj_uq ON nomina.empleados (codigo_reloj) WHERE codigo_reloj IS NOT NULL AND deleted_at IS NULL;
CREATE TABLE IF NOT EXISTS nomina.reloj_codigos (
  reloj_id    bigint NOT NULL REFERENCES nomina.relojes_ponche(id),
  empleado_id bigint NOT NULL REFERENCES nomina.empleados(id),
  codigo      text NOT NULL,
  PRIMARY KEY (reloj_id, empleado_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS reloj_codigos_codigo_uq ON nomina.reloj_codigos (reloj_id, codigo);

-- R4 y R5: la marca del reloj guarda de qué reloj vino; la misma persona, el mismo reloj y la misma hora no se repiten.
ALTER TABLE nomina.marcas ADD COLUMN IF NOT EXISTS reloj_id bigint REFERENCES nomina.relojes_ponche(id);
CREATE UNIQUE INDEX IF NOT EXISTS marcas_reloj_uq ON nomina.marcas (empleado_id, reloj_id, hora) WHERE reloj_id IS NOT NULL;

-- R2: un código que nadie tiene no se pierde. Queda aquí hasta que se asigne (entonces pasa a marcas) o se descarte.
CREATE TABLE IF NOT EXISTS nomina.marcas_sin_dueno (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reloj_id    bigint NOT NULL REFERENCES nomina.relojes_ponche(id),
  codigo      text NOT NULL,
  hora        timestamptz NOT NULL,
  estado      text,
  recibida_en timestamptz NOT NULL DEFAULT now(),
  resuelta_en timestamptz,
  resuelta_por bigint REFERENCES seguridad.usuarios(id),
  descartada  boolean NOT NULL DEFAULT false
);
CREATE UNIQUE INDEX IF NOT EXISTS marcas_sin_dueno_uq ON nomina.marcas_sin_dueno (reloj_id, codigo, hora);
CREATE INDEX IF NOT EXISTS marcas_sin_dueno_pend_idx ON nomina.marcas_sin_dueno (reloj_id, codigo) WHERE resuelta_en IS NULL;

-- R3: dos marcas de la misma persona en menos de estos minutos cuentan como una.
ALTER TABLE nomina.ponche_config ADD COLUMN IF NOT EXISTS rebote_min integer NOT NULL DEFAULT 2;
DO $$ BEGIN
  ALTER TABLE nomina.ponche_config ADD CONSTRAINT ponche_config_rebote_chk CHECK (rebote_min BETWEEN 0 AND 30);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
