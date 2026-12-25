-- 137 · ia-inf-4 (plan docs/plan-informe-pacs.md §C4, aprobado por Carlos el 21-dic-2026): mediciones del asistente de IA
-- contra el banco de 30 casos ficticios. Cada fila es una corrida con el proveedor y el modelo de ese momento; los
-- resultados por caso van en jsonb (sin datos de pacientes: el banco es ficticio). Idempotente.
CREATE TABLE IF NOT EXISTS pacs.ia_mediciones (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  proveedor    text NOT NULL,
  modelo       text NOT NULL,
  estado       text NOT NULL DEFAULT 'corriendo',
  total        integer NOT NULL DEFAULT 0,
  hechos       integer NOT NULL DEFAULT 0,
  aprobados    integer NOT NULL DEFAULT 0,
  tokens       integer NOT NULL DEFAULT 0,
  resultados   jsonb NOT NULL DEFAULT '[]'::jsonb,
  creado_por   bigint,
  creado_en    timestamptz NOT NULL DEFAULT now(),
  terminado_en timestamptz
);
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ia_mediciones_estado_ck') THEN
  ALTER TABLE pacs.ia_mediciones ADD CONSTRAINT ia_mediciones_estado_ck CHECK (estado IN ('corriendo', 'lista', 'error'));
END IF; END $$;
