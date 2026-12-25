-- 118 · hon-3a (docs/propuesta-hon3.md, L1–L12 aprobadas por Carlos el 16-dic-2026): liquidaciones mensuales de
-- honorarios. Cada liquidación congela sus partes (L2): una parte liquidada no vuelve a entrar en otra; lo que llega
-- tarde o cambia de monto entra como ajuste en la siguiente (L3). Ajustes manuales y objeciones del médico (L6, L7).
-- La compra, el comprobante y el pago (L9, L10) llegan en hon-3b. Idempotente.

CREATE TABLE IF NOT EXISTS nomina.honorario_liquidaciones (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  medico_id        bigint NOT NULL REFERENCES clinico.medicos(id),
  mes              date NOT NULL CHECK (extract(day FROM mes) = 1),
  hasta            date NOT NULL,
  estado           text NOT NULL DEFAULT 'calculada' CHECK (estado IN ('borrador', 'calculada', 'aprobada', 'pagada', 'anulada')),
  persona          text NOT NULL DEFAULT 'fisica' CHECK (persona IN ('fisica', 'sociedad')),
  rnc              text,
  emite_comprobante boolean NOT NULL DEFAULT false,
  produccion       numeric(14,2) NOT NULL DEFAULT 0,  -- honorario de las partes del mes
  ajustes_previos  numeric(14,2) NOT NULL DEFAULT 0,  -- L3: lo que llegó tarde de meses ya liquidados
  minimo           numeric(14,2),                     -- L4: mínimo del acuerdo vigente
  complemento      numeric(14,2) NOT NULL DEFAULT 0,
  manuales         numeric(14,2) NOT NULL DEFAULT 0,  -- L7
  bruto            numeric(14,2) NOT NULL DEFAULT 0,
  retencion_pct    numeric(6,3) NOT NULL DEFAULT 0,   -- L8: la vigente al calcular; hon-3b la confirma a la fecha del pago
  retencion        numeric(14,2) NOT NULL DEFAULT 0,
  neto             numeric(14,2) NOT NULL DEFAULT 0,
  calculada_por    bigint REFERENCES seguridad.usuarios(id),
  calculada_en     timestamptz NOT NULL DEFAULT now(),
  aprobada_por     bigint REFERENCES seguridad.usuarios(id),
  aprobada_en      timestamptz,
  anulada_por      bigint REFERENCES seguridad.usuarios(id),
  anulada_en       timestamptz,
  motivo_anulacion text,
  compra_id        bigint,                            -- hon-3b: la compra del médico (L10)
  ncf              text,                              -- hon-3b: su comprobante (L9)
  deleted_at       timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS honorario_liq_uq ON nomina.honorario_liquidaciones (medico_id, mes)
  WHERE estado <> 'anulada' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS honorario_liq_mes_idx ON nomina.honorario_liquidaciones (mes) WHERE deleted_at IS NULL;

-- L2: la foto de cada parte. `parte` es el id de la producción (hon-2b); un ajuste por cambio de monto repite la parte.
CREATE TABLE IF NOT EXISTS nomina.honorario_liq_partes (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  liquidacion_id bigint NOT NULL REFERENCES nomina.honorario_liquidaciones(id),
  parte          text NOT NULL,
  clave          text NOT NULL,
  fecha          date NOT NULL,
  servicio       text NOT NULL,
  origen         text NOT NULL CHECK (origen IN ('paciente', 'ars')),
  ars            text,
  cantidad       numeric(10,2) NOT NULL DEFAULT 1,
  base           numeric(14,2) NOT NULL,
  insumos        numeric(14,2) NOT NULL DEFAULT 0,  -- lo descontado de verdad
  honorario      numeric(14,2) NOT NULL,
  motivo         text NOT NULL,
  ajuste         boolean NOT NULL DEFAULT false,
  excluida       boolean NOT NULL DEFAULT false,
  liberada       boolean NOT NULL DEFAULT false     -- la liquidación se anuló: la parte vuelve a la producción
);
CREATE INDEX IF NOT EXISTS honorario_liq_partes_liq_idx ON nomina.honorario_liq_partes (liquidacion_id);
CREATE INDEX IF NOT EXISTS honorario_liq_partes_parte_idx ON nomina.honorario_liq_partes (parte) WHERE NOT liberada;
CREATE INDEX IF NOT EXISTS honorario_liq_partes_clave_idx ON nomina.honorario_liq_partes (clave) WHERE NOT liberada;

-- L6 y L7: ajustes manuales (monto y motivo) y objeciones del médico (con su resolución).
CREATE TABLE IF NOT EXISTS nomina.honorario_liq_lineas (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  liquidacion_id bigint NOT NULL REFERENCES nomina.honorario_liquidaciones(id),
  tipo           text NOT NULL CHECK (tipo IN ('ajuste', 'objecion')),
  monto          numeric(14,2),
  motivo         text NOT NULL CHECK (length(motivo) BETWEEN 3 AND 500),
  estudio        text CHECK (estudio IS NULL OR length(estudio) <= 200),
  estado         text CHECK (estado IS NULL OR estado IN ('pendiente', 'ajustada', 'se_mantiene')),
  resolucion     text CHECK (resolucion IS NULL OR length(resolucion) <= 500),
  objecion_id    bigint REFERENCES nomina.honorario_liq_lineas(id),  -- el ajuste que resolvió una objeción
  creado_por     bigint REFERENCES seguridad.usuarios(id),
  creado_en      timestamptz NOT NULL DEFAULT now(),
  resuelto_por   bigint REFERENCES seguridad.usuarios(id),
  resuelto_en    timestamptz,
  deleted_at     timestamptz,
  deleted_by     bigint REFERENCES seguridad.usuarios(id)
);
CREATE INDEX IF NOT EXISTS honorario_liq_lineas_liq_idx ON nomina.honorario_liq_lineas (liquidacion_id) WHERE deleted_at IS NULL;
