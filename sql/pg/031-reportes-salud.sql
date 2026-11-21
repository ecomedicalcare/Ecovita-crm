-- 031 · Reporte de salud (reporte-salud-2): reportes EMITIDOS. Al emitir se guarda qué se reportó (filtros y modo), un
-- resumen (evaluados, índice, clasificación), las recomendaciones que el médico revisó o editó (M5), el médico que firma
-- (M6) y el token del QR de verificación pública. No existe en el CRM PHP. El PDF no se guarda: se vuelve a armar con lo
-- guardado. Idempotente; no toca datos.
CREATE TABLE IF NOT EXISTS ocupacional.reportes_salud (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo           text NOT NULL UNIQUE,
  empresa_id       bigint REFERENCES ocupacional.empresas(id) ON DELETE SET NULL,
  modo             text NOT NULL DEFAULT 'empresa' CHECK (modo IN ('interno', 'empresa')),
  filtros          jsonb NOT NULL,
  resumen          jsonb NOT NULL,
  recomendaciones  jsonb NOT NULL DEFAULT '[]'::jsonb,
  medico_id        bigint REFERENCES clinico.medicos(id) ON DELETE SET NULL,
  qr_token         text NOT NULL UNIQUE,
  emitido_por      bigint,
  emitido_en       timestamptz NOT NULL DEFAULT now(),
  anulado_en       timestamptz,
  anulado_por      bigint,
  motivo_anulacion text,
  deleted_at       timestamptz
);
CREATE INDEX IF NOT EXISTS reportes_salud_empresa_idx ON ocupacional.reportes_salud (empresa_id, emitido_en DESC) WHERE deleted_at IS NULL;
