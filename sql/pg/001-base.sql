-- 001 · Base de Ecognia en PostgreSQL: esquemas por área, funciones comunes y auditoría única.
-- Idempotente. Ver docs/postgres/plan.md.
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE SCHEMA IF NOT EXISTS seguridad;
CREATE SCHEMA IF NOT EXISTS sistema;
CREATE SCHEMA IF NOT EXISTS clinico;
CREATE SCHEMA IF NOT EXISTS ocupacional;
CREATE SCHEMA IF NOT EXISTS agenda;
CREATE SCHEMA IF NOT EXISTS documentos;
CREATE SCHEMA IF NOT EXISTS pacs;
CREATE SCHEMA IF NOT EXISTS finanzas;
CREATE SCHEMA IF NOT EXISTS contabilidad;
CREATE SCHEMA IF NOT EXISTS inventario;

-- Texto sin tildes y en minúsculas, inmutable para usarlo en índices de búsqueda (unaccent no lo es).
CREATE OR REPLACE FUNCTION sistema.sin_tildes(t text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT lower(public.unaccent('public.unaccent'::regdictionary, t)) $$;

-- actualizado_en automático en cada UPDATE.
CREATE OR REPLACE FUNCTION sistema.tocar() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.actualizado_en := now();
  RETURN NEW;
END $$;

-- Auditoría única (activity_logs + logs_eliminados + historiales): quién, qué, sobre qué, antes y después.
CREATE TABLE IF NOT EXISTS sistema.auditoria (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id    bigint,
  modulo        text NOT NULL DEFAULT 'sistema',
  accion        text NOT NULL,
  descripcion   text,
  referencia_id bigint,
  antes         jsonb,
  despues       jsonb,
  ip            text,
  agente        text,
  creado_en     timestamptz NOT NULL DEFAULT now(),
  deleted_at    timestamptz,
  deleted_by    bigint,
  motivo_borrado text,
  legacy_tabla  text,
  legacy_id     bigint,
  CONSTRAINT auditoria_legacy_uq UNIQUE (legacy_tabla, legacy_id)
);
CREATE INDEX IF NOT EXISTS auditoria_usuario_idx ON sistema.auditoria (usuario_id, creado_en DESC);
CREATE INDEX IF NOT EXISTS auditoria_modulo_idx ON sistema.auditoria (modulo, creado_en DESC);
CREATE INDEX IF NOT EXISTS auditoria_ref_idx ON sistema.auditoria (modulo, referencia_id);
