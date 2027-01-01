-- 186 · Plan de mejoras de la IA, ronda 3 (Carlos, 1-ene-2027): la bandeja de Conversaciones para un equipo. Idempotente.
-- Desde cuándo espera a alguien de la clínica, si es urgente y las etiquetas con que se filtra
ALTER TABLE sistema.conversaciones ADD COLUMN IF NOT EXISTS espera_desde timestamptz;
ALTER TABLE sistema.conversaciones ADD COLUMN IF NOT EXISTS urgente boolean NOT NULL DEFAULT false;
ALTER TABLE sistema.conversaciones ADD COLUMN IF NOT EXISTS etiquetas text[] NOT NULL DEFAULT '{}';
UPDATE sistema.conversaciones SET espera_desde = coalesce(ultima_entrante_en, ultimo_en) WHERE pendiente AND espera_desde IS NULL;
CREATE INDEX IF NOT EXISTS conversaciones_etiquetas_idx ON sistema.conversaciones USING gin (etiquetas);
-- Cuánto esperó el paciente esta respuesta, en segundos (solo la primera de una persona después de que pidió ayuda)
ALTER TABLE sistema.conversacion_mensajes ADD COLUMN IF NOT EXISTS espera_seg integer;
-- Notas internas: en su propia tabla, para que ninguna consulta de mensajes las pueda mandar ni mostrar al paciente
CREATE TABLE IF NOT EXISTS sistema.conversacion_notas (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversacion_id bigint NOT NULL REFERENCES sistema.conversaciones (id) ON DELETE CASCADE,
  usuario_id      bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  texto           text NOT NULL,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);
ALTER TABLE sistema.conversacion_notas ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
-- Buscar en lo que se dijo sin recorrer toda la tabla
CREATE INDEX IF NOT EXISTS conversacion_mensajes_buscar_idx ON sistema.conversacion_mensajes USING gin (sistema.sin_tildes(texto) gin_trgm_ops);
CREATE INDEX IF NOT EXISTS conversacion_notas_hilo_idx ON sistema.conversacion_notas (conversacion_id, id);
CREATE INDEX IF NOT EXISTS conversacion_notas_usuario_idx ON sistema.conversacion_notas (usuario_id) WHERE usuario_id IS NOT NULL;
-- Sugerir y resumir con la IA de pago, con su propio tope al mes
ALTER TABLE sistema.eco_ia_uso DROP CONSTRAINT IF EXISTS eco_ia_uso_modulo_check;
ALTER TABLE sistema.eco_ia_uso ADD CONSTRAINT eco_ia_uso_modulo_check CHECK (modulo IN ('eco', 'pacs', 'gasto', 'eval', 'chat'));
