-- ag-2c (docs/auditoria/agenda-2-cierre.md, decisión 1 de Carlos): los gastos, depósitos y reposiciones de la caja física
-- mientras tiene un turno abierto quedan en ese turno, y lo esperado al cerrar es fondo + efectivo + entradas − salidas (§4.6).
-- §4.7: con el cierre ciego, el primer conteo del cajero queda guardado y se permite un reconteo.
ALTER TABLE contabilidad.caja_chica_movimientos ADD COLUMN IF NOT EXISTS caja_sesion_id bigint REFERENCES ventas.caja_sesiones (id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS caja_chica_mov_turno_idx ON contabilidad.caja_chica_movimientos (caja_sesion_id) WHERE caja_sesion_id IS NOT NULL;
ALTER TABLE ventas.caja_sesiones ADD COLUMN IF NOT EXISTS primer_contado numeric(14,2);
ALTER TABLE ventas.caja_sesiones ADD COLUMN IF NOT EXISTS reconteos integer NOT NULL DEFAULT 0;
