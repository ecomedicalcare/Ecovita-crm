-- 132 · pacs-m1 (aprobado por Carlos el 19-dic-2026; auditoría docs/auditoria/pacs-flujo.md).
-- * PAC-7 (F2): el lado del estudio (derecho, izquierdo o bilateral; vacío = no aplica).
-- * PAC-2 (F3): cada versión firmada guarda qué imágenes y collages llevaba (ids de pacs.archivos).
-- * PAC-3: cada versión firmada tiene su propio QR. La última versión firmada hereda el QR que ya está impreso.
-- Idempotente.
ALTER TABLE pacs.estudios ADD COLUMN IF NOT EXISTS lado text;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'estudios_lado_ck') THEN
  ALTER TABLE pacs.estudios ADD CONSTRAINT estudios_lado_ck CHECK (lado IS NULL OR lado IN ('derecho', 'izquierdo', 'bilateral'));
END IF; END $$;

ALTER TABLE pacs.informes_versiones ADD COLUMN IF NOT EXISTS archivos bigint[];
ALTER TABLE pacs.informes_versiones ADD COLUMN IF NOT EXISTS qr_token text;

UPDATE pacs.informes_versiones v SET qr_token = i.qr_token
  FROM (SELECT DISTINCT ON (vv.informe_id) vv.id, vv.informe_id FROM pacs.informes_versiones vv
        WHERE vv.deleted_at IS NULL ORDER BY vv.informe_id, vv.version DESC, vv.id DESC) ult
  JOIN pacs.informes i ON i.id = ult.informe_id
  WHERE v.id = ult.id AND v.qr_token IS NULL AND nullif(i.qr_token, '') IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM pacs.informes_versiones x WHERE x.qr_token = i.qr_token);

CREATE UNIQUE INDEX IF NOT EXISTS informes_versiones_qr_token_uq ON pacs.informes_versiones (qr_token) WHERE qr_token IS NOT NULL;
