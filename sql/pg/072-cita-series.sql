-- ag-1d (docs/auditoria/agenda-1-nueva-cita.md, §3.9): citas repetidas. Cada repetición es su propia cita (una cita = una
-- factura); la serie solo las une para cancelar o mover «esta y las siguientes».
CREATE TABLE IF NOT EXISTS agenda.cita_series (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cada        smallint NOT NULL CHECK (cada BETWEEN 1 AND 12),
  unidad      text NOT NULL CHECK (unidad IN ('dias', 'semanas')),
  veces       smallint CHECK (veces BETWEEN 2 AND 52),
  hasta       date,
  creado_por  bigint,
  creado_en   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS serie_id bigint REFERENCES agenda.cita_series(id);
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS serie_n smallint;
CREATE INDEX IF NOT EXISTS citas_serie_idx ON agenda.citas (serie_id, fecha) WHERE serie_id IS NOT NULL;
