-- 157 · fcu-6 (R8, motor de documentos): la nota de evolución era el único documento clínico sin QR de validación.
-- Cada nota recibe un token opaco de 32 caracteres (como evaluaciones, migración 027) al crearse; las que ya existen
-- reciben el suyo aquí. El QR se imprime solo en la nota firmada; la validación pública (/validar/NE-<token>) dice si
-- está firmada, anulada o en borrador, sin ningún dato clínico. No cambia nada más. Idempotente.
ALTER TABLE clinico.notas_evolucion ADD COLUMN IF NOT EXISTS qr_token char(32);
UPDATE clinico.notas_evolucion SET qr_token = replace(gen_random_uuid()::text, '-', '') WHERE qr_token IS NULL;
ALTER TABLE clinico.notas_evolucion ALTER COLUMN qr_token SET DEFAULT replace(gen_random_uuid()::text, '-', '');
CREATE UNIQUE INDEX IF NOT EXISTS notas_evolucion_qr_token_uq ON clinico.notas_evolucion (qr_token) WHERE qr_token IS NOT NULL;
