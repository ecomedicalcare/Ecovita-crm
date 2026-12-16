-- 117 · hon-2a (A1 de docs/investigacion-honorarios-ars.md, aprobada por Carlos el 16-dic-2026): quién le factura a cada
-- ARS lo que hace cada médico, con su código de prestador en esa ARS. Sin fila, factura la clínica. Reemplaza la lista
-- «ARS que factura él mismo» del acuerdo (honorario_acuerdos.ars_directas), que se copia aquí y deja de usarse. Idempotente.

CREATE TABLE IF NOT EXISTS clinico.medico_ars (
  id              bigserial PRIMARY KEY,
  medico_id       bigint NOT NULL REFERENCES clinico.medicos(id),
  ars_id          bigint NOT NULL REFERENCES finanzas.ars(id),
  codigo          text CHECK (codigo IS NULL OR length(codigo) <= 30),      -- código de prestador del médico en esa ARS
  factura         text NOT NULL DEFAULT 'clinica' CHECK (factura IN ('clinica', 'medico')),
  creado_por      bigint REFERENCES seguridad.usuarios(id),
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_por bigint REFERENCES seguridad.usuarios(id),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz,
  deleted_by      bigint REFERENCES seguridad.usuarios(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS medico_ars_uq ON clinico.medico_ars (medico_id, ars_id) WHERE deleted_at IS NULL;

-- Lo anotado en el acuerdo vigente pasa como «factura el médico»
INSERT INTO clinico.medico_ars (medico_id, ars_id, factura, creado_por)
SELECT DISTINCT a.medico_id, x.ars_id, 'medico', a.creado_por
FROM nomina.honorario_acuerdos a CROSS JOIN LATERAL unnest(a.ars_directas) AS x(ars_id)
JOIN finanzas.ars r ON r.id = x.ars_id
WHERE a.deleted_at IS NULL AND a.hasta IS NULL
  AND NOT EXISTS (SELECT 1 FROM clinico.medico_ars m WHERE m.medico_id = a.medico_id AND m.ars_id = x.ars_id AND m.deleted_at IS NULL);

COMMENT ON COLUMN nomina.honorario_acuerdos.ars_directas IS 'Sin uso desde la migración 117: ver clinico.medico_ars';

-- Para el reporte «¿Quién le factura a la ARS?» (A2): las citas con ARS por médico y fecha
CREATE INDEX IF NOT EXISTS citas_ars_medico_idx ON agenda.citas (medico_id, ars_id, fecha) WHERE ars_id IS NOT NULL AND deleted_at IS NULL;
