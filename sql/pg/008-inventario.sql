-- 008 · Inventario: artículos, documentos y movimientos. Generado por tools/pg/generar.py desde la estructura del CRM: no editar a mano.

CREATE TABLE IF NOT EXISTS inventario.articulos (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo            text,
  categoria         text,
  area              text,
  nombre            text,
  descripcion       text,
  unidad            text,
  presentacion      text,
  marca             text,
  stock_minimo      numeric(10,2),
  stock_maximo      numeric(12,2),
  stock_inicial     numeric(10,2),
  entradas_total    numeric(10,2),
  salidas_total     numeric(10,2),
  stock_actual      numeric(10,2),
  ubicacion         text,
  proveedor         text,
  costo_unitario    numeric(12,2),
  valor_total       numeric(14,2),
  ult_entrada       date,
  ult_salida        date,
  estatus           text,
  notas             text,
  creado_por        bigint,
  creado_en         timestamptz,
  actualizado_en    timestamptz,
  deleted_at        timestamptz,
  lote              text,
  fecha_vencimiento date,
  codigo_barras     text,
  deleted_by        bigint,
  motivo_borrado    text,
  legacy_refs       jsonb,
  legacy_id         bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS articulos_creado_por_idx ON inventario.articulos (creado_por);
DROP TRIGGER IF EXISTS articulos_tocar ON inventario.articulos;
CREATE TRIGGER articulos_tocar BEFORE UPDATE ON inventario.articulos FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS inventario.documentos (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero             text,
  tipo               text,
  subtipo            text,
  referencia         text,
  proveedor          text,
  area_destino       text,
  receptor_nombre    text,
  responsable_id     bigint,
  responsable_nombre text,
  notas              text,
  firma_responsable  text,
  firma_receptor     text,
  lineas             integer,
  total_valor        numeric(14,2),
  creado_en          timestamptz,
  deleted_at         timestamptz,
  deleted_by         bigint,
  motivo_borrado     text,
  legacy_refs        jsonb,
  legacy_id          bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS documentos_responsable_id_idx ON inventario.documentos (responsable_id);

CREATE TABLE IF NOT EXISTS inventario.movimientos (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  articulo_id        bigint,
  grupo              text,
  tipo               text,
  subtipo            text,
  cantidad           numeric(10,2),
  motivo             text,
  referencia         text,
  responsable_id     bigint,
  responsable_nombre text,
  receptor_nombre    text,
  firma_responsable  text,
  firma_receptor     text,
  costo_unitario     numeric(12,2),
  notas              text,
  creado_en          timestamptz,
  area_destino       text,
  lote               text,
  vencimiento        date,
  stock_anterior     numeric(12,2),
  stock_resultante   numeric(12,2),
  revierte_id        bigint,
  deleted_at         timestamptz,
  deleted_by         bigint,
  motivo_borrado     text,
  legacy_refs        jsonb,
  legacy_id          bigint UNIQUE
);
CREATE INDEX IF NOT EXISTS movimientos_articulo_id_idx ON inventario.movimientos (articulo_id);
CREATE INDEX IF NOT EXISTS movimientos_responsable_id_idx ON inventario.movimientos (responsable_id);
CREATE INDEX IF NOT EXISTS movimientos_revierte_id_idx ON inventario.movimientos (revierte_id);

-- Llaves foráneas (también las de tablas anteriores que apuntan a las de este archivo)

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'articulos_creado_por_fk') THEN
  ALTER TABLE inventario.articulos ADD CONSTRAINT articulos_creado_por_fk FOREIGN KEY (creado_por) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'documentos_responsable_id_fk') THEN
  ALTER TABLE inventario.documentos ADD CONSTRAINT documentos_responsable_id_fk FOREIGN KEY (responsable_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'movimientos_articulo_id_fk') THEN
  ALTER TABLE inventario.movimientos ADD CONSTRAINT movimientos_articulo_id_fk FOREIGN KEY (articulo_id) REFERENCES inventario.articulos(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'movimientos_responsable_id_fk') THEN
  ALTER TABLE inventario.movimientos ADD CONSTRAINT movimientos_responsable_id_fk FOREIGN KEY (responsable_id) REFERENCES seguridad.usuarios(id) ON DELETE SET NULL;
END IF; END $$;

DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'movimientos_revierte_id_fk') THEN
  ALTER TABLE inventario.movimientos ADD CONSTRAINT movimientos_revierte_id_fk FOREIGN KEY (revierte_id) REFERENCES inventario.movimientos(id) ON DELETE SET NULL;
END IF; END $$;
