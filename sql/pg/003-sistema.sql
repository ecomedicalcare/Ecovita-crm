-- 003 · Sistema: configuración de la clínica (clave/valor tipado).
CREATE TABLE IF NOT EXISTS sistema.configuracion (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  clave          text NOT NULL UNIQUE,
  valor          text,
  tipo           text NOT NULL DEFAULT 'string' CHECK (tipo IN ('string','int','bool','json','text')),
  categoria      text,
  descripcion    text,
  editable_ui    boolean NOT NULL DEFAULT true,
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  actualizado_por bigint,
  legacy_id      bigint UNIQUE
);
