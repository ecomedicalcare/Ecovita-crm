-- 125 · doc-2 (docs/propuesta-doc2.md, F1–F6 aprobados por Carlos el 18-dic-2026): certificados con el motor de bloques.
-- * Cada certificado guarda la versión del diseño con la que salió (F3), así se reimprime igual aunque el diseño cambie.
--   Vacío = el certificado de siempre (hoja.ts).
-- * «Usar el diseño nuevo» (cert_diseno_nuevo) nace APAGADO: Carlos lo enciende en Plantillas › Certificados al probarlo.
-- Idempotente.
ALTER TABLE documentos.certificados ADD COLUMN IF NOT EXISTS plantilla_id bigint REFERENCES documentos.plantillas(id);
CREATE INDEX IF NOT EXISTS certificados_plantilla_idx ON documentos.certificados (plantilla_id) WHERE plantilla_id IS NOT NULL;

INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES ('cert_diseno_nuevo', '0', 'bool', 'certificados', now())
  ON CONFLICT (clave) DO NOTHING;

-- Los idiomas creados en Plantillas pueden tener región (pt-br): el diseño de cada uno vive en documentos.plantillas
ALTER TABLE documentos.plantillas DROP CONSTRAINT IF EXISTS plantillas_idioma_check;
ALTER TABLE documentos.plantillas ADD CONSTRAINT plantillas_idioma_check CHECK (idioma ~ '^[a-z]{2}(-[a-z]{2})?$');

-- Las plantillas de la prueba de doc-1 («Editor nuevo · prueba», ya quitada) no tienen las piezas del certificado:
-- se archivan (borrado suave) para que cada idioma arranque con el diseño de siempre. Solo las que existían antes de doc-2.
UPDATE documentos.plantillas SET deleted_at = now()
 WHERE tipo = 'certificado' AND deleted_at IS NULL AND NOT (contenido::text LIKE '%"tipo": "sistema"%' OR contenido::text LIKE '%"tipo":"sistema"%');
