-- fin-9e · Tarifa por plan (docs/plan-seguros-ars.md §9). Una ARS puede cubrir distinto según el plan del afiliado (Básico,
-- Complementario, Platino…). La tarifa con plan vacío ('') es la general: vale para todos los planes que no tengan la suya.
-- La cita guarda el plan con que se agendó (viene del seguro del paciente) para llenar la cobertura y pedir la autorización.
ALTER TABLE finanzas.ars_tarifas ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT '';
DROP INDEX IF EXISTS finanzas.ars_tarifas_uq;
CREATE UNIQUE INDEX IF NOT EXISTS ars_tarifas_plan_uq ON finanzas.ars_tarifas (ars_id, item_id, plan) WHERE deleted_at IS NULL;
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS ars_plan text;
