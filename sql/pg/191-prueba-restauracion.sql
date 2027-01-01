-- 191 · res-3 (docs/plan-respaldos.md §9): una vez al mes un respaldo recién hecho se abre y se restaura de prueba, y aquí
-- queda si salió bien. «cortada» no se guarda: si el servidor se reinicia a mitad, la prueba se repite la noche siguiente.
-- Idempotente.
ALTER TABLE sistema.respaldos
  ADD COLUMN IF NOT EXISTS prueba       text CHECK (prueba IN ('en_curso', 'bien', 'mal')),
  ADD COLUMN IF NOT EXISTS prueba_en    timestamptz,
  ADD COLUMN IF NOT EXISTS prueba_error text;
CREATE INDEX IF NOT EXISTS respaldos_probados ON sistema.respaldos (prueba_en DESC) WHERE prueba IS NOT NULL;
