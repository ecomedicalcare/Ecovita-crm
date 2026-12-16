-- 114 · Ponche pon-4a: cierre de la asistencia (aprobado por Carlos el 16-dic-2026, docs/propuesta-ponche.md §5 A1–A10).
-- Las marcas no se tocan: el cierre lee marcas y turnos, y crea novedades y ausencias PENDIENTES de aprobación. Idempotente.

-- A2: la tardanza solo se descuenta si se enciende esto (apagado por defecto).
ALTER TABLE nomina.ponche_config ADD COLUMN IF NOT EXISTS descontar_tardanzas boolean NOT NULL DEFAULT false;

-- A6 y A7: los recargos que salen del ponche. Igual que las horas extra: cantidad de horas × tarifa, gravan ISR.
INSERT INTO nomina.conceptos (clave, nombre, tipo, forma, cotiza_tss, grava_isr, regalia, base_legal, manual, sistema) VALUES
  ('recargo_nocturno', 'Recargo nocturno', 'ingreso', 'cantidad', false, true, false, NULL, true, true),
  ('feriado_trabajado', 'Feriado o descanso trabajado', 'ingreso', 'cantidad', false, true, false, NULL, true, true)
ON CONFLICT DO NOTHING;

-- A9: cada cierre cubre de `desde` a `hasta` (el corte) y es de una quincena. El siguiente empieza el día después del
-- corte. Reabrir deja la fila como «reabierta» y quita lo que aún no se aprobó.
CREATE TABLE IF NOT EXISTS nomina.asistencia_cierres (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quincena     date NOT NULL CHECK (EXTRACT(day FROM quincena) IN (1, 16)),
  desde        date NOT NULL,
  hasta        date NOT NULL CHECK (hasta >= desde),
  estado       text NOT NULL DEFAULT 'cerrada' CHECK (estado IN ('cerrada', 'reabierta')),
  resumen      jsonb NOT NULL DEFAULT '[]'::jsonb,
  cerrado_por  bigint REFERENCES seguridad.usuarios(id),
  cerrado_en   timestamptz NOT NULL DEFAULT now(),
  reabierto_por bigint REFERENCES seguridad.usuarios(id),
  reabierto_en timestamptz,
  motivo       text
);
-- Un solo cierre vigente por quincena
CREATE UNIQUE INDEX IF NOT EXISTS asistencia_cierres_vigente_uq ON nomina.asistencia_cierres (quincena) WHERE estado = 'cerrada';
CREATE INDEX IF NOT EXISTS asistencia_cierres_hasta_idx ON nomina.asistencia_cierres (hasta DESC) WHERE estado = 'cerrada';

-- De qué cierre salió cada novedad o ausencia (para reabrir sin tocar lo ya aprobado)
ALTER TABLE nomina.novedades ADD COLUMN IF NOT EXISTS cierre_asistencia_id bigint REFERENCES nomina.asistencia_cierres(id);
ALTER TABLE nomina.ausencias ADD COLUMN IF NOT EXISTS cierre_asistencia_id bigint REFERENCES nomina.asistencia_cierres(id);
CREATE INDEX IF NOT EXISTS novedades_cierre_idx ON nomina.novedades (cierre_asistencia_id) WHERE cierre_asistencia_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ausencias_cierre_idx ON nomina.ausencias (cierre_asistencia_id) WHERE cierre_asistencia_id IS NOT NULL;
