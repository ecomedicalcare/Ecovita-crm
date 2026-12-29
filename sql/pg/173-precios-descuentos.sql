-- 173 · Auditoría de la Agenda (Carlos, 29-dic-2026, tarjeta): cobrar un precio distinto al del catálogo o dar descuento en
-- una cita pide «Cambiar precios y descuentos». Para no quitarle de golpe a nadie lo que ya hacía, nace con quien anula
-- facturas o edita ítems (los que ya manejan precios); a los demás se lo da el superadmin en Usuarios. Idempotente.
INSERT INTO seguridad.usuario_permisos (usuario_id, permiso)
SELECT DISTINCT usuario_id, 'puede_cambiar_precios'
  FROM seguridad.usuario_permisos
 WHERE permiso IN ('puede_anular_facturas', 'puede_editar_items')
ON CONFLICT DO NOTHING;
