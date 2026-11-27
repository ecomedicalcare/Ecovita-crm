-- fin-9c · Reclamaciones a la ARS por lote (docs/plan-seguros-ars.md, decisión 1 de Carlos: por lote con el detalle de cada
-- paciente). El lote junta los reclamos «por reclamar» de una ARS en un rango de fechas y emite UNA factura a la ARS con su NCF
-- (B01/E31, o B15/E45 si es pública). Su asiento no vuelve a registrar el ingreso (ya se registró al completar cada cita):
-- solo pasa el monto de «ARS por cobrar» a Clientes por cobrar (Carlos, 27-nov).
CREATE TABLE IF NOT EXISTS finanzas.ars_lotes (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero        text NOT NULL,
  ars_id        bigint NOT NULL REFERENCES finanzas.ars(id),
  desde         date NOT NULL,
  hasta         date NOT NULL CHECK (hasta >= desde),
  documento_id  bigint REFERENCES ventas.documentos(id),
  reclamos      integer NOT NULL DEFAULT 0,
  monto         numeric(14, 2) NOT NULL DEFAULT 0,
  estado        text NOT NULL DEFAULT 'emitido' CHECK (estado IN ('emitido', 'enviado', 'pagado', 'anulado')),
  enviado_en    timestamptz,
  notas         text,
  creado_por    bigint,
  creado_en     timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ars_lotes_numero_uq ON finanzas.ars_lotes (numero);
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ars_reclamos_lote_fk') THEN
  ALTER TABLE finanzas.ars_reclamos ADD CONSTRAINT ars_reclamos_lote_fk FOREIGN KEY (lote_id) REFERENCES finanzas.ars_lotes(id);
END IF; END $$;
