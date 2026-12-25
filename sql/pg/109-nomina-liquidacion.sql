-- 109 · Nómina nom-8: salidas y liquidación (docs/propuesta-nom-salidas.md, aprobada por Carlos el 15-dic-2026). Idempotente.
-- La liquidación es una corrida de un solo recibo: reusa el recibo, las líneas, el volante, el banco, el pago y el asiento.
ALTER TABLE nomina.periodos ADD COLUMN IF NOT EXISTS etiqueta text;   -- liquidación: el nombre del empleado, para los títulos
ALTER TABLE nomina.periodos DROP CONSTRAINT IF EXISTS periodos_tipo_check;
ALTER TABLE nomina.periodos ADD CONSTRAINT periodos_tipo_check CHECK (tipo IN ('quincena', 'regalia', 'bonificacion', 'liquidacion'));
-- Una regalía y una bonificación por año; las liquidaciones, las que haga falta
DROP INDEX IF EXISTS nomina.periodos_especial_uq;
CREATE UNIQUE INDEX IF NOT EXISTS periodos_especial_uq ON nomina.periodos (tipo, anio) WHERE tipo IN ('regalia', 'bonificacion');

CREATE TABLE IF NOT EXISTS nomina.liquidaciones (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  empleado_id     bigint NOT NULL REFERENCES nomina.empleados(id),
  periodo_id      bigint REFERENCES nomina.periodos(id) ON DELETE SET NULL,
  causa           text NOT NULL CHECK (causa IN ('desahucio', 'renuncia', 'despido', 'dimision', 'mutuo')),
  aviso           date NOT NULL,                       -- el día en que se comunicó la terminación
  salida          date NOT NULL CHECK (salida >= aviso),  -- el último día trabajado
  preaviso_dado   boolean NOT NULL DEFAULT false,      -- desahucio: trabajó el preaviso; renuncia: avisó a la clínica (D3)
  pactado         numeric(18,2) CHECK (pactado IS NULL OR pactado >= 0),  -- mutuo acuerdo (D5)
  nota_pactado    text,
  motivo          text NOT NULL,
  desde_quincena  date,                                -- primera quincena que paga la liquidación: las quincenas lo dejan fuera
  dgt_comunicada  date,                                -- cuándo se comunicó al Ministerio de Trabajo (CT arts. 77, 91 y 100)
  detalle         jsonb,                               -- el desglose del último cálculo, para verlo igual después de aprobar
  creado_por      bigint REFERENCES seguridad.usuarios(id),
  creado_en       timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,                         -- anulada antes del pago (D9)
  deleted_by      bigint REFERENCES seguridad.usuarios(id),
  nota_anular     text
);
CREATE INDEX IF NOT EXISTS liquidaciones_empleado_idx ON nomina.liquidaciones (empleado_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS liquidaciones_periodo_uq ON nomina.liquidaciones (periodo_id) WHERE deleted_at IS NULL;

-- Parámetros con vigencia (Ley 16-92; la reforma del Código sigue en el Congreso). «prensa» hasta confirmarlos.
INSERT INTO nomina.parametros (clave, valor, unidad, vigente_desde, fuente, verificacion, nota) VALUES
  ('preaviso_3_meses', 7, 'dias', '1992-05-29', 'CT art. 76', 'prensa', 'Preaviso con 3 a 6 meses de trabajo'),
  ('preaviso_6_meses', 14, 'dias', '1992-05-29', 'CT art. 76', 'prensa', 'Preaviso con 6 a 12 meses'),
  ('preaviso_1_anio', 28, 'dias', '1992-05-29', 'CT art. 76', 'prensa', 'Preaviso con más de 1 año'),
  ('cesantia_3_meses', 6, 'dias', '1992-05-29', 'CT art. 80', 'prensa', 'Cesantía con 3 a 6 meses'),
  ('cesantia_6_meses', 13, 'dias', '1992-05-29', 'CT art. 80', 'prensa', 'Cesantía con 6 a 12 meses'),
  ('cesantia_1_5_anios', 21, 'dias', '1992-05-29', 'CT art. 80', 'prensa', 'Cesantía por año con 1 a 5 años'),
  ('cesantia_5_anios', 23, 'dias', '1992-05-29', 'CT art. 80', 'prensa', 'Cesantía por año con más de 5 años'),
  ('liquidacion_plazo_dias', 10, 'dias', '1992-05-29', 'CT art. 86', 'prensa', 'Días para pagar el preaviso y la cesantía')
ON CONFLICT DO NOTHING;
