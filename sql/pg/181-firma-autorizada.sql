-- 181 · Quién emite a nombre de un médico (Carlos, 1-ene-2027; docs/modulos/medicos.md). Idempotente.
-- Recetas, certificados e informes salen a nombre de un médico solo si los emite esa persona o alguien a quien autorizó.
-- Cada autorización dice quién la dio y cuándo; quitarla la marca con deleted_at, así queda la historia completa.

CREATE TABLE IF NOT EXISTS clinico.medico_autorizados (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  medico_id  bigint NOT NULL REFERENCES clinico.medicos(id),
  usuario_id bigint NOT NULL REFERENCES seguridad.usuarios(id),
  creado_por bigint NOT NULL REFERENCES seguridad.usuarios(id),
  creado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  deleted_by bigint REFERENCES seguridad.usuarios(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS medico_autorizados_uq ON clinico.medico_autorizados (medico_id, usuario_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS medico_autorizados_usuario_idx ON clinico.medico_autorizados (usuario_id) WHERE deleted_at IS NULL;
