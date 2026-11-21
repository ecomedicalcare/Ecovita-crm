-- 035 · Inventario médico, ronda 2 (docs/modulos/inventario.md, decisiones I1 e I2 aprobadas por Carlos el 21-nov-2026).
-- M4: almacenes (el central y uno por área del CRM) y transferencias entre ellos (TRF-).
-- M1/E1: existencias por lote y almacén, con su vencimiento; las salidas toman primero lo que vence antes (FEFO).
-- E6: la existencia del artículo (stock_actual), su lote y su vencimiento más próximo salen de los lotes con un disparador.
-- Los artículos que ya tenían existencias pasan como un lote en el almacén central (inventario.sembrar_lotes).
-- Idempotente; no borra ni cambia datos del CRM.
CREATE TABLE IF NOT EXISTS inventario.almacenes (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre     text NOT NULL,
  tipo       text NOT NULL DEFAULT 'area' CHECK (tipo IN ('central', 'area')),
  area       text,
  activo     boolean NOT NULL DEFAULT true,
  orden      integer NOT NULL DEFAULT 0,
  creado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS almacenes_nombre_uq ON inventario.almacenes (lower(nombre)) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS almacenes_central_uq ON inventario.almacenes (tipo) WHERE tipo = 'central' AND deleted_at IS NULL;
INSERT INTO inventario.almacenes (nombre, tipo, area, orden)
SELECT 'Almacén central', 'central', 'Almacén general', 0
WHERE NOT EXISTS (SELECT 1 FROM inventario.almacenes WHERE tipo = 'central' AND deleted_at IS NULL);
INSERT INTO inventario.almacenes (nombre, area, orden)
SELECT v.a, v.a, v.o FROM (VALUES ('Recepción', 1), ('Sonografía', 2), ('Rayos X', 3), ('Mamografía', 4), ('Tomografía', 5), ('Resonancia', 6),
  ('Densitometría', 7), ('Fluoroscopía', 8), ('Laboratorio', 9), ('Consultorios', 10), ('Observación / Emergencia', 11), ('Cocina', 12), ('Limpieza', 13),
  ('Administración', 14), ('Mantenimiento', 15)) AS v(a, o)
WHERE NOT EXISTS (SELECT 1 FROM inventario.almacenes x WHERE lower(x.nombre) = lower(v.a) AND x.deleted_at IS NULL);

CREATE TABLE IF NOT EXISTS inventario.lotes (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  articulo_id    bigint NOT NULL REFERENCES inventario.articulos(id) ON DELETE CASCADE,
  almacen_id     bigint NOT NULL REFERENCES inventario.almacenes(id),
  lote           text NOT NULL DEFAULT '',
  vencimiento    date,
  cantidad       numeric(12,2) NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  costo_unitario numeric(14,4) NOT NULL DEFAULT 0,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS lotes_uq ON inventario.lotes (articulo_id, almacen_id, lote, (coalesce(vencimiento, '9999-12-31'::date)));
CREATE INDEX IF NOT EXISTS lotes_fefo_idx ON inventario.lotes (articulo_id, almacen_id, vencimiento) WHERE cantidad > 0;
CREATE INDEX IF NOT EXISTS lotes_vence_idx ON inventario.lotes (vencimiento) WHERE cantidad > 0;

ALTER TABLE inventario.movimientos ADD COLUMN IF NOT EXISTS almacen_id bigint REFERENCES inventario.almacenes(id);
ALTER TABLE inventario.movimientos ADD COLUMN IF NOT EXISTS almacen_destino_id bigint REFERENCES inventario.almacenes(id);
ALTER TABLE inventario.movimientos ADD COLUMN IF NOT EXISTS lote_id bigint REFERENCES inventario.lotes(id) ON DELETE SET NULL;
ALTER TABLE inventario.documentos ADD COLUMN IF NOT EXISTS almacen_id bigint REFERENCES inventario.almacenes(id);
ALTER TABLE inventario.documentos ADD COLUMN IF NOT EXISTS almacen_destino_id bigint REFERENCES inventario.almacenes(id);
CREATE INDEX IF NOT EXISTS movimientos_almacen_idx ON inventario.movimientos (almacen_id);
CREATE INDEX IF NOT EXISTS movimientos_lote_idx ON inventario.movimientos (lote_id);

-- E6: el artículo refleja sus lotes (total, lote y vencimiento más próximos con existencias)
CREATE OR REPLACE FUNCTION inventario.sync_articulo() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE aid bigint := coalesce(NEW.articulo_id, OLD.articulo_id);
BEGIN
  UPDATE inventario.articulos a SET stock_actual = x.total, fecha_vencimiento = x.fv, lote = coalesce(nullif(x.lote, ''), CASE WHEN x.total > 0 THEN a.lote END),
         valor_total = round(x.total * coalesce(a.costo_unitario, 0), 2)
    FROM (SELECT coalesce(sum(l.cantidad), 0) AS total,
                 (SELECT l2.vencimiento FROM inventario.lotes l2 WHERE l2.articulo_id = aid AND l2.cantidad > 0 ORDER BY l2.vencimiento NULLS LAST, l2.id LIMIT 1) AS fv,
                 (SELECT l2.lote FROM inventario.lotes l2 WHERE l2.articulo_id = aid AND l2.cantidad > 0 ORDER BY l2.vencimiento NULLS LAST, l2.id LIMIT 1) AS lote
            FROM inventario.lotes l WHERE l.articulo_id = aid) x
   WHERE a.id = aid;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS lotes_sync ON inventario.lotes;
CREATE TRIGGER lotes_sync AFTER INSERT OR UPDATE OR DELETE ON inventario.lotes FOR EACH ROW EXECUTE FUNCTION inventario.sync_articulo();

-- Lo que ya había (CRM o inventario-1) pasa como un lote en el almacén central. Con NULL, todos los artículos.
CREATE OR REPLACE FUNCTION inventario.sembrar_lotes(aid bigint) RETURNS integer LANGUAGE sql AS $$
  WITH c AS (SELECT id FROM inventario.almacenes WHERE tipo = 'central' AND deleted_at IS NULL LIMIT 1),
  ins AS (
    INSERT INTO inventario.lotes (articulo_id, almacen_id, lote, vencimiento, cantidad, costo_unitario)
    SELECT a.id, c.id, coalesce(a.lote, ''), a.fecha_vencimiento, a.stock_actual, coalesce(a.costo_unitario, 0)
      FROM inventario.articulos a, c
     WHERE (aid IS NULL OR a.id = aid) AND a.deleted_at IS NULL AND coalesce(a.stock_actual, 0) > 0
       AND NOT EXISTS (SELECT 1 FROM inventario.lotes l WHERE l.articulo_id = a.id)
    ON CONFLICT DO NOTHING RETURNING 1)
  SELECT count(*)::int FROM ins;
$$;
SELECT inventario.sembrar_lotes(NULL);
