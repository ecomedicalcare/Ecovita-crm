-- pos-3 (docs/plan-pos.md §3): equipos del POS que pueden cobrar sin internet y los números que se les reservan.
-- Un equipo se activa desde el propio POS por quien tiene «Anular facturas»; recibe un token (aquí solo su hash).
-- Cada equipo recibe por adelantado un bloque de números internos de factura y, en el modo «serie_b» (modelo 4.2 de la
-- DGII), uno de NCF de serie B por tipo. Así nunca choca con la nube ni con otro equipo.

CREATE TABLE IF NOT EXISTS ventas.pos_equipos (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre          text        NOT NULL,
  token_hash      text        NOT NULL UNIQUE,
  estado          text        NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'revocado')),
  ultima_conexion timestamptz,
  creado_por      bigint      REFERENCES seguridad.usuarios (id),
  creado_en       timestamptz NOT NULL DEFAULT now(),
  revocado_por    bigint      REFERENCES seguridad.usuarios (id),
  revocado_en     timestamptz,
  deleted_at      timestamptz
);

CREATE TABLE IF NOT EXISTS ventas.pos_bloques (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  equipo_id   bigint      NOT NULL REFERENCES ventas.pos_equipos (id),
  tipo        text        NOT NULL CHECK (tipo IN ('interno', 'ncf')),
  anio        integer,
  ncf_tipo_id bigint      REFERENCES finanzas.ncf_tipos (id),
  secuencia_id bigint     REFERENCES finanzas.ncf_secuencias (id),
  serie       text,
  desde       bigint      NOT NULL,
  hasta       bigint      NOT NULL CHECK (hasta >= desde),
  usado_hasta bigint,
  vence_el    date,
  estado      text        NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'agotado', 'cerrado')),
  creado_por  bigint      REFERENCES seguridad.usuarios (id),
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS pos_bloques_equipo_idx ON ventas.pos_bloques (equipo_id, estado);

-- Una venta del POS lleva su UUID: un doble toque, un reintento por red o la subida de lo emitido sin conexión nunca
-- crean dos facturas (plan de flujos, P4 / I1).
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS uuid_origen uuid;
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS pos_equipo_id bigint REFERENCES ventas.pos_equipos (id);
CREATE UNIQUE INDEX IF NOT EXISTS documentos_uuid_origen_uq ON ventas.documentos (uuid_origen) WHERE uuid_origen IS NOT NULL;
