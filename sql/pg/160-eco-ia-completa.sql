-- 160 · eco-7b: Eco como una IA completa. En la misma fila de la pregunta queda cuántas búsquedas en internet hizo la IA, y
-- cada imagen creada lleva su propia fila (`imagenes` = 1), que no cuenta como pregunta. Nunca el texto ni la imagen. Idempotente.
ALTER TABLE sistema.eco_ia_uso ADD COLUMN IF NOT EXISTS busquedas integer NOT NULL DEFAULT 0;
ALTER TABLE sistema.eco_ia_uso ADD COLUMN IF NOT EXISTS imagenes integer NOT NULL DEFAULT 0;
