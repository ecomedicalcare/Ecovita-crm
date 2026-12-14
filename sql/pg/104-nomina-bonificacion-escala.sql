-- 104 · Nómina, pendientes de la auditoría de nom-3 (Carlos, 14-dic-2026). Idempotente.
-- FIN-2b: concepto de sistema «Bonificación» (participación en los beneficios, art. 223 del Código de Trabajo): paga ISR,
-- no cotiza a la TSS y de ella se retiene el 0,5 % del INFOTEP del empleado (Ley 116-80, `infotep_empleado_bonificacion`).
INSERT INTO nomina.conceptos (clave, nombre, tipo, forma, cotiza_tss, grava_isr, regalia, base_legal, manual, sistema)
SELECT 'bonificacion', 'Bonificación (participación en los beneficios)', 'ingreso', 'monto', false, true, false, NULL, true, true
WHERE NOT EXISTS (SELECT 1 FROM nomina.conceptos WHERE clave = 'bonificacion');

-- SEG: la escala del ISR dice quién la cargó y quién la reemplazó (como nomina.parametros).
ALTER TABLE nomina.isr_escala ADD COLUMN IF NOT EXISTS creado_por bigint REFERENCES seguridad.usuarios(id);
ALTER TABLE nomina.isr_escala ADD COLUMN IF NOT EXISTS deleted_by bigint REFERENCES seguridad.usuarios(id);
