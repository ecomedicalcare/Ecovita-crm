-- flu-1 / H11 (docs/auditoria/flujo-1-dinero.md): una factura o un cobro de Ventas tiene como máximo UN asiento vigente.
-- «Contabilizar» ya bloquea la fila (FOR UPDATE); este índice es la red de seguridad si dos lo corren a la vez. Si en la
-- copia ya hubiera duplicados, el índice no se crea (la migración no falla) y se avisa: hay que cancelar el sobrante y
-- volver a correr esta migración.
DO $$
BEGIN
  IF EXISTS (SELECT referencia FROM contabilidad.asientos WHERE estado = 'confirmado' AND deleted_at IS NULL
               AND (referencia LIKE 'venta:%' OR referencia LIKE 'cobro:%') GROUP BY referencia HAVING count(*) > 1) THEN
    RAISE WARNING 'flu-1 / H11: hay facturas o cobros con más de un asiento vigente; no se creó asientos_venta_cobro_uq';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS asientos_venta_cobro_uq ON contabilidad.asientos (referencia)
      WHERE estado = 'confirmado' AND deleted_at IS NULL AND (referencia LIKE 'venta:%' OR referencia LIKE 'cobro:%');
  END IF;
END $$;
