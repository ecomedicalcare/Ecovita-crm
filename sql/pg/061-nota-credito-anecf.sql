-- flu-2 / H2 + H3 (docs/auditoria/flujo-2-anulaciones.md, fin-5c2): nota de crédito (B04 / E34) y anulación de e-NCF (ANECF).

-- H3: lo acreditado por notas de crédito vigentes en cada factura. Saldo = total − acreditado − pagado.
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS acreditado numeric(14, 2) NOT NULL DEFAULT 0;
-- Nota de crédito: código de modificación de la DGII (1 anula el NCF · 3 corrige montos) y si se devolvió dinero.
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS codigo_modificacion smallint;
ALTER TABLE ventas.documentos DROP CONSTRAINT IF EXISTS documentos_codigo_modificacion_check;
ALTER TABLE ventas.documentos ADD CONSTRAINT documentos_codigo_modificacion_check CHECK (codigo_modificacion IS NULL OR codigo_modificacion BETWEEN 1 AND 5);
CREATE INDEX IF NOT EXISTS documentos_origen_idx ON ventas.documentos (documento_origen_id) WHERE documento_origen_id IS NOT NULL;

-- Línea de la nota: de qué línea de la factura sale y si sus insumos vuelven al inventario (casilla «Devolver al inventario»).
ALTER TABLE ventas.lineas ADD COLUMN IF NOT EXISTS linea_origen_id bigint REFERENCES ventas.lineas(id);
ALTER TABLE ventas.lineas ADD COLUMN IF NOT EXISTS devolver_inventario boolean NOT NULL DEFAULT false;
-- Línea acreditada por monto (descuento o ajuste después de facturar, sin devolver unidades): no cuenta como unidades devueltas.
ALTER TABLE ventas.lineas ADD COLUMN IF NOT EXISTS por_monto boolean NOT NULL DEFAULT false;

-- La devolución de dinero de una nota de crédito es un cobro negativo de la factura (sale del turno abierto).
ALTER TABLE ventas.cobros ADD COLUMN IF NOT EXISTS nota_credito_id bigint REFERENCES ventas.documentos(id);
ALTER TABLE ventas.cobros DROP CONSTRAINT IF EXISTS cobros_monto_check;
ALTER TABLE ventas.cobros ADD CONSTRAINT cobros_monto_check CHECK (monto <> 0);
ALTER TABLE ventas.cobros DROP CONSTRAINT IF EXISTS cobros_devolucion_check;
ALTER TABLE ventas.cobros ADD CONSTRAINT cobros_devolucion_check CHECK ((monto < 0) = (nota_credito_id IS NOT NULL));

-- H2: un e-CF anulado antes de enviarse sale de la cola («anulado») y su e-NCF va a la DGII en un ANECF.
ALTER TABLE finanzas.ecf_envios DROP CONSTRAINT IF EXISTS ecf_envios_estado_check;
ALTER TABLE finanzas.ecf_envios ADD CONSTRAINT ecf_envios_estado_check
  CHECK (estado IN ('pendiente', 'en_proceso', 'aceptado', 'aceptado_condicional', 'rechazado', 'error', 'anulado'));

-- Envío del ANECF por cada rango de e-NCF anulado (serie E). Los de papel (serie B) solo van al 608: anecf_estado NULL.
ALTER TABLE finanzas.ncf_anulados ADD COLUMN IF NOT EXISTS anecf_estado text;
ALTER TABLE finanzas.ncf_anulados DROP CONSTRAINT IF EXISTS ncf_anulados_anecf_estado_check;
ALTER TABLE finanzas.ncf_anulados ADD CONSTRAINT ncf_anulados_anecf_estado_check CHECK (anecf_estado IS NULL OR anecf_estado IN ('pendiente', 'aceptado', 'rechazado', 'error'));
ALTER TABLE finanzas.ncf_anulados ADD COLUMN IF NOT EXISTS anecf_xml text;
ALTER TABLE finanzas.ncf_anulados ADD COLUMN IF NOT EXISTS anecf_mensajes jsonb NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE finanzas.ncf_anulados ADD COLUMN IF NOT EXISTS anecf_intentos integer NOT NULL DEFAULT 0;
ALTER TABLE finanzas.ncf_anulados ADD COLUMN IF NOT EXISTS anecf_proximo timestamptz;
ALTER TABLE finanzas.ncf_anulados ADD COLUMN IF NOT EXISTS anecf_enviado_en timestamptz;
ALTER TABLE finanzas.ncf_anulados ADD COLUMN IF NOT EXISTS anecf_ambiente text;
UPDATE finanzas.ncf_anulados SET anecf_estado = 'pendiente', anecf_proximo = now() WHERE anecf_estado IS NULL AND upper(left(desde_ncf, 1)) = 'E' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ncf_anulados_anecf_idx ON finanzas.ncf_anulados (anecf_proximo) WHERE anecf_estado IN ('pendiente', 'error');
