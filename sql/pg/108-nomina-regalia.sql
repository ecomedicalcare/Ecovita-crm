-- 108 · Nómina nom-7: regalía pascual y bonificación (propuesta aprobada por Carlos el 15-dic-2026). Idempotente.
-- Las corridas especiales reusan los períodos: el mismo recibo, líneas, volante, banco, pago y asiento de la quincena.
ALTER TABLE nomina.periodos ADD COLUMN IF NOT EXISTS tipo text NOT NULL DEFAULT 'quincena';
ALTER TABLE nomina.periodos ADD COLUMN IF NOT EXISTS anio integer;
ALTER TABLE nomina.periodos ADD COLUMN IF NOT EXISTS utilidad numeric(18,2);          -- bonificación: utilidad del año fiscal (D5)
ALTER TABLE nomina.periodos ADD COLUMN IF NOT EXISTS utilidad_fuente text;            -- contabilidad | manual
ALTER TABLE nomina.periodos ADD COLUMN IF NOT EXISTS nota_utilidad text;              -- por qué se escribió a mano
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'periodos_tipo_check') THEN
    ALTER TABLE nomina.periodos ADD CONSTRAINT periodos_tipo_check CHECK (tipo IN ('quincena', 'regalia', 'bonificacion'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'periodos_anio_check') THEN
    ALTER TABLE nomina.periodos ADD CONSTRAINT periodos_anio_check CHECK (tipo = 'quincena' OR anio IS NOT NULL);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'periodos_utilidad_fuente_check') THEN
    ALTER TABLE nomina.periodos ADD CONSTRAINT periodos_utilidad_fuente_check CHECK (utilidad_fuente IS NULL OR utilidad_fuente IN ('contabilidad', 'manual'));
  END IF;
END $$;
-- Una quincena por fecha; una corrida especial por tipo y año
ALTER TABLE nomina.periodos DROP CONSTRAINT IF EXISTS periodos_quincena_key;
CREATE UNIQUE INDEX IF NOT EXISTS periodos_quincena_uq ON nomina.periodos (quincena) WHERE tipo = 'quincena';
CREATE UNIQUE INDEX IF NOT EXISTS periodos_especial_uq ON nomina.periodos (tipo, anio) WHERE tipo <> 'quincena';

-- D1: la base de la regalía de un empleado, corregida a mano con su nota (meses de antes de Ecognia)
CREATE TABLE IF NOT EXISTS nomina.ajustes_regalia (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  anio        integer NOT NULL CHECK (anio BETWEEN 2000 AND 2100),
  empleado_id bigint NOT NULL REFERENCES nomina.empleados(id),
  base        numeric(18,2) NOT NULL CHECK (base >= 0),
  nota        text NOT NULL,
  creado_por  bigint REFERENCES seguridad.usuarios(id),
  creado_en   timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz,
  deleted_by  bigint REFERENCES seguridad.usuarios(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ajustes_regalia_uq ON nomina.ajustes_regalia (anio, empleado_id) WHERE deleted_at IS NULL;

-- Parámetros con vigencia (CT arts. 219 y 223); «prensa» hasta confirmarlos con el texto oficial
INSERT INTO nomina.parametros (clave, valor, unidad, vigente_desde, fuente, verificacion, nota) VALUES
  ('regalia_tope_minimos', 5, 'cantidad', '1992-05-29', 'CT art. 219', 'prensa', 'La regalía no pasa de 5 salarios mínimos'),
  ('bonificacion_pct', 10, 'pct', '1992-05-29', 'CT art. 223', 'prensa', 'Parte de la utilidad neta que se reparte'),
  ('bonificacion_dias_menos_3', 45, 'dias', '1992-05-29', 'CT art. 223', 'prensa', 'Tope por persona con menos de 3 años'),
  ('bonificacion_dias_3_mas', 60, 'dias', '1992-05-29', 'CT art. 223', 'prensa', 'Tope por persona con 3 años o más')
ON CONFLICT DO NOTHING;
