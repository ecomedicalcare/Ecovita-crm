-- pon-2b · Kiosco de ponche (docs/propuesta-ponche.md, D5; Carlos aprobó un permiso nuevo para la tableta, 16-dic-2026).
-- Cada empleado pone su PIN de 6 dígitos (se guarda solo su hash bcrypt). Cinco PIN errados bloquean 15 minutos.
ALTER TABLE nomina.empleados ADD COLUMN IF NOT EXISTS pin_hash text;
ALTER TABLE nomina.empleados ADD COLUMN IF NOT EXISTS pin_puesto_en timestamptz;
ALTER TABLE nomina.empleados ADD COLUMN IF NOT EXISTS pin_intentos smallint NOT NULL DEFAULT 0;
ALTER TABLE nomina.empleados ADD COLUMN IF NOT EXISTS pin_bloqueado_hasta timestamptz;
