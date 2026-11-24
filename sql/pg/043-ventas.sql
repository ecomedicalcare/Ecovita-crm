-- 043 · Finanzas, ronda fin-4a (docs/plan-finanzas.md): Ventas desde cero (Carlos, 24-nov-2026: el módulo Facturación del
-- CRM no se migra, ni sus facturas). Documentos (cotización, factura, nota de crédito) con sus líneas y sus cobros; numeración
-- interna por tipo y año; el NCF lo da finanzas.ncf_secuencias (fin-2) al emitir. Idempotente.
CREATE SCHEMA IF NOT EXISTS ventas;

CREATE TABLE IF NOT EXISTS ventas.documentos (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo             text        NOT NULL DEFAULT 'factura' CHECK (tipo IN ('cotizacion', 'factura', 'nota_credito')),
  estado           text        NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador', 'emitida', 'parcial', 'pagada', 'anulada', 'aceptada', 'vencida')),
  numero           text,
  ncf              text,
  ncf_tipo_id      bigint,
  secuencia_id     bigint,
  contacto_id      bigint REFERENCES finanzas.contactos (id),
  paciente_id      bigint,
  cliente_nombre   text        NOT NULL DEFAULT 'Consumidor final',
  cliente_rnc      text,
  cliente_correo   text,
  cliente_telefono text,
  fecha            date        NOT NULL DEFAULT (now() AT TIME ZONE 'America/Santo_Domingo')::date,
  vence            date,
  moneda           text        NOT NULL DEFAULT 'DOP',
  tasa_cambio      numeric(12,4) NOT NULL DEFAULT 1,
  subtotal         numeric(14,2) NOT NULL DEFAULT 0,
  descuento        numeric(14,2) NOT NULL DEFAULT 0,
  impuestos        numeric(14,2) NOT NULL DEFAULT 0,
  total            numeric(14,2) NOT NULL DEFAULT 0,
  pagado           numeric(14,2) NOT NULL DEFAULT 0,
  notas            text,
  origen           text        NOT NULL DEFAULT 'manual',
  cita_id          bigint,
  documento_origen_id bigint REFERENCES ventas.documentos (id),
  emitida_en       timestamptz,
  emitida_por      bigint,
  anulada_en       timestamptz,
  anulada_por      bigint,
  motivo_anulacion text,
  creado_por       bigint,
  creado_en        timestamptz NOT NULL DEFAULT now(),
  actualizado_en   timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz,
  deleted_by       bigint
);
CREATE UNIQUE INDEX IF NOT EXISTS documentos_numero_uq ON ventas.documentos (tipo, numero) WHERE numero IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS documentos_ncf_uq ON ventas.documentos (ncf) WHERE ncf IS NOT NULL;
CREATE INDEX IF NOT EXISTS documentos_lista_idx ON ventas.documentos (tipo, estado, fecha DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS documentos_contacto_idx ON ventas.documentos (contacto_id);
CREATE INDEX IF NOT EXISTS documentos_paciente_idx ON ventas.documentos (paciente_id);
DROP TRIGGER IF EXISTS documentos_tocar ON ventas.documentos;
CREATE TRIGGER documentos_tocar BEFORE UPDATE ON ventas.documentos FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS ventas.lineas (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  documento_id   bigint      NOT NULL REFERENCES ventas.documentos (id) ON DELETE CASCADE,
  orden          integer     NOT NULL DEFAULT 0,
  item_id        bigint,
  descripcion    text        NOT NULL,
  cantidad       numeric(12,2) NOT NULL CHECK (cantidad > 0),
  precio         numeric(14,2) NOT NULL CHECK (precio >= 0),
  descuento_pct  numeric(5,2) NOT NULL DEFAULT 0 CHECK (descuento_pct BETWEEN 0 AND 100),
  impuesto_id    bigint,
  impuesto_tasa  numeric(7,3) NOT NULL DEFAULT 0,
  subtotal       numeric(14,2) NOT NULL DEFAULT 0,
  descuento      numeric(14,2) NOT NULL DEFAULT 0,
  impuesto       numeric(14,2) NOT NULL DEFAULT 0,
  total          numeric(14,2) NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS lineas_documento_idx ON ventas.lineas (documento_id, orden);

CREATE TABLE IF NOT EXISTS ventas.cobros (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  documento_id  bigint      NOT NULL REFERENCES ventas.documentos (id),
  numero        text        NOT NULL,
  fecha         timestamptz NOT NULL DEFAULT now(),
  monto         numeric(14,2) NOT NULL CHECK (monto > 0),
  metodo        text        NOT NULL CHECK (metodo IN ('efectivo', 'tarjeta', 'transferencia', 'cheque', 'seguro', 'otro')),
  referencia    text,
  caja_sesion_id bigint,
  creado_por    bigint,
  anulado_en    timestamptz,
  anulado_por   bigint,
  motivo_anulacion text
);
CREATE UNIQUE INDEX IF NOT EXISTS cobros_numero_uq ON ventas.cobros (numero);
CREATE INDEX IF NOT EXISTS cobros_documento_idx ON ventas.cobros (documento_id);

CREATE TABLE IF NOT EXISTS ventas.numeracion (
  tipo    text    NOT NULL,
  anio    integer NOT NULL,
  ultimo  integer NOT NULL DEFAULT 0,
  PRIMARY KEY (tipo, anio)
);
