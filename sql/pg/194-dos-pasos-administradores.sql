-- 194 · Verificación en dos pasos (Carlos, 1-ene-2027; auditoría de seguridad): «Aviso de 7 días y módulos delicados».
-- Los administradores tienen 7 días para activarla y después se les pide al entrar; al resto, solo en los módulos delicados
-- (packages/shared/src/modulos-delicados.ts). Solo sube el mínimo: si ya se exige a todo el personal, no se toca. Idempotente.
INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES ('seg_2fa_obligatorio', 'administradores', 'string', 'seguridad', now())
  ON CONFLICT (clave) DO UPDATE SET valor = excluded.valor, actualizado_en = now() WHERE coalesce(sistema.configuracion.valor, '') IN ('', 'ninguno', 'superadmin');

-- Hasta cuándo puede seguir sin activarla: las cuentas que ya existen, 7 días desde hoy; las nuevas, 7 desde que se crean.
ALTER TABLE seguridad.usuarios ADD COLUMN IF NOT EXISTS dosfa_plazo timestamptz NOT NULL DEFAULT (now() + interval '7 days');

-- Cuándo puso esta sesión su segundo paso (código, código de respaldo o llave). Una fila por sesión (familia).
CREATE TABLE IF NOT EXISTS seguridad.sesion_dos_pasos (
  familia    uuid PRIMARY KEY,
  usuario_id bigint NOT NULL REFERENCES seguridad.usuarios(id) ON DELETE CASCADE,
  puesto_en  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sesion_dos_pasos_usuario_idx ON seguridad.sesion_dos_pasos (usuario_id);
