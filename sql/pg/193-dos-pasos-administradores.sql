-- 193 · Verificación en dos pasos obligatoria para superadministrador y administradores (Carlos, 1-ene-2027; auditoría de
-- seguridad). Solo sube el mínimo: si ya se exige a todo el personal, no se toca. Después se cambia en Configuraciones ›
-- Seguridad. Idempotente.
INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES ('seg_2fa_obligatorio', 'administradores', 'string', 'seguridad', now())
  ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now() WHERE coalesce(sistema.configuracion.valor, '') IN ('', 'ninguno', 'superadmin');
