-- 049 · Finanzas, ronda fin-7d1 (docs/plan-finanzas.md): conciliación bancaria. Se importa el extracto del banco (CSV),
-- cada línea se empareja con un movimiento del libro (automático por monto y fecha, o a mano), lo que falta se registra
-- desde la línea (comisiones, intereses) y al cerrar los movimientos quedan conciliados. Idempotente.
CREATE TABLE IF NOT EXISTS contabilidad.conciliaciones (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  banco_id       bigint NOT NULL,
  desde          date,
  hasta          date NOT NULL,
  saldo_extracto numeric(14,2) NOT NULL DEFAULT 0,
  estado         text NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'cerrada')),
  archivo        text,
  notas          text,
  saldo_libros   numeric(14,2),
  diferencia     numeric(14,2),
  creado_por     bigint,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  cerrada_por    bigint,
  cerrada_en     timestamptz,
  deleted_at     timestamptz
);
CREATE INDEX IF NOT EXISTS conciliaciones_banco_idx ON contabilidad.conciliaciones (banco_id, hasta DESC) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS contabilidad.extracto_lineas (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conciliacion_id bigint NOT NULL REFERENCES contabilidad.conciliaciones (id) ON DELETE CASCADE,
  orden           integer NOT NULL DEFAULT 0,
  fecha           date NOT NULL,
  descripcion     text,
  referencia      text,
  monto           numeric(14,2) NOT NULL,
  movimiento_id   bigint,
  estado          text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'emparejada', 'creada', 'ignorada')),
  auto            boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS extracto_lineas_conc_idx ON contabilidad.extracto_lineas (conciliacion_id, orden);
CREATE UNIQUE INDEX IF NOT EXISTS extracto_lineas_mov_uq ON contabilidad.extracto_lineas (conciliacion_id, movimiento_id) WHERE movimiento_id IS NOT NULL;

ALTER TABLE contabilidad.banco_movimientos ADD COLUMN IF NOT EXISTS conciliacion_id bigint;
