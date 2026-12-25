-- 131 · doc-4b (aprobado por Carlos el 19-dic-2026): los documentos médico-legales con el encabezado y el pie del motor de
-- bloques. Un diseño (documentos.plantillas, tipo 'medicolegal', idioma 'es').
-- * El documento firmado guarda la versión del diseño con la que salió (diseno_id); se reimprime igual aunque el diseño
--   cambie. Vacío = la hoja de siempre. El diseño NO entra en la huella SHA-256 (solo contenido y firmas).
-- * «Usar el diseño nuevo» nace APAGADO: Carlos lo enciende en Plantillas › Diseño de la hoja.
-- Idempotente.
ALTER TABLE documentos.medico_legales ADD COLUMN IF NOT EXISTS diseno_id bigint REFERENCES documentos.plantillas(id);
CREATE INDEX IF NOT EXISTS medico_legales_diseno_idx ON documentos.medico_legales (diseno_id) WHERE diseno_id IS NOT NULL;

INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES
  ('dl_diseno_nuevo', '0', 'bool', 'legales', now())
  ON CONFLICT (clave) DO NOTHING;
