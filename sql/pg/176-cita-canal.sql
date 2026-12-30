-- 176 · Quién agenda (Carlos, 30-dic-2026): por dónde entró cada cita y qué usuario la creó, para contarlas en el
-- Resumen de la Agenda. Canales: admin (pantalla del CRM), conversaciones, eco (el asistente), web (reserva en línea),
-- recepcionista (reserva que llegó desde la recepcionista en línea), serie (repetición), jornada (empresas) y pos.
-- Las citas de antes: 'web' si su origen era web; el usuario sale del historial («crear»). Idempotente.
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS canal text NOT NULL DEFAULT 'admin';
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS creado_por bigint;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'citas_canal_chk') THEN
    ALTER TABLE agenda.citas ADD CONSTRAINT citas_canal_chk
      CHECK (canal IN ('admin', 'conversaciones', 'eco', 'web', 'recepcionista', 'serie', 'jornada', 'pos'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'citas_creado_por_fk') THEN
    ALTER TABLE agenda.citas ADD CONSTRAINT citas_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
  END IF;
END $$;
UPDATE agenda.citas SET canal = 'web' WHERE origen = 'web' AND canal = 'admin';
UPDATE agenda.citas c SET creado_por = h.usuario_id
  FROM (SELECT DISTINCT ON (cita_id) cita_id, usuario_id FROM agenda.historial_citas
         WHERE accion = 'crear' AND usuario_id IS NOT NULL AND deleted_at IS NULL ORDER BY cita_id, id) h
 WHERE h.cita_id = c.id AND c.creado_por IS NULL
   AND EXISTS (SELECT 1 FROM seguridad.usuarios u WHERE u.id = h.usuario_id);
CREATE INDEX IF NOT EXISTS citas_canal_fecha_idx ON agenda.citas (canal, fecha) WHERE deleted_at IS NULL;
