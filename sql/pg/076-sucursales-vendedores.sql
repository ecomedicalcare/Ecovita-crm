-- 076 · fac-1 (docs/plan-facturacion-sucursales.md, Carlos 27-nov-2026): sucursales, tipos de vendedor (catálogo editable) y
-- vendedores. Cada factura guarda quién la vendió y en qué sucursal (con el nombre del momento, para el impreso). Una sola
-- secuencia NCF para toda la empresa (decisión de Carlos): la sucursal no cambia el NCF. El vendedor se podrá enlazar con
-- el empleado de Nómina (empleado_id) cuando exista. Idempotente.

CREATE TABLE IF NOT EXISTS finanzas.sucursales (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo          text,
  nombre          text        NOT NULL,
  direccion       text,
  telefono        text,
  correo          text,
  almacen_id      bigint REFERENCES inventario.almacenes (id) ON DELETE SET NULL,
  centro_costo_id bigint REFERENCES contabilidad.centros_costo (id) ON DELETE SET NULL,
  principal       boolean     NOT NULL DEFAULT false,
  activo          boolean     NOT NULL DEFAULT true,
  orden           integer     NOT NULL DEFAULT 0,
  creado_por      bigint,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  deleted_by      bigint
);
CREATE UNIQUE INDEX IF NOT EXISTS sucursales_nombre_uq ON finanzas.sucursales (lower(nombre)) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS sucursales_principal_uq ON finanzas.sucursales (principal) WHERE principal AND deleted_at IS NULL;
INSERT INTO finanzas.sucursales (nombre, principal, orden)
SELECT 'Sucursal principal', true, 0 WHERE NOT EXISTS (SELECT 1 FROM finanzas.sucursales WHERE deleted_at IS NULL);

CREATE TABLE IF NOT EXISTS finanzas.tipos_vendedor (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre     text        NOT NULL,
  activo     boolean     NOT NULL DEFAULT true,
  orden      integer     NOT NULL DEFAULT 0,
  creado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  deleted_by bigint
);
CREATE UNIQUE INDEX IF NOT EXISTS tipos_vendedor_nombre_uq ON finanzas.tipos_vendedor (lower(nombre)) WHERE deleted_at IS NULL;
INSERT INTO finanzas.tipos_vendedor (nombre, orden)
SELECT v.n, v.o FROM (VALUES ('Cajero', 1), ('Recepción', 2), ('Médico', 3), ('Promotor', 4), ('Vendedor externo', 5)) AS v(n, o)
WHERE NOT EXISTS (SELECT 1 FROM finanzas.tipos_vendedor x WHERE lower(x.nombre) = lower(v.n) AND x.deleted_at IS NULL);

-- Un vendedor es un usuario del CRM (lo normal) o una persona sin acceso (promotor o vendedor externo).
CREATE TABLE IF NOT EXISTS finanzas.vendedores (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id      bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  nombre          text        NOT NULL,
  tipo_id         bigint REFERENCES finanzas.tipos_vendedor (id) ON DELETE SET NULL,
  sucursal_id     bigint REFERENCES finanzas.sucursales (id) ON DELETE SET NULL,
  empleado_id     bigint,
  activo          boolean     NOT NULL DEFAULT true,
  creado_por      bigint,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  deleted_by      bigint
);
CREATE UNIQUE INDEX IF NOT EXISTS vendedores_usuario_uq ON finanzas.vendedores (usuario_id) WHERE usuario_id IS NOT NULL AND deleted_at IS NULL;

ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS vendedor_id     bigint REFERENCES finanzas.vendedores (id) ON DELETE SET NULL;
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS vendedor_nombre text;
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS vendedor_tipo   text;
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS sucursal_id     bigint REFERENCES finanzas.sucursales (id) ON DELETE SET NULL;
ALTER TABLE ventas.documentos ADD COLUMN IF NOT EXISTS sucursal_nombre text;
CREATE INDEX IF NOT EXISTS documentos_vendedor_idx ON ventas.documentos (vendedor_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS documentos_sucursal_idx ON ventas.documentos (sucursal_id) WHERE deleted_at IS NULL;
