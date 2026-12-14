-- 102 · Nómina nom-3 (docs/propuesta-nom3.md, aprobada por Carlos el 13-dic-2026, D1–D8): cálculo de la quincena.
-- Una fila por quincena, un recibo por empleado y cada línea con su explicación y su origen (novedad o cuota).
-- Calcula quien prepara la nómina; aprueba otra persona; reabrir solo antes del pago (nom-4) y con nota (D5).
-- Dinero en numeric(18,2); idempotente.

CREATE TABLE IF NOT EXISTS nomina.periodos (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  quincena       date NOT NULL UNIQUE CHECK (extract(day FROM quincena) IN (1, 16)),
  estado         text NOT NULL DEFAULT 'calculada' CHECK (estado IN ('calculada', 'aprobada', 'pagada')),
  empleados      integer NOT NULL DEFAULT 0,
  bruto          numeric(18,2) NOT NULL DEFAULT 0,
  descuentos     numeric(18,2) NOT NULL DEFAULT 0,
  neto           numeric(18,2) NOT NULL DEFAULT 0,
  costo          numeric(18,2) NOT NULL DEFAULT 0,   -- aportes del empleador e INFOTEP
  firma          text NOT NULL DEFAULT '',          -- huella del cálculo: aprobar exige que siga igual
  avisos         jsonb NOT NULL DEFAULT '[]'::jsonb, -- de la quincena (1.ª sin aprobar, novedades pendientes, sin salario)
  calculado_por  bigint REFERENCES seguridad.usuarios(id),
  calculado_en   timestamptz,
  aprobado_por   bigint REFERENCES seguridad.usuarios(id),
  aprobado_en    timestamptz,
  nota           text,                              -- justificación de los avisos que bloquean (D3, D6)
  reabierto_por  bigint REFERENCES seguridad.usuarios(id),
  reabierto_en   timestamptz,
  nota_reabrir   text
);

CREATE TABLE IF NOT EXISTS nomina.recibos (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  periodo_id      bigint NOT NULL REFERENCES nomina.periodos(id) ON DELETE CASCADE,
  empleado_id     bigint NOT NULL REFERENCES nomina.empleados(id),
  salario_mensual numeric(18,2) NOT NULL,
  dias            numeric(5,1),                      -- días laborables pagados si no fue la quincena completa (D1)
  bruto           numeric(18,2) NOT NULL,
  cotizable       numeric(18,2) NOT NULL,
  gravable        numeric(18,2) NOT NULL,
  descuentos      numeric(18,2) NOT NULL,
  neto            numeric(18,2) NOT NULL CHECK (neto >= 0),
  afp             numeric(18,2) NOT NULL DEFAULT 0,
  sfs             numeric(18,2) NOT NULL DEFAULT 0,
  dependientes    numeric(18,2) NOT NULL DEFAULT 0,
  isr             numeric(18,2) NOT NULL DEFAULT 0,
  afp_empleador   numeric(18,2) NOT NULL DEFAULT 0,
  sfs_empleador   numeric(18,2) NOT NULL DEFAULT 0,
  srl             numeric(18,2) NOT NULL DEFAULT 0,
  infotep         numeric(18,2) NOT NULL DEFAULT 0,
  costo           numeric(18,2) NOT NULL DEFAULT 0,
  avisos          jsonb NOT NULL DEFAULT '[]'::jsonb,
  UNIQUE (periodo_id, empleado_id)
);
CREATE INDEX IF NOT EXISTS recibos_empleado_idx ON nomina.recibos (empleado_id);

CREATE TABLE IF NOT EXISTS nomina.recibo_lineas (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  recibo_id     bigint NOT NULL REFERENCES nomina.recibos(id) ON DELETE CASCADE,
  orden         integer NOT NULL,
  clave         text NOT NULL,
  nombre        text NOT NULL,
  tipo          text NOT NULL CHECK (tipo IN ('ingreso', 'descuento')),
  monto         numeric(18,2) NOT NULL,
  explica       text NOT NULL DEFAULT '',
  origen_tipo   text CHECK (origen_tipo IN ('novedad', 'cuota')),
  origen_id     bigint,
  origen_numero integer
);
CREATE INDEX IF NOT EXISTS recibo_lineas_recibo_idx ON nomina.recibo_lineas (recibo_id);

-- Al aprobar: la novedad única queda aplicada (ya no se edita), el resto de un descuento que no cupo pasa a la
-- quincena siguiente (D4) y la cuota cobrada deja su movimiento. Reabrir lo deshace por periodo_id.
ALTER TABLE nomina.novedades ADD COLUMN IF NOT EXISTS aplicada_periodo_id bigint REFERENCES nomina.periodos(id);
ALTER TABLE nomina.novedades ADD COLUMN IF NOT EXISTS origen_periodo_id bigint REFERENCES nomina.periodos(id);
ALTER TABLE nomina.prestamo_movimientos ADD COLUMN IF NOT EXISTS periodo_id bigint REFERENCES nomina.periodos(id);
ALTER TABLE nomina.prestamo_movimientos ADD COLUMN IF NOT EXISTS cuota_id bigint REFERENCES nomina.prestamo_cuotas(id);
CREATE INDEX IF NOT EXISTS prestamo_movimientos_periodo_idx ON nomina.prestamo_movimientos (periodo_id) WHERE periodo_id IS NOT NULL;
