-- 130 · doc-4a (aprobado por Carlos el 19-dic-2026): el informe de PACS y la evaluación médica con el encabezado y el pie
-- del motor de bloques. Un diseño por tipo (documentos.plantillas, tipos 'informe_pacs' y 'evaluacion', idioma 'es').
-- * El informe firmado y la evaluación firmada guardan la versión del diseño con la que salieron (diseno_id; se reimprimen igual
--   aunque el diseño cambie). Vacío = la hoja de siempre.
-- * «Usar el diseño nuevo» de cada tipo nace APAGADO: Carlos lo enciende en Plantillas › Diseño de la hoja.
-- Idempotente.
ALTER TABLE pacs.informes ADD COLUMN IF NOT EXISTS diseno_id bigint REFERENCES documentos.plantillas(id);
ALTER TABLE clinico.evaluaciones ADD COLUMN IF NOT EXISTS diseno_id bigint REFERENCES documentos.plantillas(id);
CREATE INDEX IF NOT EXISTS informes_diseno_idx ON pacs.informes (diseno_id) WHERE diseno_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS evaluaciones_diseno_idx ON clinico.evaluaciones (diseno_id) WHERE diseno_id IS NOT NULL;

INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES
  ('pacs_diseno_nuevo', '0', 'bool', 'pacs', now()),
  ('eval_diseno_nuevo', '0', 'bool', 'evaluaciones', now())
  ON CONFLICT (clave) DO NOTHING;
