-- 192 · Versión anterior de cada receta u orden que se corrige (Carlos, 1-ene-2027; auditoría de seguridad, Nivel 4). Idempotente.
-- Al corregir un documento emitido se guarda entero como estaba: lo que el paciente ya se llevó impreso se puede volver a ver.

CREATE TABLE IF NOT EXISTS documentos.indicacion_versiones (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  indicacion_id bigint NOT NULL REFERENCES documentos.indicaciones(id) ON DELETE RESTRICT,
  version       integer NOT NULL CHECK (version > 0),
  contenido     jsonb NOT NULL,
  creado_por    bigint REFERENCES seguridad.usuarios(id) ON DELETE SET NULL,
  creado_en     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (indicacion_id, version)
);
COMMENT ON TABLE documentos.indicacion_versiones IS 'Cómo estaba una receta u orden antes de cada corrección';
COMMENT ON COLUMN documentos.indicacion_versiones.creado_por IS 'Quién hizo la corrección que reemplazó esta versión';
CREATE INDEX IF NOT EXISTS indicacion_versiones_creado_por_idx ON documentos.indicacion_versiones (creado_por);

CREATE OR REPLACE FUNCTION documentos.version_no_cambia() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  -- Lo único que puede cambiar es el enlace al usuario, cuando su cuenta se borra
  IF TG_OP = 'UPDATE' AND NEW.creado_por IS NULL
     AND (NEW.id, NEW.indicacion_id, NEW.version, NEW.contenido, NEW.creado_en) IS NOT DISTINCT FROM (OLD.id, OLD.indicacion_id, OLD.version, OLD.contenido, OLD.creado_en)
  THEN RETURN NEW; END IF;
  -- Papelera › borrar un paciente de prueba (solo superadministrador): lo marca dentro de su transacción (borrar-prueba)
  IF TG_OP = 'DELETE' AND current_setting('ecognia.borrar_prueba', true) = 'si' THEN RETURN OLD; END IF;
  RAISE EXCEPTION 'Una versión guardada no se cambia ni se borra (%).', TG_OP USING ERRCODE = 'insufficient_privilege';
END $$;
DROP TRIGGER IF EXISTS indicacion_versiones_fijas ON documentos.indicacion_versiones;
CREATE TRIGGER indicacion_versiones_fijas BEFORE UPDATE OR DELETE ON documentos.indicacion_versiones FOR EACH ROW EXECUTE FUNCTION documentos.version_no_cambia();
