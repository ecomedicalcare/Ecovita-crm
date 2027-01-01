-- 182 · Plan de mejoras de la IA, ronda 1 (Carlos, 31-dic-2026). Idempotente.
-- El gasto de la IA de pago se cuenta por módulo, cada uno con su tope al mes: Eco, informe de PACS, Gasto Express y
-- Evaluación médica. `tapados` = cuántos nombres, cédulas y teléfonos se quitaron antes de mandar. Nunca el texto.
ALTER TABLE sistema.eco_ia_uso ADD COLUMN IF NOT EXISTS modulo text NOT NULL DEFAULT 'eco';
ALTER TABLE sistema.eco_ia_uso ADD COLUMN IF NOT EXISTS tapados integer NOT NULL DEFAULT 0;
ALTER TABLE sistema.eco_ia_uso DROP CONSTRAINT IF EXISTS eco_ia_uso_modulo_check;
ALTER TABLE sistema.eco_ia_uso ADD CONSTRAINT eco_ia_uso_modulo_check CHECK (modulo IN ('eco', 'pacs', 'gasto', 'eval'));
CREATE INDEX IF NOT EXISTS eco_ia_uso_modulo_idx ON sistema.eco_ia_uso (modulo, creado_en);
