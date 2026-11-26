-- pos-4 (docs/plan-pos.md §3): lo que el CRM ve de los equipos sin conexión.
-- Cada equipo informa cuántas ventas tiene sin subir (aviso en la campanita) y la API guarda lo que rechazó al subir
-- («Por revisar» en Ventas › Equipos sin conexión). Un rechazo se marca resuelto cuando esa venta se sube bien.

ALTER TABLE ventas.pos_equipos ADD COLUMN IF NOT EXISTS pendientes integer NOT NULL DEFAULT 0;
ALTER TABLE ventas.pos_equipos ADD COLUMN IF NOT EXISTS pendientes_en timestamptz;

CREATE TABLE IF NOT EXISTS ventas.pos_rechazos (
  uuid           uuid        PRIMARY KEY,
  equipo_id      bigint      NOT NULL REFERENCES ventas.pos_equipos (id),
  numero         text,
  total          numeric(14,2),
  motivo         text        NOT NULL,
  intentos       integer     NOT NULL DEFAULT 1,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  resuelto_en    timestamptz
);
CREATE INDEX IF NOT EXISTS pos_rechazos_abiertos_idx ON ventas.pos_rechazos (equipo_id) WHERE resuelto_en IS NULL;
