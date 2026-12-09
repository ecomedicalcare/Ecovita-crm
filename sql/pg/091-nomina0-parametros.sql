-- 091 · Nómina nom-0 (docs/plan-nomina.md §0, §2a, §2b): esquema `nomina`, parámetros legales con vigencia y la
-- categoría de la empresa para el salario mínimo. Los valores de ley no van en el código: cada período usa la fila que
-- regía en su fecha y, cuando la ley cambia, se agrega una fila nueva. Verificados el 9-dic-2026: «oficial» = documento
-- oficial leído; «prensa» = fuentes que coinciden, pendiente del documento oficial. Idempotente.

CREATE SCHEMA IF NOT EXISTS nomina;

CREATE TABLE IF NOT EXISTS nomina.parametros (
  id             bigserial PRIMARY KEY,
  clave          text NOT NULL,
  valor          numeric(18,6) NOT NULL,
  unidad         text NOT NULL CHECK (unidad IN ('pct', 'rd', 'cantidad', 'dias', 'factor')),
  vigente_desde  date NOT NULL,
  fuente         text NOT NULL,
  verificacion   text NOT NULL CHECK (verificacion IN ('oficial', 'prensa')),
  nota           text,
  creado_por     bigint REFERENCES seguridad.usuarios(id),
  creado_en      timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz,
  deleted_by     bigint REFERENCES seguridad.usuarios(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS parametros_uq ON nomina.parametros (clave, vigente_desde) WHERE deleted_at IS NULL;

-- Escala anual del ISR de personas físicas: el tramo cobra `fijo` + `tasa` % de lo que pase de `desde`.
CREATE TABLE IF NOT EXISTS nomina.isr_escala (
  id             bigserial PRIMARY KEY,
  vigente_desde  date NOT NULL,
  desde          numeric(18,2) NOT NULL CHECK (desde >= 0),
  tasa           numeric(6,3) NOT NULL CHECK (tasa BETWEEN 0 AND 100),
  fijo           numeric(18,2) NOT NULL DEFAULT 0 CHECK (fijo >= 0),
  fuente         text NOT NULL,
  verificacion   text NOT NULL CHECK (verificacion IN ('oficial', 'prensa')),
  creado_en      timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS isr_escala_uq ON nomina.isr_escala (vigente_desde, desde) WHERE deleted_at IS NULL;

-- Categoría de la empresa ante el Comité Nacional de Salarios (§2b): Ecognia la sugiere y la confirma quien aprueba
-- nómina; cada período usa la vigente en su fecha.
CREATE TABLE IF NOT EXISTS nomina.categoria_empresa (
  id             bigserial PRIMARY KEY,
  categoria      text NOT NULL CHECK (categoria IN ('micro', 'pequena', 'mediana', 'grande')),
  vigente_desde  date NOT NULL,
  trabajadores   integer NOT NULL CHECK (trabajadores >= 0),
  ventas_anuales numeric(18,2) NOT NULL CHECK (ventas_anuales >= 0),
  confirmado_por bigint NOT NULL REFERENCES seguridad.usuarios(id),
  creado_en      timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz,
  deleted_by     bigint REFERENCES seguridad.usuarios(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS categoria_empresa_uq ON nomina.categoria_empresa (vigente_desde) WHERE deleted_at IS NULL;

INSERT INTO nomina.parametros (clave, valor, unidad, vigente_desde, fuente, verificacion, nota) VALUES
  ('tss_salario_referencia', 23223.00, 'rd', '2026-02-01', 'TSS Res. 01-2025', 'prensa', 'Base de los topes; antes 21,674.80'),
  ('tss_tope_afp_salarios', 20, 'cantidad', '2026-02-01', 'Ley 87-01; TSS Res. 01-2025', 'prensa', '20 salarios de referencia'),
  ('tss_tope_sfs_salarios', 10, 'cantidad', '2026-02-01', 'Ley 87-01; TSS Res. 01-2025', 'prensa', '10 salarios de referencia'),
  ('tss_tope_srl_salarios', 4, 'cantidad', '2026-02-01', 'Ley 87-01; TSS Res. 01-2025', 'prensa', '4 salarios de referencia'),
  ('afp_empleado', 2.87, 'pct', '2026-01-01', 'Ley 87-01 mod. por Ley 188-07', 'prensa', NULL),
  ('afp_empleador', 7.10, 'pct', '2026-01-01', 'Ley 87-01 mod. por Ley 188-07', 'prensa', NULL),
  ('sfs_empleado', 3.04, 'pct', '2026-01-01', 'Ley 188-07', 'prensa', NULL),
  ('sfs_empleador', 7.09, 'pct', '2026-01-01', 'Ley 188-07', 'prensa', NULL),
  ('srl_empleador', 1.10, 'pct', '2026-01-01', 'TSS, según la clase de riesgo', 'prensa', 'Se corrige con la factura de la TSS de la clínica'),
  ('infotep_empleador', 1.00, 'pct', '2026-01-01', 'Ley 116-80', 'prensa', NULL),
  ('infotep_empleado_bonificacion', 0.50, 'pct', '2026-01-01', 'Ley 116-80', 'prensa', NULL),
  ('retencion_honorarios_pf', 10.00, 'pct', '2026-01-01', 'Código Tributario art. 309', 'oficial', 'Antes de la Ley 30-26'),
  ('retencion_honorarios_pf', 15.00, 'pct', '2026-07-01', 'Ley 30-26 art. 17; DGII Aviso 10-26', 'oficial', 'Cuenta la fecha del pago'),
  ('impuesto_transferencias', 0.20, 'pct', '2026-07-03', 'Ley 30-26 art. 40; DGII Aviso 10-26', 'oficial', 'Cheques y transferencias'),
  ('salario_minimo_micro', 16993.20, 'rd', '2026-02-01', 'CNS-01-2025', 'prensa', NULL),
  ('salario_minimo_pequena', 18421.20, 'rd', '2026-02-01', 'CNS-01-2025', 'prensa', NULL),
  ('salario_minimo_mediana', 27489.60, 'rd', '2026-02-01', 'CNS-01-2025', 'prensa', NULL),
  ('salario_minimo_grande', 29988.00, 'rd', '2026-02-01', 'CNS-01-2025', 'prensa', NULL),
  ('mipyme_micro_max_trabajadores', 10, 'cantidad', '2017-08-01', 'Ley 187-17', 'prensa', NULL),
  ('mipyme_pequena_max_trabajadores', 50, 'cantidad', '2017-08-01', 'Ley 187-17', 'prensa', NULL),
  ('mipyme_mediana_max_trabajadores', 150, 'cantidad', '2017-08-01', 'Ley 187-17', 'prensa', NULL),
  ('mipyme_micro_max_ventas', 11419854.62, 'rd', '2025-01-01', 'Ley 187-17 indexada por el MICM (2025)', 'prensa', 'Confirmar en el boletín del MICM'),
  ('mipyme_pequena_max_ventas', 77084018.72, 'rd', '2025-01-01', 'Ley 187-17 indexada por el MICM (2025)', 'prensa', 'Confirmar en el boletín del MICM'),
  ('mipyme_mediana_max_ventas', 288351329.30, 'rd', '2025-01-01', 'Ley 187-17 indexada por el MICM (2025)', 'prensa', 'Confirmar en el boletín del MICM'),
  ('salario_diario_divisor', 23.83, 'factor', '1992-05-29', 'Código de Trabajo', 'prensa', NULL),
  ('jornada_semanal_horas', 44, 'cantidad', '1992-05-29', 'Código de Trabajo art. 147', 'prensa', NULL)
ON CONFLICT DO NOTHING;

INSERT INTO nomina.isr_escala (vigente_desde, desde, tasa, fijo, fuente, verificacion) VALUES
  ('2026-01-01', 0, 0, 0, 'DGII, escala retención asalariados 2026', 'oficial'),
  ('2026-01-01', 416220.01, 15, 0, 'DGII, escala retención asalariados 2026', 'oficial'),
  ('2026-01-01', 624329.01, 20, 31216.00, 'DGII, escala retención asalariados 2026', 'oficial'),
  ('2026-01-01', 867123.01, 25, 79776.00, 'DGII, escala retención asalariados 2026', 'oficial'),
  ('2027-01-01', 0, 0, 0, 'Ley 30-26 art. 10; DGII Aviso 10-26', 'oficial'),
  ('2027-01-01', 480000.01, 15, 0, 'Ley 30-26 art. 10 (tramo según prensa)', 'prensa'),
  ('2027-01-01', 685000.01, 20, 30750.00, 'Ley 30-26 art. 10 (tramo según prensa)', 'prensa'),
  ('2027-01-01', 910000.01, 25, 75750.00, 'Ley 30-26 art. 10 (tramo según prensa)', 'prensa'),
  ('2027-01-01', 4800000.01, 27, 1048250.00, 'Ley 30-26 art. 10; DGII Aviso 10-26', 'oficial')
ON CONFLICT DO NOTHING;
