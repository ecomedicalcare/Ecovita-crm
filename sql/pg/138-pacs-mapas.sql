-- 138 · map-1 (plan docs/plan-informe-pacs.md §5 y plan-pacs-completo.md §C5; decisiones de Carlos D1–D6 y M1–M4).
-- Mapa vascular de un estudio de PACS: arterial y venoso en un solo mapa. Los hallazgos van en jsonb, validados con Zod
-- en la API (datosMapaZ). Una fila por versión: la vigente es la de mayor versión sin borrar; al firmar el informe se
-- congela y corregir crea la siguiente con su motivo. `cobro`: «orden» si la orden o la factura del estudio trae el
-- servicio «Mapeo vascular»; «pendiente» si el médico lo agregó sin estar en la orden (D3). Idempotente.
CREATE TABLE IF NOT EXISTS pacs.mapas (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estudio_id      bigint NOT NULL REFERENCES pacs.estudios (id),
  region          text NOT NULL CHECK (region IN ('mi', 'cuello', 'ms', 'abdomen')),
  version         integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  datos           jsonb NOT NULL DEFAULT '{}'::jsonb,
  cobro           text NOT NULL DEFAULT 'orden' CHECK (cobro IN ('orden', 'pendiente')),
  congelado       boolean NOT NULL DEFAULT false,
  motivo_version  text,
  creado_por      bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  actualizado_por bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  deleted_by      bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS mapas_estudio_version_uq ON pacs.mapas (estudio_id, version) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS mapas_estudio_idx ON pacs.mapas (estudio_id);
DROP TRIGGER IF EXISTS mapas_tocar ON pacs.mapas;
CREATE TRIGGER mapas_tocar BEFORE UPDATE ON pacs.mapas FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

-- El servicio «Mapeo vascular» en Ítems: la región que habilita (uno por tipo de Doppler, D4). No crea su propia cita.
ALTER TABLE finanzas.items ADD COLUMN IF NOT EXISTS mapeo_region text;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'items_mapeo_region_ck') THEN
  ALTER TABLE finanzas.items ADD CONSTRAINT items_mapeo_region_ck CHECK (mapeo_region IS NULL OR mapeo_region IN ('mi', 'cuello', 'ms', 'abdomen'));
END IF; END $$;
