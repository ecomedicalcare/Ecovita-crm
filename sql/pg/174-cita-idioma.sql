-- 174 · Reserva en inglés (Carlos, 30-dic-2026): el idioma en que el paciente reservó en línea, para mandarle la
-- confirmación, los recordatorios y «Mi cita» en ese idioma. 'es' por defecto (todo lo de antes). Idempotente.
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS idioma varchar(2) NOT NULL DEFAULT 'es';
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'citas_idioma_chk') THEN
    ALTER TABLE agenda.citas ADD CONSTRAINT citas_idioma_chk CHECK (idioma IN ('es', 'en'));
  END IF;
END $$;
