-- dash-4/5/6 · Panel principal de cada usuario (docs/plan-dashboard.md §3). Una fila por usuario, solo si se cambió algo:
--  · vista: el perfil que Gestionar usuario le fija (null = automático según el rol, como includes/dash-perfil.php);
--  · personalizar: si puede ocultar, ordenar y fijar sus tarjetas (además del permiso puede_personalizar_dashboard);
--  · tarjetas: su «Mi panel» (dash-6): orden, ocultas y fijadas, en jsonb.
-- «Restablecer su panel» borra tarjetas (y vista, si se pide). Cada cambio hecho por otro usuario queda en la bitácora.
CREATE TABLE IF NOT EXISTS seguridad.usuario_panel (
  usuario_id     bigint PRIMARY KEY REFERENCES seguridad.usuarios (id) ON DELETE CASCADE,
  vista          text CHECK (vista IS NULL OR vista IN ('general', 'medico', 'contabilidad', 'recepcion', 'enfermeria')),
  personalizar   boolean NOT NULL DEFAULT true,
  tarjetas       jsonb NOT NULL DEFAULT '{}'::jsonb,
  actualizado_por bigint REFERENCES seguridad.usuarios (id),
  actualizado_en timestamptz NOT NULL DEFAULT now()
);
