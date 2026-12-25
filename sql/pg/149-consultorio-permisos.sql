-- 149 · con-2: el Consultorio nace con dos permisos. Se dan a los usuarios que ya están unidos a la ficha de un médico
-- activo y que ya ven historias clínicas; los demás los recibe quien el superadmin decida, en Usuarios. Idempotente.
INSERT INTO seguridad.usuario_permisos (usuario_id, permiso)
SELECT DISTINCT m.usuario_id, x.permiso
  FROM clinico.medicos m
  JOIN seguridad.usuario_permisos h ON h.usuario_id = m.usuario_id AND h.permiso = 'puede_ver_historia_clinica'
 CROSS JOIN (VALUES ('puede_ver_consultorio'), ('puede_atender_consultorio')) AS x (permiso)
 WHERE m.activo AND m.deleted_at IS NULL AND m.usuario_id IS NOT NULL
ON CONFLICT DO NOTHING;
