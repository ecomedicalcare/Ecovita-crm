-- 141 · pl-pacs3 (plan docs/plan-pacs-completo.md §B; Carlos, 22-dic-2026: «Para todo el centro»): estilos de pieza
-- guardados con nombre («paletas»). Una sola lista para todas las hojas (informe, imágenes, recetas, evaluación,
-- legales). Se borran con deleted_at; el nombre es único entre las vivas. Idempotente.
CREATE TABLE IF NOT EXISTS documentos.paletas (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre text NOT NULL CHECK (char_length(nombre) BETWEEN 2 AND 60),
  estilo jsonb NOT NULL,
  creado_por bigint REFERENCES seguridad.usuarios (id),
  creado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_por bigint REFERENCES seguridad.usuarios (id),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  deleted_by bigint REFERENCES seguridad.usuarios (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS paletas_nombre_vivo ON documentos.paletas (lower(nombre)) WHERE deleted_at IS NULL;
