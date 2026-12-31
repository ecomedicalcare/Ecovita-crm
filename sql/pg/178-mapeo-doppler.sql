-- 178 · map-6 (docs/plan-informe-pacs.md §5b; decisiones de Carlos del 31-dic-2026: «Procede»). El mapeo va con su Doppler.
-- * items.vascular_region / vascular_sistema: el Doppler dice su región y su sistema (arterial, venoso o ambos); el
--   mapeo dice su sistema (su región sigue en mapeo_region). Así un «Mapeo venoso MI» se pega al «Doppler venoso MI».
-- * lineas.linea_padre_id: la línea del Doppler que acompaña una línea de mapeo (se llena al emitir la factura). El
--   mapa se habilita solo en el estudio de esa línea.
-- Se llenan por el nombre los ítems claros; lo demás se marca a mano en Ítems. Idempotente.
ALTER TABLE finanzas.items ADD COLUMN IF NOT EXISTS vascular_region text;
ALTER TABLE finanzas.items ADD COLUMN IF NOT EXISTS vascular_sistema text;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'items_vascular_region_ck') THEN
    ALTER TABLE finanzas.items ADD CONSTRAINT items_vascular_region_ck CHECK (vascular_region IS NULL OR vascular_region IN ('mi', 'cuello', 'ms', 'abdomen'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'items_vascular_sistema_ck') THEN
    ALTER TABLE finanzas.items ADD CONSTRAINT items_vascular_sistema_ck CHECK (vascular_sistema IS NULL OR vascular_sistema IN ('arterial', 'venoso', 'ambos'));
  END IF;
END $$;

ALTER TABLE ventas.lineas ADD COLUMN IF NOT EXISTS linea_padre_id bigint REFERENCES ventas.lineas (id);
CREATE INDEX IF NOT EXISTS lineas_padre_idx ON ventas.lineas (linea_padre_id) WHERE linea_padre_id IS NOT NULL;

-- El sistema por el nombre: «arterial y venoso» = ambos; solo uno de los dos = ese.
UPDATE finanzas.items SET vascular_sistema = CASE
    WHEN nombre ~* 'arter' AND nombre ~* 'ven(o|a)s' THEN 'ambos' WHEN nombre ~* 'arter' THEN 'arterial' WHEN nombre ~* 'ven(o|a)s' THEN 'venoso' END
  WHERE vascular_sistema IS NULL AND (mapeo_region IS NOT NULL OR nombre ~* '(doppler|d[uú]plex)');
-- La región del Doppler por el nombre (los mapeos ya la tienen en mapeo_region).
UPDATE finanzas.items SET vascular_region = CASE
    WHEN nombre ~* '(miembros? inferior|extremidad(es)? inferior|\mMMII\M|\mMII\M|\mMI\M|pierna)' THEN 'mi'
    WHEN nombre ~* '(miembros? superior|extremidad(es)? superior|\mMMSS\M|\mMSS\M|brazo)' THEN 'ms'
    WHEN nombre ~* '(car[oó]t[ií]d|cuello|vertebral|yugular|vasos del cuello)' THEN 'cuello'
    WHEN nombre ~* '(abdom|aort|renal|portal|hep[aá]tic|il[ií]ac|mesent)' THEN 'abdomen' END
  WHERE vascular_region IS NULL AND mapeo_region IS NULL AND nombre ~* '(doppler|d[uú]plex)' AND coalesce(tipo_item, 'servicio') = 'servicio';
UPDATE finanzas.items SET vascular_region = mapeo_region WHERE mapeo_region IS NOT NULL AND vascular_region IS DISTINCT FROM mapeo_region;
