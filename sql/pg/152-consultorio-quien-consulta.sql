-- 152 · fcu-2: la consulta se escribe solo en el Consultorio (se retira la de 3 pasos de Historia clínica). Quien hoy
-- registra consultas en Historia (crear o editar historia clínica) recibe los dos permisos del Consultorio, para que nadie
-- pierda lo que ya podía hacer. Cada consulta sigue siendo de su médico o de quien la abrió. Idempotente.
INSERT INTO seguridad.usuario_permisos (usuario_id, permiso)
SELECT DISTINCT h.usuario_id, x.permiso
  FROM seguridad.usuario_permisos h
 CROSS JOIN (VALUES ('puede_ver_consultorio'), ('puede_atender_consultorio')) AS x (permiso)
 WHERE h.permiso IN ('puede_crear_historia_clinica', 'puede_editar_historia_clinica')
ON CONFLICT DO NOTHING;
