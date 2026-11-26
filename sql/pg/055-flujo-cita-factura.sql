-- flu-1 (docs/plan-auditoria-flujos.md): una cita tiene como máximo UNA factura vigente (P1 / I1). Antes solo lo
-- revisaba el código; dos cobros a la vez podían emitir dos. Si en la copia ya hubiera duplicados, el índice no se crea
-- (la migración no falla) y se avisa: hay que anular la sobrante y volver a correr esta migración.
DO $$
BEGIN
  IF EXISTS (SELECT cita_id FROM ventas.documentos WHERE cita_id IS NOT NULL AND tipo = 'factura' AND estado <> 'anulada' AND deleted_at IS NULL
             GROUP BY cita_id HAVING count(*) > 1) THEN
    RAISE WARNING 'flu-1: hay citas con más de una factura vigente; no se creó documentos_cita_factura_uq';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS documentos_cita_factura_uq ON ventas.documentos (cita_id)
      WHERE cita_id IS NOT NULL AND tipo = 'factura' AND estado <> 'anulada' AND deleted_at IS NULL;
  END IF;
END $$;
