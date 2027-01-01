-- 187 · Plan de mejoras de la IA, ronda 4 (Carlos, 1-ene-2027): la recepcionista entiende frases libres. Idempotente.
-- La IA de la recepcionista lleva su propio tope al mes: lo que pida el público no gasta lo de Conversaciones
ALTER TABLE sistema.eco_ia_uso DROP CONSTRAINT IF EXISTS eco_ia_uso_modulo_check;
ALTER TABLE sistema.eco_ia_uso ADD CONSTRAINT eco_ia_uso_modulo_check CHECK (modulo IN ('eco', 'pacs', 'gasto', 'eval', 'chat', 'recepcion'));
-- Cuáles entendió la IA (sin el texto ni quién)
ALTER TABLE sistema.recepcion_uso ADD COLUMN IF NOT EXISTS con_ia boolean NOT NULL DEFAULT false;
