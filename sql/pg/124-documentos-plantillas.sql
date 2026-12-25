-- 124 · doc-1 (docs/propuesta-doc1.md, E3 aprobado por Carlos el 18-dic-2026): plantillas del motor de documentos por
-- bloques. El contenido es JSON validado con Zod (packages/shared/src/documento-bloques.ts), nunca HTML. Una plantilla
-- por tipo, idioma y versión, en Borrador o Publicada; cada cambio va a la bitácora. `empresa_id` queda vacío hasta el
-- plan multiclínica (acc-2), cuando cada clínica tenga las suyas. Idempotente.

CREATE TABLE IF NOT EXISTS documentos.plantillas (
  id              bigserial PRIMARY KEY,
  empresa_id      bigint,
  tipo            text NOT NULL CHECK (tipo IN ('certificado', 'receta', 'orden', 'medicolegal', 'evaluacion', 'informe_pacs')),
  idioma          text NOT NULL DEFAULT 'es' CHECK (idioma ~ '^[a-z]{2}$'),
  nombre          text NOT NULL,
  version         integer NOT NULL DEFAULT 1 CHECK (version > 0),
  estado          text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador', 'publicada')),
  contenido       jsonb NOT NULL,
  creado_por      bigint REFERENCES seguridad.usuarios(id),
  creado_en       timestamptz NOT NULL DEFAULT now(),
  actualizado_por bigint REFERENCES seguridad.usuarios(id),
  actualizado_en  timestamptz NOT NULL DEFAULT now(),
  deleted_at      timestamptz
);

-- Una sola publicada por tipo e idioma (y por clínica cuando llegue acc-2)
CREATE UNIQUE INDEX IF NOT EXISTS plantillas_publicada_uq ON documentos.plantillas (coalesce(empresa_id, 0), tipo, idioma)
  WHERE estado = 'publicada' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS plantillas_tipo_idx ON documentos.plantillas (tipo, idioma) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS plantillas_creado_por_idx ON documentos.plantillas (creado_por);
CREATE INDEX IF NOT EXISTS plantillas_actualizado_por_idx ON documentos.plantillas (actualizado_por);

DROP TRIGGER IF EXISTS plantillas_tocar ON documentos.plantillas;
CREATE TRIGGER plantillas_tocar BEFORE UPDATE ON documentos.plantillas FOR EACH ROW EXECUTE FUNCTION sistema.tocar();
