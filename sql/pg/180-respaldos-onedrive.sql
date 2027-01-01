-- 180 · res-2 (docs/plan-respaldos.md): copia de los respaldos y de los archivos subidos en el OneDrive de la clínica.
-- Todo sale ya cifrado del servidor con la clave pública de sistema.respaldo_claves. Idempotente.
CREATE TABLE IF NOT EXISTS sistema.respaldo_nube (
  id            smallint    PRIMARY KEY DEFAULT 1 CHECK (id = 1),   -- una sola conexión
  cuenta        text        NOT NULL,                 -- correo de la cuenta de Microsoft, para mostrarla
  cuenta_id     text        NOT NULL,                 -- inquilino:objeto; si cambia, se empieza de cero
  token         bytea,                                -- permiso de Microsoft, cifrado (lib/cifrado.ts); NULL = desconectada
  conectado_por bigint,
  conectado_en  timestamptz NOT NULL DEFAULT now(),
  reconectar    boolean     NOT NULL DEFAULT false,   -- Microsoft ya no acepta el permiso
  error         text,
  total         integer,                              -- archivos que había en la última vuelta
  completa_en   timestamptz,                          -- última vuelta en que no quedó nada por copiar
  revisada_en   timestamptz,                          -- última vez que se comprobó que las copias siguen allá
  latido_en     timestamptz,                          -- candado: una sola copia a la vez; sin señal 10 minutos, se cortó
  vuelta        uuid                                  -- la copia en curso: una vuelta vieja ya no puede anotar nada
);
CREATE TABLE IF NOT EXISTS sistema.respaldo_archivos (
  ruta        text        PRIMARY KEY,                -- relativa a la carpeta privada
  bytes       bigint      NOT NULL,                   -- del original, para saber si cambió
  modificado  bigint      NOT NULL,                   -- mtime en milisegundos
  huella      text        NOT NULL,                   -- clave con la que se abre
  item        text        NOT NULL,                   -- id en OneDrive
  copia_bytes bigint      NOT NULL,                   -- lo que mide la copia cifrada
  subido_en   timestamptz NOT NULL DEFAULT now(),
  falta_desde timestamptz,                            -- el original ya no está: la copia se borra a los 90 días
  borrado_ok  boolean     NOT NULL DEFAULT false      -- el superadmin confirmó que se borró a propósito
);
ALTER TABLE sistema.respaldos ADD COLUMN IF NOT EXISTS nube_item text;
ALTER TABLE sistema.respaldos ADD COLUMN IF NOT EXISTS nube_en timestamptz;
