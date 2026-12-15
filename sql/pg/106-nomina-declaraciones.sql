-- 106 · Nómina nom-7d · Declaraciones (docs/propuesta-nom-declaraciones.md, aprobada por Carlos el 15-dic-2026 con lo
-- recomendado, D1–D8). Una fila por declaración y período: TSS (autodeterminación y novedades), IR-3, IR-13, DGT-3 y
-- DGT-4. Las novedades de la TSS salen solas de la ficha (ingreso, salida) y del historial de salarios (D2); aquí solo
-- quedan las que se quitaron con su motivo. Idempotente.
CREATE TABLE IF NOT EXISTS nomina.declaraciones (
  id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo               text NOT NULL CHECK (tipo IN ('tss_am', 'tss_nv', 'ir3', 'ir13', 'dgt3', 'dgt4')),
  periodo            date NOT NULL CHECK (extract(day FROM periodo) = 1),  -- 1.º del mes; las anuales, 1.º de enero
  estado             text NOT NULL DEFAULT 'exportada' CHECK (estado IN ('exportada', 'presentada', 'pagada')),
  monto              numeric(18,2) NOT NULL DEFAULT 0,                    -- lo que se paga (TSS, ISR o 0)
  empleados          integer NOT NULL DEFAULT 0,
  huella             text,                                                -- sha256 del último archivo bajado
  excluidas          jsonb NOT NULL DEFAULT '[]'::jsonb,                  -- novedades quitadas: [{clave, motivo, por, en}]
  exportada_por      bigint REFERENCES seguridad.usuarios(id),
  exportada_en       timestamptz,
  confirmacion       text,                                                -- número que da el SUIR+, la DGII o el SIRLA
  presentada_por     bigint REFERENCES seguridad.usuarios(id),
  presentada_en      date,
  pago_origen_tipo   text CHECK (pago_origen_tipo IS NULL OR pago_origen_tipo IN ('caja', 'banco')),
  pago_origen_id     bigint,
  pago_asiento_id    bigint REFERENCES contabilidad.asientos(id),
  pagado_por         bigint REFERENCES seguridad.usuarios(id),
  pagado_en          date,
  creado_en          timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS declaraciones_tipo_periodo_idx ON nomina.declaraciones (tipo, periodo) WHERE deleted_at IS NULL;
