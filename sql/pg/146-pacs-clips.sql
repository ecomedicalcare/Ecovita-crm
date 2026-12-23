-- 146 · pacs-d3b (D5, Carlos 22-dic-2026: «sigue»): los clips del ecógrafo llegan también como video MP4, que el puente
-- arma con sus cuadros. La imagen del archivo es su primer cuadro (miniatura, collage, PDF) y el video va aparte.
-- Idempotente.
ALTER TABLE pacs.archivos ADD COLUMN IF NOT EXISTS video_ruta text;
ALTER TABLE pacs.archivos ADD COLUMN IF NOT EXISTS video_bytes integer;
ALTER TABLE pacs.sin_asignar ADD COLUMN IF NOT EXISTS video_ruta text;
ALTER TABLE pacs.sin_asignar ADD COLUMN IF NOT EXISTS video_bytes integer;
