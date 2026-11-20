-- 027 · Evaluación médica (evaluacion-3 parte 1): token del QR de verificación pública (no existe en el CRM PHP). Se crea al
-- «Completar y firmar» y no cambia al reabrir y volver a firmar (el QR impreso sigue sirviendo). 32 caracteres hex.
-- Idempotente; no toca datos.
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS qr_token char(32);
CREATE UNIQUE INDEX IF NOT EXISTS evaluaciones_qr_token_uq ON clinico.evaluaciones (qr_token) WHERE qr_token IS NOT NULL;
