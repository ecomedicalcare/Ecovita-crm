-- 110 · Nómina nom-9b (FIN-6, aprobado por Carlos el 15-dic-2026). Idempotente.
-- La cuota que no cupo en el neto pasa al final del préstamo al aprobar la quincena. Se guarda de qué quincena salió y
-- qué corrida la movió, para que reabrir esa corrida la regrese a su lugar.
ALTER TABLE nomina.prestamo_cuotas ADD COLUMN IF NOT EXISTS corrida_de date;
ALTER TABLE nomina.prestamo_cuotas ADD COLUMN IF NOT EXISTS corrida_periodo_id bigint REFERENCES nomina.periodos(id);
CREATE INDEX IF NOT EXISTS prestamo_cuotas_corrida_idx ON nomina.prestamo_cuotas (corrida_periodo_id) WHERE corrida_periodo_id IS NOT NULL;
