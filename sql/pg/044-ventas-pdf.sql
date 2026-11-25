-- fin-4b: PDF de la factura, validación pública por QR y envío (docs/plan-finanzas.md).
-- token: enlace del QR (validar y descargar sin sesión). codigo_seguridad / fecha_firma: los llena el e-CF (fin-5);
-- mientras sea NCF de papel quedan vacíos y el PDF no los muestra.
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS token text;
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS codigo_seguridad text;
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS fecha_firma timestamptz;
UPDATE ventas.documentos SET token = md5(random()::text || clock_timestamp()::text || id::text) || md5(random()::text) WHERE token IS NULL;
ALTER TABLE ventas.documentos ALTER COLUMN token SET DEFAULT md5(random()::text || clock_timestamp()::text) || md5(random()::text);
CREATE UNIQUE INDEX IF NOT EXISTS ventas_documentos_token ON ventas.documentos (token) WHERE token IS NOT NULL;

CREATE TABLE IF NOT EXISTS ventas.envios (
  id bigserial PRIMARY KEY,
  documento_id bigint NOT NULL REFERENCES ventas.documentos(id),
  canal text NOT NULL CHECK (canal IN ('email', 'whatsapp')),
  destino text NOT NULL,
  ok boolean NOT NULL,
  detalle text,
  creado_por bigint,
  creado_en timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ventas_envios_doc ON ventas.envios (documento_id, creado_en DESC);
