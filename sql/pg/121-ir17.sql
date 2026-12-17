-- 121 · hon-4a1 · IR-17 (docs/propuesta-hon4.md, P1–P4 aprobadas por Carlos el 17-dic-2026). El IR-17 entra en las
-- declaraciones junto al IR-3: todas las retenciones de ISR de Compras del mes (honorarios, alquileres y otras), con su
-- presentación y su pago con asiento. Idempotente.
ALTER TABLE nomina.declaraciones DROP CONSTRAINT IF EXISTS declaraciones_tipo_check;
ALTER TABLE nomina.declaraciones ADD CONSTRAINT declaraciones_tipo_check
  CHECK (tipo IN ('tss_am', 'tss_nv', 'ir3', 'ir13', 'dgt3', 'dgt4', 'ir17'));
