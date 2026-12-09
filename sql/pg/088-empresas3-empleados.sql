-- 088 · Empresas (empresas-3, plan-empresas §5, §6 y §11): empleados de cada empresa con historial y lotes de importación.
-- clinico.pacientes.empresa_id / cargo / area siguen siendo «la empresa actual» del paciente (los usan la ficha, la
-- evaluación y el reporte). Un disparador copia cada cambio a ocupacional.empleados, así el resto del CRM no cambia y la
-- relación guarda su historia (altas, bajas, cambio de empresa). Idempotente.

CREATE TABLE IF NOT EXISTS ocupacional.importaciones (
  id           bigserial PRIMARY KEY,
  empresa_id   bigint NOT NULL REFERENCES ocupacional.empresas(id) ON DELETE CASCADE,
  archivo      text,
  nuevos       integer NOT NULL DEFAULT 0,
  vinculados   integer NOT NULL DEFAULT 0,
  actualizados integer NOT NULL DEFAULT 0,
  omitidos     integer NOT NULL DEFAULT 0,
  bajas        integer NOT NULL DEFAULT 0,
  creado_por   bigint,
  creado_en    timestamptz NOT NULL DEFAULT now(),
  deshecho_por bigint,
  deshecho_en  timestamptz
);
CREATE INDEX IF NOT EXISTS importaciones_empresa_idx ON ocupacional.importaciones (empresa_id, creado_en DESC);

CREATE TABLE IF NOT EXISTS ocupacional.empleados (
  id               bigserial PRIMARY KEY,
  empresa_id       bigint NOT NULL REFERENCES ocupacional.empresas(id) ON DELETE CASCADE,
  paciente_id      bigint NOT NULL REFERENCES clinico.pacientes(id) ON DELETE CASCADE,
  cargo            text,
  area             text,
  puesto_riesgo    boolean NOT NULL DEFAULT false,
  fecha_ingreso    date,
  tipo_examen      text,
  estado           text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'baja')),
  fecha_baja       date,
  importacion_id   bigint REFERENCES ocupacional.importaciones(id) ON DELETE SET NULL,
  -- Para deshacer un lote: si el paciente lo creó la importación y a qué empresa pertenecía antes
  paciente_creado  boolean NOT NULL DEFAULT false,
  empresa_anterior bigint,
  -- Lote que le dio de baja («ya no labora» porque no vino en la nómina), para poder deshacerlo
  baja_lote        bigint REFERENCES ocupacional.importaciones(id) ON DELETE SET NULL,
  creado_en        timestamptz NOT NULL DEFAULT now(),
  actualizado_en   timestamptz NOT NULL DEFAULT now(),
  deleted_at       timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS empleados_uno_idx ON ocupacional.empleados (empresa_id, paciente_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS empleados_paciente_idx ON ocupacional.empleados (paciente_id) WHERE deleted_at IS NULL;

-- Lo que ya hay: cada paciente con empresa es su empleado activo
INSERT INTO ocupacional.empleados (empresa_id, paciente_id, cargo, area)
SELECT p.empresa_id, p.id, p.cargo, p.area FROM clinico.pacientes p
 WHERE p.empresa_id IS NOT NULL AND p.deleted_at IS NULL
   AND EXISTS (SELECT 1 FROM ocupacional.empresas e WHERE e.id = p.empresa_id)
ON CONFLICT DO NOTHING;

-- La ficha del paciente sigue mandando: al cambiar su empresa, cargo o área se actualiza el empleado
CREATE OR REPLACE FUNCTION ocupacional.empleado_desde_paciente() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.deleted_at IS NOT NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.empresa_id IS NOT NULL AND OLD.empresa_id IS DISTINCT FROM NEW.empresa_id THEN
    UPDATE ocupacional.empleados SET estado = 'baja', fecha_baja = current_date, actualizado_en = now()
     WHERE empresa_id = OLD.empresa_id AND paciente_id = NEW.id AND estado = 'activo' AND deleted_at IS NULL;
  END IF;
  IF NEW.empresa_id IS NOT NULL THEN
    UPDATE ocupacional.empleados SET cargo = NEW.cargo, area = NEW.area, estado = 'activo', fecha_baja = NULL, actualizado_en = now()
     WHERE empresa_id = NEW.empresa_id AND paciente_id = NEW.id AND deleted_at IS NULL;
    IF NOT FOUND THEN
      INSERT INTO ocupacional.empleados (empresa_id, paciente_id, cargo, area) VALUES (NEW.empresa_id, NEW.id, NEW.cargo, NEW.area);
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS pacientes_empleado ON clinico.pacientes;
CREATE TRIGGER pacientes_empleado AFTER INSERT OR UPDATE OF empresa_id, cargo, area ON clinico.pacientes
  FOR EACH ROW EXECUTE FUNCTION ocupacional.empleado_desde_paciente();

-- Tipos de examen ocupacional (plan-empresas §7; Carlos no dio lista: se siembran los habituales y la clínica los ajusta)
CREATE TABLE IF NOT EXISTS ocupacional.tipos_examen (
  clave    text PRIMARY KEY,
  nombre   text NOT NULL,
  orden    integer NOT NULL DEFAULT 0,
  activo   boolean NOT NULL DEFAULT true
);
INSERT INTO ocupacional.tipos_examen (clave, nombre, orden) VALUES
  ('pre_empleo', 'Pre-empleo', 1), ('periodico', 'Periódico', 2), ('egreso', 'Egreso', 3), ('reintegro', 'Reintegro', 4),
  ('alturas', 'Trabajo en alturas', 5), ('alimentos', 'Manipulador de alimentos', 6)
ON CONFLICT (clave) DO NOTHING;
