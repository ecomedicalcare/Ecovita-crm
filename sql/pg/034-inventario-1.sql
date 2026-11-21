-- 034 · Inventario médico, ronda 1 (docs/modulos/inventario.md, aprobado por Carlos el 21-nov-2026).
-- E2: numeración ENT-/SAL-/AJU- y códigos por categoría con una secuencia con candado (no «MAX + 1»).
-- E12: costo con 4 decimales internos (se muestran 2). E7: las firmas van solo en el comprobante.
-- Valores por defecto para lo que el CRM daba por hecho. Idempotente; no borra ni cambia datos del CRM.
ALTER TABLE inventario.articulos ALTER COLUMN costo_unitario TYPE numeric(14,4);
ALTER TABLE inventario.movimientos ALTER COLUMN costo_unitario TYPE numeric(14,4);
ALTER TABLE inventario.articulos ALTER COLUMN stock_minimo SET DEFAULT 0;
ALTER TABLE inventario.articulos ALTER COLUMN stock_inicial SET DEFAULT 0;
ALTER TABLE inventario.articulos ALTER COLUMN entradas_total SET DEFAULT 0;
ALTER TABLE inventario.articulos ALTER COLUMN salidas_total SET DEFAULT 0;
ALTER TABLE inventario.articulos ALTER COLUMN stock_actual SET DEFAULT 0;
ALTER TABLE inventario.articulos ALTER COLUMN costo_unitario SET DEFAULT 0;
ALTER TABLE inventario.articulos ALTER COLUMN valor_total SET DEFAULT 0;
ALTER TABLE inventario.articulos ALTER COLUMN estatus SET DEFAULT 'activo';
ALTER TABLE inventario.articulos ALTER COLUMN unidad SET DEFAULT 'unidad';
ALTER TABLE inventario.articulos ALTER COLUMN creado_en SET DEFAULT now();
ALTER TABLE inventario.documentos ALTER COLUMN creado_en SET DEFAULT now();
ALTER TABLE inventario.movimientos ALTER COLUMN creado_en SET DEFAULT now();

CREATE TABLE IF NOT EXISTS inventario.secuencias (
  prefijo text NOT NULL,
  anio    integer NOT NULL DEFAULT 0,
  ultimo  integer NOT NULL DEFAULT 0,
  PRIMARY KEY (prefijo, anio)
);
CREATE UNIQUE INDEX IF NOT EXISTS documentos_numero_uq ON inventario.documentos (numero) WHERE numero IS NOT NULL;
CREATE INDEX IF NOT EXISTS movimientos_creado_en_idx ON inventario.movimientos (creado_en DESC);
CREATE INDEX IF NOT EXISTS movimientos_grupo_idx ON inventario.movimientos (grupo);
CREATE INDEX IF NOT EXISTS articulos_codigo_idx ON inventario.articulos (upper(codigo)) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS articulos_barras_idx ON inventario.articulos (codigo_barras) WHERE codigo_barras IS NOT NULL;
