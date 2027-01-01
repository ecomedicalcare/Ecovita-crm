-- 185 · Plan de mejoras de la IA, ronda 2 (Carlos, 1-ene-2027). Idempotente.
-- Chat de PACS: varias conversaciones por estudio y cada respuesta marcada como útil o no útil.
CREATE TABLE IF NOT EXISTS pacs.ia_conversaciones (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estudio_id     bigint REFERENCES pacs.estudios(id) ON DELETE SET NULL,
  creado_por     bigint REFERENCES seguridad.usuarios(id) ON DELETE SET NULL,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz,
  deleted_by     bigint,
  motivo_borrado text
);
CREATE INDEX IF NOT EXISTS ia_conversaciones_estudio_idx ON pacs.ia_conversaciones (estudio_id);
CREATE INDEX IF NOT EXISTS ia_conversaciones_creado_por_idx ON pacs.ia_conversaciones (creado_por);
ALTER TABLE pacs.ia_mensajes ADD COLUMN IF NOT EXISTS conversacion_id bigint REFERENCES pacs.ia_conversaciones(id) ON DELETE SET NULL;
-- Incompleta: la persona la paró o llegó al largo máximo
ALTER TABLE pacs.ia_mensajes ADD COLUMN IF NOT EXISTS parada boolean NOT NULL DEFAULT false;
-- Con qué pedido llegó la pregunta: tras perder la conexión se sabe si ya se respondió
ALTER TABLE pacs.ia_mensajes ADD COLUMN IF NOT EXISTS pedido text;
-- NULL = sin marcar
ALTER TABLE pacs.ia_mensajes ADD COLUMN IF NOT EXISTS util boolean;
ALTER TABLE pacs.ia_mensajes ADD COLUMN IF NOT EXISTS valorado_por bigint REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS ia_mensajes_conversacion_idx ON pacs.ia_mensajes (conversacion_id, id);
CREATE INDEX IF NOT EXISTS ia_mensajes_valorado_por_idx ON pacs.ia_mensajes (valorado_por);
-- Lo que ya había en cada estudio queda como su primera conversación
DO $$
DECLARE e record; c bigint;
BEGIN
  FOR e IN SELECT estudio_id, min(creado_en) AS desde FROM pacs.ia_mensajes WHERE conversacion_id IS NULL AND deleted_at IS NULL AND estudio_id IS NOT NULL GROUP BY estudio_id LOOP
    INSERT INTO pacs.ia_conversaciones (estudio_id, creado_en) VALUES (e.estudio_id, coalesce(e.desde, now())) RETURNING id INTO c;
    UPDATE pacs.ia_mensajes SET conversacion_id = c WHERE estudio_id = e.estudio_id AND conversacion_id IS NULL AND deleted_at IS NULL;
  END LOOP;
END $$;
