-- 019 · Catálogo de vacunas editable (paso 6 del plan de Documentos médicos, pestaña Vacunas de Historia clínica).
-- Se siembra con las 16 vacunas que ya sugería el formulario (historia-clinica.php). El intervalo de refuerzo queda vacío:
-- lo define el centro según el esquema del MSP que aplique (no se inventan calendarios).
CREATE TABLE IF NOT EXISTS clinico.vacunas_catalogo (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre         text NOT NULL,
  previene       text,
  dosis          text,                       -- texto de ayuda: «1.ª, 2.ª, 3.ª, refuerzo», «anual»…
  refuerzo_meses integer CHECK (refuerzo_meses IS NULL OR refuerzo_meses BETWEEN 1 AND 600),
  notas          text,
  orden          integer NOT NULL DEFAULT 0,
  activo         boolean NOT NULL DEFAULT true,
  creado_por     bigint REFERENCES seguridad.usuarios(id) ON DELETE SET NULL,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz,
  actualizado_por bigint REFERENCES seguridad.usuarios(id) ON DELETE SET NULL,
  deleted_at     timestamptz,
  deleted_by     bigint REFERENCES seguridad.usuarios(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS vacunas_catalogo_nombre_uq ON clinico.vacunas_catalogo (lower(nombre)) WHERE deleted_at IS NULL;

INSERT INTO clinico.vacunas_catalogo (nombre, orden)
SELECT v.nombre, v.orden FROM (VALUES
  ('Influenza estacional', 1), ('COVID-19', 2), ('Tétanos (Td)', 3), ('Tdap', 4), ('Hepatitis B', 5), ('Hepatitis A', 6),
  ('Neumococo 13', 7), ('Neumococo 23', 8), ('VPH', 9), ('Fiebre amarilla', 10), ('Sarampión-Rubéola-Paperas (SRP)', 11),
  ('Varicela', 12), ('BCG', 13), ('Rotavirus', 14), ('Pentavalente', 15), ('Polio (IPV/OPV)', 16)
) AS v(nombre, orden)
WHERE NOT EXISTS (SELECT 1 FROM clinico.vacunas_catalogo c WHERE lower(c.nombre) = lower(v.nombre) AND c.deleted_at IS NULL);
