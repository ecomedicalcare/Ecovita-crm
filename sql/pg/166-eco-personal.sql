-- 166 · eco-12 (Carlos, 26-dic-2026): lo que cada persona cambia de Eco para sí misma: silenciar la voz, ocultar el globito y dónde
-- ve la esfera en cada equipo ({"celular": "oculto"}; lo que falta sigue a la clínica). Vale solo si la clínica lo permite.
-- Los ajustes de la clínica van en sistema.configuracion (eco_aspecto). Idempotente.
ALTER TABLE sistema.eco_avisos ADD COLUMN IF NOT EXISTS sin_voz boolean NOT NULL DEFAULT false;
ALTER TABLE sistema.eco_avisos ADD COLUMN IF NOT EXISTS sin_globo boolean NOT NULL DEFAULT false;
ALTER TABLE sistema.eco_avisos ADD COLUMN IF NOT EXISTS sitio jsonb NOT NULL DEFAULT '{}'::jsonb;
