-- 101 · Nómina nom-2 (docs/propuesta-nom2.md, aprobada por Carlos el 13-dic-2026): catálogo de conceptos, novedades de
-- cada quincena, préstamos y avances con su tabla de cuotas y sus movimientos (desembolso por Tesorería, cuotas, abonos).
-- Reglas de ley: art. 201 del Código de Trabajo (solo cinco descuentos), art. 200 (embargo 1/3) y art. 222 (la regalía no
-- descuenta). Sin intereses (D3). Dinero en numeric(18,2); borrado lógico; idempotente.

-- Conceptos: las banderas de los del sistema siguen la ley y no se cambian desde la pantalla.
CREATE TABLE IF NOT EXISTS nomina.conceptos (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clave      text,                                            -- solo los del sistema
  nombre     text NOT NULL,
  tipo       text NOT NULL CHECK (tipo IN ('ingreso', 'descuento')),
  forma      text NOT NULL DEFAULT 'monto' CHECK (forma IN ('monto', 'cantidad')),   -- cantidad × tarifa
  cotiza_tss boolean NOT NULL DEFAULT false,
  grava_isr  boolean NOT NULL DEFAULT false,
  regalia    boolean NOT NULL DEFAULT false,
  -- Para descuentos: en qué numeral del art. 201 cabe (o el embargo del art. 200)
  base_legal text CHECK (base_legal IN ('ley', 'sindical', 'anticipo', 'credito_bancario', 'pension_privada', 'embargo_alimentario')),
  manual     boolean NOT NULL DEFAULT true,                    -- se puede usar en una novedad
  sistema    boolean NOT NULL DEFAULT false,
  activo     boolean NOT NULL DEFAULT true,
  cuenta_id  bigint REFERENCES contabilidad.cuentas(id),
  creado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  CHECK (tipo = 'ingreso' OR base_legal IS NOT NULL),
  CHECK (tipo = 'descuento' OR base_legal IS NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS conceptos_clave_idx ON nomina.conceptos (clave) WHERE clave IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS conceptos_nombre_idx ON nomina.conceptos (lower(nombre)) WHERE deleted_at IS NULL;

INSERT INTO nomina.conceptos (clave, nombre, tipo, forma, cotiza_tss, grava_isr, regalia, base_legal, manual, sistema) VALUES
  ('salario', 'Salario', 'ingreso', 'monto', true, true, true, NULL, false, true),
  ('comision', 'Comisión', 'ingreso', 'monto', true, true, false, NULL, true, false),
  ('vacaciones', 'Vacaciones pagadas', 'ingreso', 'monto', true, true, false, NULL, false, true),
  ('horas_extra_35', 'Horas extra (35 %)', 'ingreso', 'cantidad', false, true, false, NULL, true, true),
  ('horas_extra_100', 'Horas extra (100 %)', 'ingreso', 'cantidad', false, true, false, NULL, true, true),
  ('bono', 'Bono o incentivo', 'ingreso', 'monto', false, true, false, NULL, true, false),
  ('beneficio', 'Beneficio en efectivo', 'ingreso', 'monto', false, true, false, NULL, true, false),
  ('reembolso', 'Reembolso de gastos', 'ingreso', 'monto', false, false, false, NULL, true, false),
  ('afp', 'AFP', 'descuento', 'monto', false, false, false, 'ley', false, true),
  ('sfs', 'SFS', 'descuento', 'monto', false, false, false, 'ley', false, true),
  ('sfs_dependientes', 'SFS de dependientes adicionales', 'descuento', 'monto', false, false, false, 'ley', false, true),
  ('isr', 'ISR', 'descuento', 'monto', false, false, false, 'ley', false, true),
  ('avance', 'Avance', 'descuento', 'monto', false, false, false, 'anticipo', false, true),
  ('cuota_prestamo', 'Cuota de préstamo', 'descuento', 'monto', false, false, false, 'anticipo', false, true),
  ('credito_bancario', 'Crédito bancario con garantía', 'descuento', 'monto', false, false, false, 'credito_bancario', true, false),
  ('cuota_sindical', 'Cuota sindical', 'descuento', 'monto', false, false, false, 'sindical', true, false),
  ('pension_privada', 'Plan de pensión privado', 'descuento', 'monto', false, false, false, 'pension_privada', true, false),
  ('embargo_alimentario', 'Embargo por pensión alimentaria', 'descuento', 'monto', false, false, false, 'embargo_alimentario', true, false)
ON CONFLICT DO NOTHING;

-- Novedades: lo que cambia en una quincena (o se repite entre dos). Quien la registra no la aprueba.
CREATE TABLE IF NOT EXISTS nomina.novedades (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empleado_id    bigint NOT NULL REFERENCES nomina.empleados(id),
  concepto_id    bigint NOT NULL REFERENCES nomina.conceptos(id),
  repeticion     text NOT NULL DEFAULT 'unica' CHECK (repeticion IN ('unica', 'fija')),
  desde          date NOT NULL,                 -- primer día de la quincena (1 o 16)
  hasta          date,                          -- fija: última quincena; null = sin fin
  cantidad       numeric(12,2),
  tarifa         numeric(18,2),
  monto          numeric(18,2) NOT NULL CHECK (monto > 0),
  motivo         text NOT NULL DEFAULT '',
  autorizacion   boolean NOT NULL DEFAULT false, -- cuota sindical: autorización escrita del empleado (art. 201-2)
  orden_menores  boolean NOT NULL DEFAULT false, -- embargo: orden judicial por menores, sin tope de 1/3 (art. 200)
  documento_id   bigint REFERENCES nomina.documentos(id) ON DELETE SET NULL,
  estado         text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobada', 'rechazada')),
  nota_estado    text,
  registrado_por bigint REFERENCES seguridad.usuarios(id),
  registrado_en  timestamptz NOT NULL DEFAULT now(),
  revisado_por   bigint REFERENCES seguridad.usuarios(id),
  revisado_en    timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint REFERENCES seguridad.usuarios(id),
  CHECK (extract(day FROM desde) IN (1, 16)),
  CHECK (hasta IS NULL OR (repeticion = 'fija' AND hasta >= desde))
);
CREATE INDEX IF NOT EXISTS novedades_empleado_idx ON nomina.novedades (empleado_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS novedades_estado_idx ON nomina.novedades (estado, desde) WHERE deleted_at IS NULL;

-- Préstamos y avances. Flujo: registrado → aprobado (otra persona) → activo (desembolsado por Tesorería) → saldado;
-- o rechazado / anulado.
CREATE TABLE IF NOT EXISTS nomina.prestamos (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empleado_id     bigint NOT NULL REFERENCES nomina.empleados(id),
  tipo            text NOT NULL CHECK (tipo IN ('avance', 'prestamo')),
  monto           numeric(18,2) NOT NULL CHECK (monto > 0),
  cuotas          integer NOT NULL CHECK (cuotas BETWEEN 1 AND 120),
  primera         date NOT NULL CHECK (extract(day FROM primera) IN (1, 16)),
  saldo           numeric(18,2) NOT NULL CHECK (saldo >= 0),
  motivo          text NOT NULL DEFAULT '',
  estado          text NOT NULL DEFAULT 'registrado'
                  CHECK (estado IN ('registrado', 'aprobado', 'activo', 'saldado', 'rechazado', 'anulado')),
  nota_estado     text,
  registrado_por  bigint REFERENCES seguridad.usuarios(id),
  registrado_en   timestamptz NOT NULL DEFAULT now(),
  aprobado_por    bigint REFERENCES seguridad.usuarios(id),
  aprobado_en     timestamptz,
  deleted_at      timestamptz,
  CHECK (tipo = 'prestamo' OR cuotas = 1)
);
CREATE INDEX IF NOT EXISTS prestamos_empleado_idx ON nomina.prestamos (empleado_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS prestamos_estado_idx ON nomina.prestamos (estado) WHERE deleted_at IS NULL;

CREATE TABLE IF NOT EXISTS nomina.prestamo_cuotas (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  prestamo_id bigint NOT NULL REFERENCES nomina.prestamos(id) ON DELETE CASCADE,
  numero      integer NOT NULL,
  quincena    date NOT NULL CHECK (extract(day FROM quincena) IN (1, 16)),
  monto       numeric(18,2) NOT NULL CHECK (monto >= 0),
  cobrado     numeric(18,2) NOT NULL DEFAULT 0 CHECK (cobrado >= 0),
  estado      text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'cobrada', 'pausada')),
  CHECK (cobrado <= monto)
);
CREATE UNIQUE INDEX IF NOT EXISTS prestamo_cuotas_uno_idx ON nomina.prestamo_cuotas (prestamo_id, numero);
CREATE INDEX IF NOT EXISTS prestamo_cuotas_quincena_idx ON nomina.prestamo_cuotas (quincena) WHERE estado = 'pendiente';

-- Movimientos del préstamo: el desembolso y los abonos pasan por caja o banco con su asiento; las cuotas los pone la
-- nómina (nom-3). Anular un movimiento con dinero lo devuelve y revierte su asiento.
CREATE TABLE IF NOT EXISTS nomina.prestamo_movimientos (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  prestamo_id bigint NOT NULL REFERENCES nomina.prestamos(id) ON DELETE CASCADE,
  tipo        text NOT NULL CHECK (tipo IN ('desembolso', 'abono', 'cuota', 'anulacion')),
  fecha       date NOT NULL,
  monto       numeric(18,2) NOT NULL CHECK (monto > 0),
  origen_tipo text CHECK (origen_tipo IN ('caja', 'banco')),
  origen_id   bigint,
  asiento_id  bigint REFERENCES contabilidad.asientos(id),
  nota        text NOT NULL DEFAULT '',
  creado_por  bigint REFERENCES seguridad.usuarios(id),
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS prestamo_movimientos_prestamo_idx ON nomina.prestamo_movimientos (prestamo_id);
CREATE UNIQUE INDEX IF NOT EXISTS prestamo_movimientos_desembolso_idx ON nomina.prestamo_movimientos (prestamo_id) WHERE tipo = 'desembolso';
