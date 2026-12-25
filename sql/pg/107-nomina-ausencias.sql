-- 107 · Nómina nom-8v (docs/propuesta-nom-vacaciones.md, aprobada por Carlos el 15-dic-2026): vacaciones, licencias y
-- permisos. El saldo de vacaciones no se guarda: sale del ingreso y de lo aprobado (D2). Los días por antigüedad son
-- parámetros con vigencia (D1). Lo aprobado de un médico crea su ausencia en la Agenda (D8). Idempotente.

CREATE TABLE IF NOT EXISTS nomina.ausencias (
  id                 bigserial PRIMARY KEY,
  empleado_id        bigint NOT NULL REFERENCES nomina.empleados(id),
  tipo               text NOT NULL CHECK (tipo IN ('vacaciones', 'enfermedad', 'maternidad', 'matrimonio', 'fallecimiento', 'paternidad', 'permiso')),
  desde              date NOT NULL,
  hasta              date NOT NULL CHECK (hasta >= desde),
  horas              numeric(5,2) CHECK (horas IS NULL OR horas > 0),            -- permiso por horas (un solo día)
  dias               numeric(6,2) NOT NULL DEFAULT 0 CHECK (dias >= 0),          -- laborables (D3), contados al guardar
  dias_pago          numeric(6,2) NOT NULL DEFAULT 0 CHECK (dias_pago >= 0),     -- vacaciones: días que se pagan (D1)
  con_goce           boolean NOT NULL DEFAULT true,                              -- permiso: con o sin goce (D6); licencia SFS: el centro completa (D5)
  hospitalizado      boolean NOT NULL DEFAULT false,                             -- enfermedad: 40 % en vez de 60 %
  subsidio_esperado  numeric(18,2),
  subsidio_cobrado   numeric(18,2),
  subsidio_cobrado_en date,
  estado             text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'aprobada', 'rechazada', 'anulada')),
  motivo             text,
  nota_estado        text,
  quincena_pago      date,                                                       -- vacaciones: quincena donde se pagan (D4)
  medico_ausencia_id bigint REFERENCES clinico.medico_ausencias(id),
  registrado_por     bigint REFERENCES seguridad.usuarios(id),
  registrado_en      timestamptz NOT NULL DEFAULT now(),
  revisado_por       bigint REFERENCES seguridad.usuarios(id),
  revisado_en        timestamptz,
  anulado_por        bigint REFERENCES seguridad.usuarios(id),
  anulado_en         timestamptz,
  deleted_at         timestamptz,
  deleted_by         bigint REFERENCES seguridad.usuarios(id)
);
CREATE INDEX IF NOT EXISTS ausencias_empleado_idx ON nomina.ausencias (empleado_id, desde) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS ausencias_fechas_idx ON nomina.ausencias (desde, hasta) WHERE deleted_at IS NULL;

-- Las líneas del recibo pueden venir de una ausencia (vacaciones, permiso sin goce, licencia con subsidio)
ALTER TABLE nomina.recibo_lineas DROP CONSTRAINT IF EXISTS recibo_lineas_origen_tipo_check;
ALTER TABLE nomina.recibo_lineas ADD CONSTRAINT recibo_lineas_origen_tipo_check CHECK (origen_tipo IN ('novedad', 'cuota', 'ausencia'));

-- D1: días de vacaciones por antigüedad (CT arts. 177 y 180). «prensa»: fuentes que coinciden; tras 5 años hay fuentes
-- que dicen 14 de descanso y 18 de pago: se deja en 18/18 y usted o su contador lo cambian con una fila nueva.
INSERT INTO nomina.parametros (clave, valor, unidad, vigente_desde, fuente, verificacion, nota) VALUES
  ('vac_dias_1_anio', 14, 'dias', '1992-05-29', 'CT art. 177', 'prensa', 'Días laborables de descanso tras 1 año'),
  ('vac_dias_5_anios', 18, 'dias', '1992-05-29', 'CT art. 177', 'prensa', 'Días laborables de descanso tras 5 años'),
  ('vac_pago_5_anios', 18, 'dias', '1992-05-29', 'CT art. 177', 'prensa', 'Días que se pagan tras 5 años (hay fuentes que dicen 18 de pago y 14 de descanso)'),
  ('vac_primer_anio_5m', 6, 'dias', '1992-05-29', 'CT art. 180', 'prensa', 'Proporcional con 5 meses'),
  ('vac_primer_anio_6m', 7, 'dias', '1992-05-29', 'CT art. 180', 'prensa', 'Proporcional con 6 meses'),
  ('vac_primer_anio_7m', 8, 'dias', '1992-05-29', 'CT art. 180', 'prensa', 'Proporcional con 7 meses'),
  ('vac_primer_anio_8m', 9, 'dias', '1992-05-29', 'CT art. 180', 'prensa', 'Proporcional con 8 meses'),
  ('vac_primer_anio_9m', 10, 'dias', '1992-05-29', 'CT art. 180', 'prensa', 'Proporcional con 9 meses'),
  ('vac_primer_anio_10m', 11, 'dias', '1992-05-29', 'CT art. 180', 'prensa', 'Proporcional con 10 meses'),
  ('vac_primer_anio_11m', 12, 'dias', '1992-05-29', 'CT art. 180', 'prensa', 'Proporcional con 11 meses'),
  ('sfs_subsidio_enfermedad', 60, 'pct', '2007-01-01', 'Reglamento del subsidio por enfermedad común (CNSS)', 'prensa', 'Ambulatorio, desde el 4.º día'),
  ('sfs_subsidio_hospital', 40, 'pct', '2007-01-01', 'Reglamento del subsidio por enfermedad común (CNSS)', 'prensa', 'Hospitalizado, desde el 4.º día'),
  ('sfs_subsidio_maternidad', 100, 'pct', '2007-01-01', 'Ley 87-01; reglamento de maternidad', 'prensa', 'Por confirmar con el texto oficial')
ON CONFLICT DO NOTHING;
