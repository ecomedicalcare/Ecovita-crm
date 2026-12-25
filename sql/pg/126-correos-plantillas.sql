-- 126 · doc-5a (docs/propuesta-doc5.md, G1–G6 aprobados por Carlos el 18-dic-2026): los correos al paciente como
-- plantillas de documentos.plantillas, con tipo «correo» y su clave (certificado, apostilla, indicacion, factura,
-- cotizacion). Una sola versión publicada por empresa, clave e idioma. Sin plantilla publicada, cada módulo sigue
-- mandando el texto de hoy. Idempotente.
ALTER TABLE documentos.plantillas ADD COLUMN IF NOT EXISTS clave text;

ALTER TABLE documentos.plantillas DROP CONSTRAINT IF EXISTS plantillas_tipo_check;
ALTER TABLE documentos.plantillas ADD CONSTRAINT plantillas_tipo_check
  CHECK (tipo IN ('certificado', 'receta', 'orden', 'medicolegal', 'evaluacion', 'informe_pacs', 'correo'));

-- El correo lleva clave; los documentos no
ALTER TABLE documentos.plantillas DROP CONSTRAINT IF EXISTS plantillas_clave_check;
ALTER TABLE documentos.plantillas ADD CONSTRAINT plantillas_clave_check
  CHECK ((tipo = 'correo') = (clave IS NOT NULL) AND (clave IS NULL OR clave ~ '^[a-z_]{2,30}$'));

DROP INDEX IF EXISTS documentos.plantillas_publicada_uq;
CREATE UNIQUE INDEX IF NOT EXISTS plantillas_publicada_uq ON documentos.plantillas (coalesce(empresa_id, 0), tipo, coalesce(clave, ''), idioma)
  WHERE estado = 'publicada' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS plantillas_correo_idx ON documentos.plantillas (tipo, clave) WHERE tipo = 'correo' AND deleted_at IS NULL;
