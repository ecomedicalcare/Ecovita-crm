-- 097 · lim-2 (Carlos, 9-dic-2026, docs/plan-ecognia-limpio.md): Ecognia no tiene relación con el sistema anterior, así
-- que el permiso «Compatibilidad PHP» (versión de PHP, avisos y errores del servidor viejo) se quita del catálogo, de cada
-- usuario y de las plantillas por rol. El menú y la API ya no lo usan.
DELETE FROM seguridad.usuario_permisos WHERE permiso = 'puede_ver_compatibilidad_php';
DELETE FROM seguridad.rol_permisos WHERE permiso = 'puede_ver_compatibilidad_php';
