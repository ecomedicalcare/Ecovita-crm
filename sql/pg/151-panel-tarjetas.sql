-- 151 · con-6 (docs/plan-consultorio.md §4.1, D6 de Carlos): el superadmin decide qué tarjetas del panel ve cada usuario.
--  · panel_perfil: las de cada perfil, una sola vez («Paneles por rol»); sin fila o en null, todas las del perfil;
--  · usuario_panel.otorgadas: las de un usuario, que pisan las de su perfil; null = hereda.
-- Los permisos mandan siempre: una tarjeta otorgada sin su permiso no trae datos. Idempotente.
CREATE TABLE IF NOT EXISTS seguridad.panel_perfil (
  perfil          text PRIMARY KEY CHECK (perfil IN ('general', 'medico', 'contabilidad', 'recepcion', 'enfermeria')),
  otorgadas       jsonb CHECK (otorgadas IS NULL OR jsonb_typeof(otorgadas) = 'array'),
  actualizado_por bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  actualizado_en  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE seguridad.usuario_panel ADD COLUMN IF NOT EXISTS otorgadas jsonb;
