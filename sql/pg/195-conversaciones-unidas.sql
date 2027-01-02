-- 195 · Comunicación, ronda 3 (Carlos, 1-ene-2027): todo en el mismo hilo. Idempotente.
-- Las conversaciones con el mismo `grupo` son de la misma persona, porque alguien de la clínica lo confirmó. Una por canal, así
-- siempre se sabe por dónde se contesta. El número sale de una secuencia y nunca se reutiliza: separar una no la mezcla después con otra
CREATE SEQUENCE IF NOT EXISTS sistema.conversacion_grupo_seq;
ALTER TABLE sistema.conversaciones ADD COLUMN IF NOT EXISTS grupo bigint;
CREATE UNIQUE INDEX IF NOT EXISTS conversaciones_grupo_canal_key ON sistema.conversaciones (grupo, canal) WHERE grupo IS NOT NULL;
-- Los avisos de los últimos 90 días se buscan cada vez que se abre una conversación
CREATE INDEX IF NOT EXISTS notificaciones_log_fecha_idx ON sistema.notificaciones_log (fecha_envio DESC) WHERE deleted_at IS NULL;
