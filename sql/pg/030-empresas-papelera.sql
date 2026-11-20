-- 030 · Empresas (empresas-1): el motivo con que se mueve una empresa a la papelera (el CRM lo dejaba solo en la bitácora).
-- Idempotente; no toca datos.
ALTER TABLE ocupacional.empresas ADD COLUMN IF NOT EXISTS motivo_borrado text;
