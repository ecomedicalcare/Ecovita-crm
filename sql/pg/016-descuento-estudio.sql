-- 016 · Descuento por estudio (ronda agenda-6a). Antes el descuento de la cita aplicaba a todos sus estudios; ahora cada
-- estudio puede llevar el suyo. `costo` queda como el neto del estudio (lo que suman los reportes) y `costo_bruto` guarda
-- el precio antes del descuento. El descuento general de la cita sigue en agenda.citas y se aplica sobre la suma.
ALTER TABLE agenda.cita_estudios ADD COLUMN IF NOT EXISTS costo_bruto numeric(10,2);
ALTER TABLE agenda.cita_estudios ADD COLUMN IF NOT EXISTS descuento_tipo text;
ALTER TABLE agenda.cita_estudios ADD COLUMN IF NOT EXISTS descuento_valor numeric(10,2);
ALTER TABLE agenda.cita_estudios DROP CONSTRAINT IF EXISTS cita_estudios_descuento_tipo_chk;
ALTER TABLE agenda.cita_estudios ADD CONSTRAINT cita_estudios_descuento_tipo_chk CHECK (descuento_tipo IS NULL OR descuento_tipo IN ('porcentaje', 'monto'));
