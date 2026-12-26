-- 159 · eco-7: la IA de pago de Eco, opcional y con tope. Una fila por pregunta mandada: quién, qué modelo y cuánto costó
-- (dólares). Nunca la pregunta ni la respuesta. `reservado` = se está preguntando y aparta el costo más alto posible, para que
-- varias a la vez no pasen del tope; al contestar queda el costo real. Idempotente.
CREATE TABLE IF NOT EXISTS sistema.eco_ia_uso (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  usuario_id  bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  proveedor   text NOT NULL,
  modelo      text NOT NULL,
  estado      text NOT NULL DEFAULT 'reservado' CHECK (estado IN ('reservado', 'hecho', 'fallo')),
  entrada     integer NOT NULL DEFAULT 0,
  salida      integer NOT NULL DEFAULT 0,
  costo_usd   numeric(10, 6) NOT NULL DEFAULT 0 CHECK (costo_usd >= 0),
  creado_en   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS eco_ia_uso_creado_idx ON sistema.eco_ia_uso (creado_en);
CREATE INDEX IF NOT EXISTS eco_ia_uso_usuario_idx ON sistema.eco_ia_uso (usuario_id, creado_en);
