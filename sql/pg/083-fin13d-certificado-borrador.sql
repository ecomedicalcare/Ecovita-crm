-- 083 · fin-13d (parte 2) · D6 de Carlos (7-dic-2026): con fin-13 el certificado nace en BORRADOR (ligado a su orden) y
-- se «emite» con la barrera de cobro. El borrador no tiene número, código corto, QR ni fecha de emisión: los recibe al
-- emitirse, así la numeración no deja huecos. Sin fin-13 (fin13_desde vacío) todo sigue como antes. Idempotente.
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS emitido_por bigint REFERENCES seguridad.usuarios (id);

-- Estados válidos (los heredados del CRM son activo, vencido y anulado). NOT VALID: no revisa filas viejas.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificados_estado_chk') THEN
    ALTER TABLE documentos.certificados ADD CONSTRAINT certificados_estado_chk
      CHECK (estado IS NULL OR estado IN ('borrador', 'activo', 'vencido', 'anulado')) NOT VALID;
  END IF;
  -- Emitido = tiene número y fecha de emisión; el borrador no tiene ninguno de los dos
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'certificados_borrador_chk') THEN
    ALTER TABLE documentos.certificados ADD CONSTRAINT certificados_borrador_chk
      CHECK (estado IS DISTINCT FROM 'borrador' OR (numero_certificado IS NULL AND fecha_emision IS NULL)) NOT VALID;
  END IF;
END $$;

-- Borradores por emitir (lista y avisos) y la orden de certificado todavía sin certificado
CREATE INDEX IF NOT EXISTS certificados_borrador_idx ON documentos.certificados (creado_en)
  WHERE estado = 'borrador' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ordenes_certificado_libre_idx ON clinico.ordenes (paciente_id, creado_en)
  WHERE servicio = 'certificado' AND estado <> 'anulada';
