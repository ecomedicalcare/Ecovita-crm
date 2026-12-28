-- 171 · eco-15 (Carlos, 27-dic-2026): cuándo dijo cada persona si un recorrido le sirvió, y cuándo vio esas opiniones cada
-- superadministrador: con las dos, la campanita avisa de un «No me sirvió» una sola vez. Idempotente.
ALTER TABLE sistema.eco_recorridos ADD COLUMN IF NOT EXISTS opinado_en timestamptz;
ALTER TABLE sistema.eco_avisos ADD COLUMN IF NOT EXISTS opiniones_vistas timestamptz;
