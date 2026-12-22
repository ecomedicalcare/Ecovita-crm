-- 142 · pacs-m2 (plan docs/plan-pacs-completo.md §A; Carlos, 22-dic-2026: «Acuse registrado, 60 min» y «Adenda firmada
-- aparte»). Idempotente.
--
-- F1 · Hallazgo crítico con circuito cerrado: el informe se marca como crítico (con el hallazgo en una línea). Al firmarlo
-- nace un aviso pendiente; queda abierto hasta que alguien registra a quién se avisó, por qué medio y cuándo. A los 60
-- minutos sin acuse la tarea programada avisa al administrador (escalado_en). Nada se borra: todo va a la bitácora.
ALTER TABLE pacs.informes ADD COLUMN IF NOT EXISTS critico boolean NOT NULL DEFAULT false;
ALTER TABLE pacs.informes ADD COLUMN IF NOT EXISTS critico_texto text;

CREATE TABLE IF NOT EXISTS pacs.criticos (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estudio_id bigint NOT NULL REFERENCES pacs.estudios (id),
  informe_id bigint NOT NULL REFERENCES pacs.informes (id),
  version int NOT NULL DEFAULT 1,
  hallazgo text NOT NULL CHECK (char_length(hallazgo) BETWEEN 3 AND 300),
  marcado_por bigint REFERENCES seguridad.usuarios (id),
  marcado_en timestamptz NOT NULL DEFAULT now(),
  avisado_a text CHECK (avisado_a IS NULL OR char_length(avisado_a) BETWEEN 2 AND 150),
  medio text CHECK (medio IS NULL OR medio IN ('telefono', 'whatsapp', 'correo', 'en_persona')),
  nota text CHECK (nota IS NULL OR char_length(nota) <= 500),
  avisado_por bigint REFERENCES seguridad.usuarios (id),
  avisado_en timestamptz,
  escalado_en timestamptz,
  deleted_at timestamptz,
  deleted_by bigint REFERENCES seguridad.usuarios (id),
  CHECK ((avisado_en IS NULL) = (medio IS NULL) AND (avisado_en IS NULL) = (avisado_a IS NULL))
);
CREATE INDEX IF NOT EXISTS criticos_estudio ON pacs.criticos (estudio_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS criticos_pendientes ON pacs.criticos (marcado_en) WHERE avisado_en IS NULL AND deleted_at IS NULL;
-- Un solo aviso pendiente por estudio: firmar otra versión crítica actualiza el pendiente en vez de duplicarlo.
CREATE UNIQUE INDEX IF NOT EXISTS criticos_un_pendiente ON pacs.criticos (estudio_id) WHERE avisado_en IS NULL AND deleted_at IS NULL;

-- F5 · Adenda: una nota agregada a un informe ya firmado, que el médico firma aparte. El informe original no cambia (ni
-- su versión ni su QR); la adenda sale debajo en el PDF y en la página de verificación, con su fecha y su firma. Una
-- adenda firmada no se edita; pertenece a la versión del informe a la que se agregó.
CREATE TABLE IF NOT EXISTS pacs.adendas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  estudio_id bigint NOT NULL REFERENCES pacs.estudios (id),
  informe_id bigint NOT NULL REFERENCES pacs.informes (id),
  version int NOT NULL DEFAULT 1,
  texto text NOT NULL CHECK (char_length(texto) BETWEEN 3 AND 4000),
  medico_id bigint NOT NULL REFERENCES clinico.medicos (id),
  firmado_en timestamptz NOT NULL DEFAULT now(),
  creado_por bigint REFERENCES seguridad.usuarios (id),
  deleted_at timestamptz,
  deleted_by bigint REFERENCES seguridad.usuarios (id)
);
CREATE INDEX IF NOT EXISTS adendas_informe ON pacs.adendas (informe_id, version) WHERE deleted_at IS NULL;
