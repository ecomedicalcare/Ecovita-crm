-- 168 · Ponche pon-5: enlace propio de la tablet por sede, sin iniciar sesión (Carlos, 26-dic-2026). Idempotente.
-- `llave_huella` es el SHA-256 de la llave: el enlace se ve una sola vez, al crearlo. Uno vigente por sede; cambiarlo o
-- quitarlo deja fuera a las tabletas que lo tenían.
CREATE TABLE IF NOT EXISTS nomina.tabletas_ponche (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  sucursal_id  bigint NOT NULL REFERENCES finanzas.sucursales(id),
  llave_huella text NOT NULL,
  ultimo_uso   timestamptz,
  creado_por   bigint REFERENCES seguridad.usuarios(id),
  creado_en    timestamptz NOT NULL DEFAULT now(),
  deleted_at   timestamptz,
  deleted_by   bigint REFERENCES seguridad.usuarios(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS tabletas_ponche_sede_uq ON nomina.tabletas_ponche (sucursal_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS tabletas_ponche_llave_uq ON nomina.tabletas_ponche (llave_huella);
