-- 052 · Finanzas, ronda fin-5c1 (docs/plan-finanzas.md): envío de cada e-CF a la DGII.
-- Al emitir con la facturación electrónica activa, el e-CF se arma, se firma (fecha y código de seguridad quedan fijos
-- para el PDF y el QR) y entra a la cola; se envía (o como resumen RFCE si es consumo < RD$250,000), se guarda el TrackId
-- y se consulta el estado hasta que la DGII lo acepte o lo rechace. El XML firmado se conserva (respaldo fiscal).
-- Idempotente.
CREATE TABLE IF NOT EXISTS finanzas.ecf_envios (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  documento_id     bigint      NOT NULL REFERENCES ventas.documentos (id),
  encf             text        NOT NULL,
  tipo             text        NOT NULL,
  ambiente         text        NOT NULL CHECK (ambiente IN ('pruebas', 'certificacion', 'produccion')),
  estado           text        NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'en_proceso', 'aceptado', 'aceptado_condicional', 'rechazado', 'error')),
  resumen          boolean     NOT NULL DEFAULT false,
  monto_total      numeric(14,2) NOT NULL DEFAULT 0,
  xml              text        NOT NULL,
  xml_resumen      text,
  codigo_seguridad text        NOT NULL,
  fecha_firma      text        NOT NULL,
  track_id         text,
  mensajes         jsonb       NOT NULL DEFAULT '[]',
  intentos         integer     NOT NULL DEFAULT 0,
  proximo_intento  timestamptz NOT NULL DEFAULT now(),
  enviado_en       timestamptz,
  respondido_en    timestamptz,
  creado_por       bigint,
  creado_en        timestamptz NOT NULL DEFAULT now(),
  actualizado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS ecf_envios_documento_uq ON finanzas.ecf_envios (documento_id);
CREATE UNIQUE INDEX IF NOT EXISTS ecf_envios_encf_uq ON finanzas.ecf_envios (encf, ambiente);
CREATE INDEX IF NOT EXISTS ecf_envios_cola_idx ON finanzas.ecf_envios (proximo_intento) WHERE estado IN ('pendiente', 'en_proceso', 'error');
DROP TRIGGER IF EXISTS ecf_envios_tocar ON finanzas.ecf_envios;
CREATE TRIGGER ecf_envios_tocar BEFORE UPDATE ON finanzas.ecf_envios FOR EACH ROW EXECUTE FUNCTION sistema.tocar();
