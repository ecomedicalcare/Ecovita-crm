-- 024 · Certificados (pedido de Carlos, 19-nov-2026): país de destino y apostilla. El certificado puede marcarse «para
-- apostillar» (se apostilla en el MIREX); cuando vuelve apostillado se sube el documento (carpeta PRIVADA, ver
-- lib/archivos.ts) y se puede enviar por correo al paciente. No existe en el CRM PHP. Idempotente; no toca datos.
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS destino_pais text;
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS apostillar boolean NOT NULL DEFAULT false;
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS apostilla_ruta text;
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS apostilla_ext text;
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS apostilla_nombre text;
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS apostilla_subida_en timestamptz;
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS apostilla_subida_por bigint;
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS apostilla_enviada_en timestamptz;
CREATE INDEX IF NOT EXISTS certificados_apostillar_idx ON documentos.certificados (apostillar, fecha_emision) WHERE deleted_at IS NULL AND apostillar;
