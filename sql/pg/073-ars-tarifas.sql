-- fin-9b · Tarifario de cada ARS (docs/plan-seguros-ars.md): cuánto cubre de cada estudio (monto fijo o porcentaje del precio)
-- y si pide autorización. La cita lo usa para llenar sola la cobertura; si el estudio pide autorización, no se agenda con
-- cobertura sin el número de autorización.
CREATE TABLE IF NOT EXISTS finanzas.ars_tarifas (
  id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ars_id                bigint NOT NULL REFERENCES finanzas.ars(id),
  item_id               bigint NOT NULL REFERENCES finanzas.items(id),
  tipo                  text NOT NULL DEFAULT 'porcentaje' CHECK (tipo IN ('porcentaje', 'monto')),
  valor                 numeric(14, 2) NOT NULL CHECK (valor >= 0),
  requiere_autorizacion boolean NOT NULL DEFAULT false,
  actualizado_por       bigint,
  actualizado_en        timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,
  CHECK (tipo <> 'porcentaje' OR valor <= 100)
);
CREATE UNIQUE INDEX IF NOT EXISTS ars_tarifas_uq ON finanzas.ars_tarifas (ars_id, item_id) WHERE deleted_at IS NULL;
