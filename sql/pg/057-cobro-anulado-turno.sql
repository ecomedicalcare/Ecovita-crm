-- flu-1 / H8 (docs/auditoria/flujo-1-dinero.md): anular un cobro de un turno de caja ya cerrado no puede cambiar ese turno
-- sin rastro. La anulación queda en el turno abierto de quien anula, como devolución: resta de lo esperado en ese turno.
ALTER TABLE ventas.cobros ADD COLUMN IF NOT EXISTS anulado_caja_sesion_id bigint REFERENCES ventas.caja_sesiones (id);
CREATE INDEX IF NOT EXISTS cobros_anulado_caja_idx ON ventas.cobros (anulado_caja_sesion_id) WHERE anulado_caja_sesion_id IS NOT NULL;
