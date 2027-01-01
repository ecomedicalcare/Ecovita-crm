-- 189 · Comunicación, ronda 1 (Carlos, 1-ene-2027): la recepcionista también contesta por Messenger. Idempotente.
-- En Messenger, `contacto` es el id que Meta le da a la persona para esa página; no es su teléfono
ALTER TABLE sistema.conversaciones DROP CONSTRAINT IF EXISTS conversaciones_canal_check;
ALTER TABLE sistema.conversaciones ADD CONSTRAINT conversaciones_canal_check CHECK (canal IN ('whatsapp', 'instagram', 'messenger'));
