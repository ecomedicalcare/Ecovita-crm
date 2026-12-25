-- 140 · pl-pacs2 (plan docs/plan-pacs-completo.md §B, aprobado por Carlos el 22-dic-2026): la hoja de imágenes de PACS
-- (el collage con membrete y ficha) con su propio diseño de bloques, tipo 'imagenes_pacs' en documentos.plantillas. Su
-- diseño también guarda con qué empieza cada collage nuevo. «Usar el diseño nuevo» nace APAGADO. Idempotente.
ALTER TABLE documentos.plantillas DROP CONSTRAINT IF EXISTS plantillas_tipo_check;
ALTER TABLE documentos.plantillas ADD CONSTRAINT plantillas_tipo_check
  CHECK (tipo IN ('certificado', 'receta', 'orden', 'medicolegal', 'evaluacion', 'informe_pacs', 'imagenes_pacs', 'correo'));

INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES
  ('pacs_imagenes_diseno_nuevo', '0', 'bool', 'pacs', now())
  ON CONFLICT (clave) DO NOTHING;
