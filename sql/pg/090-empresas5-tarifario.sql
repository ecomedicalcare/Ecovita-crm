-- 090 · Empresas (empresas-5, plan-empresas §7 y §13.2): tarifario de cada empresa y aceptación de cotizaciones.
-- El tarifario da el precio pactado de cada servicio del catálogo (finanzas.items) para la empresa, opcionalmente por tipo
-- de examen, con precios por volumen: varias filas del mismo servicio con distinto «desde» (cantidad mínima de empleados).
-- La cotización vive en Ventas (ventas.documentos tipo 'cotizacion', ligada al contacto de la empresa). En Ventas el estado
-- 'aceptada' ya significa «convertida en factura», así que la aceptación del cliente por el enlace público va en columnas
-- propias (quién, con qué documento, cuándo y desde qué IP). Idempotente.

CREATE TABLE IF NOT EXISTS ocupacional.tarifario (
  id             bigserial PRIMARY KEY,
  empresa_id     bigint NOT NULL REFERENCES ocupacional.empresas(id) ON DELETE CASCADE,
  item_id        bigint NOT NULL REFERENCES finanzas.items(id),
  tipo_examen    text REFERENCES ocupacional.tipos_examen(clave) ON DELETE SET NULL,
  desde          integer NOT NULL DEFAULT 1 CHECK (desde BETWEEN 1 AND 100000),
  precio         numeric(14,2) NOT NULL CHECK (precio >= 0),
  notas          text,
  creado_por     bigint,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz,
  deleted_by     bigint
);
CREATE UNIQUE INDEX IF NOT EXISTS tarifario_uq ON ocupacional.tarifario (empresa_id, item_id, coalesce(tipo_examen, ''), desde) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS tarifario_empresa_idx ON ocupacional.tarifario (empresa_id) WHERE deleted_at IS NULL;

ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS aceptada_en        timestamptz;
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS aceptada_nombre    text;
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS aceptada_documento text;
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS aceptada_ip        text;
