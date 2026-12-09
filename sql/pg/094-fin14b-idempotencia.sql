-- 094 · fin-14b · Idempotencia (docs/plan-finanzas.md fin-14; principios de docs/finanzas-traspaso-claude-code.md).
-- Cada escritura de Finanzas llega con una clave única (`Idempotency-Key`). La primera vez se hace y se guarda su
-- respuesta; si la misma clave vuelve (doble clic, la red que reintenta, el token renovado), se devuelve esa respuesta y no
-- se crea otra factura, cobro, compra, pago, gasto, movimiento ni asiento. Se borran a los 7 días. Idempotente.
CREATE TABLE IF NOT EXISTS seguridad.idempotencia (
  usuario_id   bigint      NOT NULL REFERENCES seguridad.usuarios (id),
  clave        uuid        NOT NULL,
  accion       text        NOT NULL,                       -- p. ej. ventas.cobrar: la misma clave no sirve para otra acción
  huella       text        NOT NULL,                       -- sha-256 del cuerpo: la misma clave con otros datos se rechaza
  estado       text        NOT NULL DEFAULT 'en_curso' CHECK (estado IN ('en_curso', 'hecho')),
  respuesta    jsonb,
  creado_en    timestamptz NOT NULL DEFAULT now(),
  terminado_en timestamptz,
  PRIMARY KEY (usuario_id, clave)
);
CREATE INDEX IF NOT EXISTS idempotencia_creado_idx ON seguridad.idempotencia (creado_en);
