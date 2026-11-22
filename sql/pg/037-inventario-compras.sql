-- 037 · Inventario médico, ronda 3: proveedores y órdenes de compra (docs/modulos/inventario.md, M2 y M5; I3 aprobada).
-- 1) finanzas.contactos: el maestro de contactos del plan de módulos nuevos (§ Maestros). Aquí nace con los proveedores;
--    Compras, Ventas y Tesorería lo reutilizan. Los proveedores escritos a mano en el CRM (artículos y comprobantes) pasan
--    a él una sola vez cada uno, sin importar mayúsculas, tildes ni espacios (E11).
-- 2) compras.ordenes / compras.orden_lineas: borrador → enviada → recibida parcial / total (o cancelada). Recibir crea una
--    entrada de inventario (ENT-) ligada a la orden; lo recibido se acumula por línea.
-- Idempotente; no borra ni cambia datos del CRM (solo agrega proveedor_id).
CREATE SCHEMA IF NOT EXISTS compras;

CREATE TABLE IF NOT EXISTS finanzas.contactos (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo             text NOT NULL DEFAULT 'proveedor' CHECK (tipo IN ('proveedor', 'cliente', 'ambos')),
  nombre           text NOT NULL,
  nombre_comercial text,
  rnc              text,
  telefono         text,
  correo           text,
  direccion        text,
  persona_contacto text,
  dias_credito     integer NOT NULL DEFAULT 0 CHECK (dias_credito BETWEEN 0 AND 365),
  notas            text,
  activo           boolean NOT NULL DEFAULT true,
  creado_por       bigint,
  creado_en        timestamptz NOT NULL DEFAULT now(),
  actualizado_en   timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS contactos_nombre_uq ON finanzas.contactos (lower(sistema.sin_tildes(btrim(nombre)))) WHERE deleted_at IS NULL;
DROP TRIGGER IF EXISTS contactos_tocar ON finanzas.contactos;
CREATE TRIGGER contactos_tocar BEFORE UPDATE ON finanzas.contactos FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

ALTER TABLE inventario.articulos ADD COLUMN IF NOT EXISTS proveedor_id bigint REFERENCES finanzas.contactos (id);
ALTER TABLE inventario.documentos ADD COLUMN IF NOT EXISTS proveedor_id bigint REFERENCES finanzas.contactos (id);
ALTER TABLE inventario.documentos ADD COLUMN IF NOT EXISTS orden_id bigint;
CREATE INDEX IF NOT EXISTS articulos_proveedor_id_idx ON inventario.articulos (proveedor_id);

CREATE TABLE IF NOT EXISTS compras.ordenes (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero           text NOT NULL UNIQUE,
  proveedor_id     bigint NOT NULL REFERENCES finanzas.contactos (id),
  almacen_id       bigint REFERENCES inventario.almacenes (id),
  estado           text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador', 'enviada', 'parcial', 'recibida', 'cancelada')),
  fecha_esperada   date,
  notas            text,
  total            numeric(14,2) NOT NULL DEFAULT 0,
  creado_por       bigint,
  creado_por_nombre text,
  creado_en        timestamptz NOT NULL DEFAULT now(),
  enviada_en       timestamptz,
  cerrada_en       timestamptz,
  motivo_cancelacion text,
  actualizado_en   timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz
);
CREATE INDEX IF NOT EXISTS ordenes_estado_idx ON compras.ordenes (estado, creado_en DESC);
CREATE INDEX IF NOT EXISTS ordenes_proveedor_idx ON compras.ordenes (proveedor_id);
DROP TRIGGER IF EXISTS ordenes_tocar ON compras.ordenes;
CREATE TRIGGER ordenes_tocar BEFORE UPDATE ON compras.ordenes FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS compras.orden_lineas (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  orden_id        bigint NOT NULL REFERENCES compras.ordenes (id) ON DELETE CASCADE,
  articulo_id     bigint NOT NULL REFERENCES inventario.articulos (id),
  cantidad        numeric(14,2) NOT NULL CHECK (cantidad > 0),
  recibida        numeric(14,2) NOT NULL DEFAULT 0 CHECK (recibida >= 0),
  costo_unitario  numeric(14,4) NOT NULL DEFAULT 0 CHECK (costo_unitario >= 0),
  orden           integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS orden_lineas_orden_idx ON compras.orden_lineas (orden_id);
ALTER TABLE inventario.documentos DROP CONSTRAINT IF EXISTS documentos_orden_fk;
ALTER TABLE inventario.documentos ADD CONSTRAINT documentos_orden_fk FOREIGN KEY (orden_id) REFERENCES compras.ordenes (id);

-- Proveedores escritos a mano → contactos (una vez cada uno) y enlace de artículos y comprobantes
INSERT INTO finanzas.contactos (tipo, nombre)
SELECT DISTINCT ON (lower(sistema.sin_tildes(btrim(p)))) 'proveedor', btrim(p)
FROM (SELECT proveedor AS p FROM inventario.articulos WHERE deleted_at IS NULL UNION ALL SELECT proveedor FROM inventario.documentos WHERE deleted_at IS NULL) x
WHERE nullif(btrim(p), '') IS NOT NULL
ON CONFLICT DO NOTHING;
UPDATE inventario.articulos a SET proveedor_id = c.id FROM finanzas.contactos c
WHERE a.proveedor_id IS NULL AND nullif(btrim(a.proveedor), '') IS NOT NULL AND c.deleted_at IS NULL
  AND lower(sistema.sin_tildes(btrim(c.nombre))) = lower(sistema.sin_tildes(btrim(a.proveedor)));
UPDATE inventario.documentos d SET proveedor_id = c.id FROM finanzas.contactos c
WHERE d.proveedor_id IS NULL AND nullif(btrim(d.proveedor), '') IS NOT NULL AND c.deleted_at IS NULL
  AND lower(sistema.sin_tildes(btrim(c.nombre))) = lower(sistema.sin_tildes(btrim(d.proveedor)));
