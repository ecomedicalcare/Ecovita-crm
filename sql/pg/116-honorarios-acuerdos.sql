-- 116 · Honorarios hon-1: acuerdos por médico y tabla de la clínica (aprobado por Carlos el 16-dic-2026,
-- docs/propuesta-hon1.md H1–H12). Solo las reglas: el cálculo de cada parte es hon-2 y la liquidación hon-3. Idempotente.

-- H7, H8, H9, H3 (nivel del acuerdo): cómo cobra cada médico. Un médico sin fila usa la tabla de la clínica como persona
-- física. H6: cada cambio es una versión nueva desde una fecha; la anterior se cierra con `hasta` y queda en el historial.
CREATE TABLE IF NOT EXISTS nomina.honorario_acuerdos (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  medico_id         bigint NOT NULL REFERENCES clinico.medicos(id),
  cobra             boolean NOT NULL DEFAULT true,
  persona           text NOT NULL DEFAULT 'fisica' CHECK (persona IN ('fisica', 'sociedad')),
  rnc               text,
  emite_comprobante boolean NOT NULL DEFAULT false,
  -- H3 escalonado: [{"desde": 101, "puntos": 5}] = desde el estudio 101 del período, los porcentajes suben 5 puntos
  tramos            jsonb NOT NULL DEFAULT '[]'::jsonb,
  minimo_mes        numeric(12,2) CHECK (minimo_mes IS NULL OR minimo_mes >= 0),
  ars_directas      bigint[] NOT NULL DEFAULT '{}',
  notas             text,
  desde             date NOT NULL,
  hasta             date,
  creado_por        bigint REFERENCES seguridad.usuarios(id),
  creado_en         timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  deleted_by        bigint REFERENCES seguridad.usuarios(id),
  CHECK (hasta IS NULL OR hasta >= desde)
);
CREATE UNIQUE INDEX IF NOT EXISTS honorario_acuerdos_uq ON nomina.honorario_acuerdos (medico_id, desde) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS honorario_acuerdos_vigente_uq ON nomina.honorario_acuerdos (medico_id) WHERE deleted_at IS NULL AND hasta IS NULL;

-- H2–H5: una regla dice cuánto cobra un rol por un alcance. `medico_id` NULL = tabla de la clínica; con médico, es su
-- excepción. Gana la más precisa (el orden vive en shared: honorarios.ts). Cada regla tiene su vigencia (H6).
CREATE TABLE IF NOT EXISTS nomina.honorario_reglas (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  medico_id         bigint REFERENCES clinico.medicos(id),
  alcance           text NOT NULL CHECK (alcance IN ('todo', 'especialidad', 'familia', 'servicio')),
  especialidad_id   bigint REFERENCES clinico.especialidades(id),
  categoria_id      bigint REFERENCES finanzas.item_categorias(id),
  item_id           bigint REFERENCES finanzas.items(id),
  rol               text NOT NULL DEFAULT 'realiza' CHECK (rol IN ('realiza', 'informa', 'asiste')),
  modelo            text NOT NULL DEFAULT 'porcentaje' CHECK (modelo IN ('porcentaje', 'fijo', 'mixto')),
  porcentaje        numeric(5,2) CHECK (porcentaje IS NULL OR porcentaje BETWEEN 0 AND 100),
  fijo              numeric(12,2) CHECK (fijo IS NULL OR fijo >= 0),
  descontar_insumos boolean NOT NULL DEFAULT false,
  desde             date NOT NULL,
  hasta             date,
  creado_por        bigint REFERENCES seguridad.usuarios(id),
  creado_en         timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz,
  deleted_by        bigint REFERENCES seguridad.usuarios(id),
  CHECK (hasta IS NULL OR hasta >= desde),
  CHECK ((alcance = 'todo' AND especialidad_id IS NULL AND categoria_id IS NULL AND item_id IS NULL)
      OR (alcance = 'especialidad' AND especialidad_id IS NOT NULL AND medico_id IS NULL AND categoria_id IS NULL AND item_id IS NULL)
      OR (alcance = 'familia' AND categoria_id IS NOT NULL AND especialidad_id IS NULL AND item_id IS NULL)
      OR (alcance = 'servicio' AND item_id IS NOT NULL AND especialidad_id IS NULL AND categoria_id IS NULL)),
  CHECK ((modelo = 'porcentaje' AND porcentaje IS NOT NULL) OR (modelo = 'fijo' AND fijo IS NOT NULL)
      OR (modelo = 'mixto' AND porcentaje IS NOT NULL AND fijo IS NOT NULL))
);
-- Una sola regla vigente por médico (o clínica) × alcance × rol
CREATE UNIQUE INDEX IF NOT EXISTS honorario_reglas_vigente_uq ON nomina.honorario_reglas
  (coalesce(medico_id, 0), alcance, coalesce(especialidad_id, 0), coalesce(categoria_id, 0), coalesce(item_id, 0), rol)
  WHERE deleted_at IS NULL AND hasta IS NULL;
CREATE INDEX IF NOT EXISTS honorario_reglas_medico_idx ON nomina.honorario_reglas (medico_id) WHERE deleted_at IS NULL;
