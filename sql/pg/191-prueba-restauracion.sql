-- 191 · res-3 (docs/plan-respaldos.md §9): una vez al mes un respaldo recién hecho se abre y se restaura de prueba, y aquí
-- queda cómo salió: bien, mal (el respaldo no sirve) o no_pudo (la prueba no llegó a hacerse). Si el servidor se reinicia a
-- mitad, se olvida y se repite la noche siguiente.
-- Idempotente.
ALTER TABLE sistema.respaldos
  ADD COLUMN IF NOT EXISTS prueba       text CHECK (prueba IN ('en_curso', 'bien', 'mal', 'no_pudo')),
  ADD COLUMN IF NOT EXISTS prueba_en    timestamptz,
  ADD COLUMN IF NOT EXISTS prueba_error text;
CREATE INDEX IF NOT EXISTS respaldos_probados ON sistema.respaldos (prueba_en DESC) WHERE prueba IS NOT NULL;
-- Un solo respaldo O prueba a la vez, aunque haya varios procesos de la API
CREATE UNIQUE INDEX IF NOT EXISTS respaldos_uno_a_la_vez ON sistema.respaldos ((true)) WHERE estado = 'en_curso' OR prueba = 'en_curso';
