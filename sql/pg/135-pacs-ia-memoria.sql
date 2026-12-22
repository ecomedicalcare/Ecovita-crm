-- 135 · ia-inf-3 (plan docs/plan-informe-pacs.md §C2.2, aprobado por Carlos el 21-dic-2026): memoria del asistente de IA
-- del informe («Lo que recuerdo»). De la clínica (usuario_id NULL) o de cada médico: estilo, unidades, frases habituales
-- y clasificaciones. Lo aprendido solo se guarda cuando el médico lo confirma. Idempotente.
CREATE TABLE IF NOT EXISTS pacs.ia_memoria (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id     bigint,
  tipo           text NOT NULL DEFAULT 'otro',
  texto          text NOT NULL,
  origen         text NOT NULL DEFAULT 'manual',
  creado_por     bigint,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint
);
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ia_memoria_tipo_ck') THEN
  ALTER TABLE pacs.ia_memoria ADD CONSTRAINT ia_memoria_tipo_ck CHECK (tipo IN ('estilo', 'unidades', 'frase', 'clasificacion', 'otro'));
  ALTER TABLE pacs.ia_memoria ADD CONSTRAINT ia_memoria_origen_ck CHECK (origen IN ('manual', 'aprendido'));
END IF; END $$;
CREATE INDEX IF NOT EXISTS ia_memoria_usuario_idx ON pacs.ia_memoria (usuario_id) WHERE deleted_at IS NULL;
DROP TRIGGER IF EXISTS ia_memoria_tocar ON pacs.ia_memoria;
CREATE TRIGGER ia_memoria_tocar BEFORE UPDATE ON pacs.ia_memoria FOR EACH ROW EXECUTE FUNCTION sistema.tocar();
