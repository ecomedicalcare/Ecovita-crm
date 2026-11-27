-- ag-2 (docs/auditoria/agenda-2-cierre.md, decisiones de Carlos 27-nov): el cierre de Ventas es el que manda.
-- * Estados nuevos del turno:
--   - «por_aprobar»: la diferencia pasó la tolerancia; un supervisor la aprueba (§4.8);
--   - «revision»: reabierto para corregir; NO recibe cobros nuevos (H5) y solo se vuelve a cerrar.
-- * Quién aprobó, y quién recibió el dinero (firma con su sesión y contraseña, §4.1).
-- * caja_chica_id: la caja física del turno (§4.1, se usa en la ronda siguiente). Un turno abierto por caja física.
-- * Caja obligatoria por defecto para cobrar (decisión 2).
ALTER TABLE ventas.caja_sesiones DROP CONSTRAINT IF EXISTS caja_sesiones_estado_check;
ALTER TABLE ventas.caja_sesiones ADD CONSTRAINT caja_sesiones_estado_check CHECK (estado IN ('abierta', 'por_aprobar', 'revision', 'cerrada'));
ALTER TABLE ventas.caja_sesiones ADD COLUMN IF NOT EXISTS aprobada_por bigint REFERENCES seguridad.usuarios (id);
ALTER TABLE ventas.caja_sesiones ADD COLUMN IF NOT EXISTS aprobada_en timestamptz;
ALTER TABLE ventas.caja_sesiones ADD COLUMN IF NOT EXISTS motivo_aprobacion text;
ALTER TABLE ventas.caja_sesiones ADD COLUMN IF NOT EXISTS recibido_por bigint REFERENCES seguridad.usuarios (id);
ALTER TABLE ventas.caja_sesiones ADD COLUMN IF NOT EXISTS recibido_en timestamptz;
ALTER TABLE ventas.caja_sesiones ADD COLUMN IF NOT EXISTS caja_chica_id bigint REFERENCES contabilidad.caja_chica (id);
CREATE UNIQUE INDEX IF NOT EXISTS caja_una_por_caja ON ventas.caja_sesiones (caja_chica_id) WHERE estado = 'abierta' AND caja_chica_id IS NOT NULL;
INSERT INTO sistema.configuracion (clave, valor, tipo, categoria, actualizado_en) VALUES ('caja_obligatoria', '1', 'bool', 'finanzas', now())
  ON CONFLICT (clave) DO NOTHING;
