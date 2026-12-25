-- 129 · doc-3 (aprobado por Carlos el 18-dic-2026): recetas, órdenes, referimientos e indicaciones con el motor de
-- bloques. Un diseño común para todos los tipos (documentos.plantillas, tipo 'receta', idioma 'es').
-- * Cada documento guarda la versión del diseño con la que salió, así se reimprime igual aunque el diseño cambie.
--   Vacío = la hoja de siempre (pdf/hoja.ts).
-- * «Usar el diseño nuevo» (indicacion_diseno_nuevo) nace APAGADO: Carlos lo enciende en Plantillas › Diseño de la hoja.
-- Idempotente.
ALTER TABLE documentos.indicaciones ADD COLUMN IF NOT EXISTS plantilla_id bigint REFERENCES documentos.plantillas(id);
CREATE INDEX IF NOT EXISTS indicaciones_plantilla_idx ON documentos.indicaciones (plantilla_id) WHERE plantilla_id IS NOT NULL;

INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES ('indicacion_diseno_nuevo', '0', 'bool', 'indicaciones', now())
  ON CONFLICT (clave) DO NOTHING;
