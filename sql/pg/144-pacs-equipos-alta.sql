-- 144 · pacs-d2 (docs/plan-pacs-equipos.md, Carlos 22-dic-2026): alta de equipos de cualquier marca.
-- Configuración › PACS › Equipos muestra la última imagen de cada equipo y los AE Title que mandaron imágenes sin
-- estar dados de alta. Estos índices evitan recorrer todas las imágenes o toda la bandeja. Idempotente.
CREATE INDEX IF NOT EXISTS archivos_equipo_idx ON pacs.archivos (equipo_id, creado_en DESC) WHERE equipo_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS sin_asignar_ae_idx ON pacs.sin_asignar (upper(estacion_ae))
  WHERE resuelta_en IS NULL AND motivo = 'equipo_desconocido';
