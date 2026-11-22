-- 038 · Inventario médico, ronda 4: insumos por estudio y consumo automático desde la Agenda (M3; I4 decidida por Carlos:
-- la lista de insumos de cada estudio se define en Inventario y se descuenta al completar la cita).
-- inventario.insumos_estudio: qué consume cada estudio (servicio de Ítems), cuánto y de qué almacén (si no se dice, el del
-- área del estudio o el central). inventario.consumos_cita: la salida que hizo cada cita (una vez; al reabrir la cita se
-- devuelve y queda anotado). Idempotente.
CREATE TABLE IF NOT EXISTS inventario.insumos_estudio (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  item_id        bigint NOT NULL REFERENCES finanzas.items (id),
  articulo_id    bigint NOT NULL REFERENCES inventario.articulos (id),
  cantidad       numeric(14,2) NOT NULL CHECK (cantidad > 0),
  almacen_id     bigint REFERENCES inventario.almacenes (id),
  creado_por     bigint,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS insumos_estudio_uq ON inventario.insumos_estudio (item_id, articulo_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS insumos_estudio_articulo_idx ON inventario.insumos_estudio (articulo_id);
DROP TRIGGER IF EXISTS insumos_estudio_tocar ON inventario.insumos_estudio;
CREATE TRIGGER insumos_estudio_tocar BEFORE UPDATE ON inventario.insumos_estudio FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

CREATE TABLE IF NOT EXISTS inventario.consumos_cita (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cita_id       bigint NOT NULL,
  documentos    text[] NOT NULL DEFAULT '{}',
  faltantes     jsonb NOT NULL DEFAULT '[]'::jsonb,
  creado_por    bigint,
  creado_en     timestamptz NOT NULL DEFAULT now(),
  devuelto_en   timestamptz,
  devuelto_docs text[] NOT NULL DEFAULT '{}'
);
CREATE UNIQUE INDEX IF NOT EXISTS consumos_cita_activo_uq ON inventario.consumos_cita (cita_id) WHERE devuelto_en IS NULL;
