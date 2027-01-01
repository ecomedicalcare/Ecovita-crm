-- 192 · Papelera general, ronda pap-3 (Carlos, 1-ene-2027): «que vuelva como estaba». Al enviar una cuenta o un ítem a la
-- papelera se apaga, y al restaurarlo volvía siempre encendido. Aquí se guarda cómo estaba. Lo que ya estaba en la papelera
-- no lo tiene anotado (NULL) y vuelve activo, como hasta hoy. La 191 es de la auditoría de seguridad. Idempotente.
ALTER TABLE seguridad.usuarios ADD COLUMN IF NOT EXISTS activo_antes boolean;
ALTER TABLE finanzas.items ADD COLUMN IF NOT EXISTS estatus_antes text;
