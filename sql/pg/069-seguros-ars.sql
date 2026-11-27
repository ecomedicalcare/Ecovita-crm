-- fin-9a · Seguros (ARS) (docs/plan-seguros-ars.md). Catálogo de ARS, seguro del paciente, ARS y cobertura en la cita, y lo
-- que se le reclama a la ARS. `agenda.citas.costo_final` sigue siendo lo que paga el PACIENTE (ya sin la cobertura): así el
-- cobro, el cierre de caja y la factura del paciente no cambian. Lo que cubre la ARS va en `cobertura` y en `ars_reclamos`.

CREATE TABLE IF NOT EXISTS finanzas.ars (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre         text NOT NULL,
  rnc            text,
  publica        boolean NOT NULL DEFAULT false,          -- del Estado (SeNaSa…): su lote va con NCF gubernamental (B15 / E45)
  contacto_id    bigint REFERENCES finanzas.contactos(id), -- para el estado de cuenta y las cuentas por cobrar (fin-9d)
  telefono       text,                                    -- de autorizaciones
  correo         text,
  glosa_asume    text NOT NULL DEFAULT 'clinica' CHECK (glosa_asume IN ('clinica', 'paciente')), -- Carlos: configurable por ARS
  notas          text,
  activa         boolean NOT NULL DEFAULT true,
  creado_por     bigint,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz,
  deleted_by     bigint
);
CREATE UNIQUE INDEX IF NOT EXISTS ars_nombre_uq ON finanzas.ars (lower(nombre)) WHERE deleted_at IS NULL;

-- Lista base de ARS de RD (Carlos: se carga para editarla; el RNC y los contactos los completa la clínica)
INSERT INTO finanzas.ars (nombre, publica)
SELECT x.n, x.p FROM (VALUES ('ARS Humano', false), ('ARS Universal', false), ('ARS Palic Salud', false), ('ARS Mapfre Salud', false),
  ('ARS Futuro', false), ('ARS Monumental', false), ('ARS Renacer', false), ('ARS Reservas', false), ('ARS Yunén', false),
  ('ARS Meta Salud', false), ('ARS Simag', false), ('ARS Asemap', false), ('ARS CMD', false), ('ARS GMA', false),
  ('ARS SeNaSa', true), ('ARS Semma', true), ('ARS Plan Salud Banco Central', true)) AS x(n, p)
WHERE NOT EXISTS (SELECT 1 FROM finanzas.ars a WHERE lower(a.nombre) = lower(x.n) AND a.deleted_at IS NULL);

CREATE TABLE IF NOT EXISTS clinico.paciente_seguros (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  paciente_id     bigint NOT NULL REFERENCES clinico.pacientes(id),
  ars_id          bigint NOT NULL REFERENCES finanzas.ars(id),
  plan            text,
  numero_afiliado text NOT NULL,
  principal       boolean NOT NULL DEFAULT true,
  vence           date,
  creado_por      bigint,
  creado_en       timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS paciente_seguros_uq ON clinico.paciente_seguros (paciente_id, ars_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS paciente_seguros_pac_idx ON clinico.paciente_seguros (paciente_id) WHERE deleted_at IS NULL;

ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS ars_id bigint REFERENCES finanzas.ars(id);
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS ars_afiliado text;
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS ars_autorizacion text;
ALTER TABLE agenda.citas ADD COLUMN IF NOT EXISTS cobertura numeric(14, 2) NOT NULL DEFAULT 0 CHECK (cobertura >= 0);
ALTER TABLE agenda.cita_estudios ADD COLUMN IF NOT EXISTS cobertura numeric(14, 2) NOT NULL DEFAULT 0 CHECK (cobertura >= 0);

-- Lo que debe la ARS por cada cita completada con cobertura (base de las reclamaciones por lote de fin-9c)
CREATE TABLE IF NOT EXISTS finanzas.ars_reclamos (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ars_id         bigint NOT NULL REFERENCES finanzas.ars(id),
  cita_id        bigint NOT NULL REFERENCES agenda.citas(id),
  paciente_id    bigint REFERENCES clinico.pacientes(id),
  afiliado       text,
  autorizacion   text,
  monto          numeric(14, 2) NOT NULL CHECK (monto > 0),
  estado         text NOT NULL DEFAULT 'por_reclamar' CHECK (estado IN ('por_reclamar', 'reclamado', 'pagado', 'glosado', 'anulado')),
  asiento_id     bigint,
  lote_id        bigint,                                  -- fin-9c
  fecha_servicio date NOT NULL,
  creado_por     bigint,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  anulado_en     timestamptz,
  motivo_anulacion text
);
-- Una cita tiene como máximo un reclamo vigente (si se reabre y se vuelve a completar, el viejo queda anulado)
CREATE UNIQUE INDEX IF NOT EXISTS ars_reclamos_cita_uq ON finanzas.ars_reclamos (cita_id) WHERE estado <> 'anulado';
CREATE INDEX IF NOT EXISTS ars_reclamos_ars_idx ON finanzas.ars_reclamos (ars_id, estado);
