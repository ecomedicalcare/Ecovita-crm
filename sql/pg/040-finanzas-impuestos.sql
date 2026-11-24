-- 040 · Finanzas, ronda fin-1 (docs/plan-finanzas.md): catálogo de impuestos y retenciones de República Dominicana.
-- Lo usan Ventas, Compras, Contabilidad y los reportes DGII. Se siembran los de siempre; cada clínica los ajusta en
-- Configuraciones › Finanzas › Impuestos. Los servicios de salud están exentos de ITBIS (Código Tributario, art. 344),
-- por eso «Exento» es el predeterminado de ventas y el ITBIS 18 % el de compras. Idempotente.
CREATE TABLE IF NOT EXISTS finanzas.impuestos (
  id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo                text        NOT NULL,
  nombre                text        NOT NULL,
  tipo                  text        NOT NULL CHECK (tipo IN ('itbis', 'isc', 'propina', 'ret_itbis', 'ret_isr', 'otro')),
  tasa                  numeric(7,3) NOT NULL CHECK (tasa >= 0 AND tasa <= 100),
  aplica_a              text        NOT NULL DEFAULT 'ambos' CHECK (aplica_a IN ('ventas', 'compras', 'ambos')),
  predeterminado_ventas boolean     NOT NULL DEFAULT false,
  predeterminado_compras boolean    NOT NULL DEFAULT false,
  activo                boolean     NOT NULL DEFAULT true,
  orden                 integer     NOT NULL DEFAULT 0,
  nota                  text,
  creado_por            bigint,
  creado_en             timestamptz NOT NULL DEFAULT now(),
  actualizado_en        timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,
  deleted_by            bigint
);
CREATE UNIQUE INDEX IF NOT EXISTS impuestos_codigo_uq ON finanzas.impuestos (lower(codigo)) WHERE deleted_at IS NULL;
DROP TRIGGER IF EXISTS impuestos_tocar ON finanzas.impuestos;
CREATE TRIGGER impuestos_tocar BEFORE UPDATE ON finanzas.impuestos FOR EACH ROW EXECUTE FUNCTION sistema.tocar();

INSERT INTO finanzas.impuestos (codigo, nombre, tipo, tasa, aplica_a, predeterminado_ventas, predeterminado_compras, orden, nota)
SELECT v.* FROM (VALUES
  ('EXENTO', 'Exento de ITBIS', 'itbis', 0, 'ambos', true, false, 1, 'Servicios de salud y otros bienes y servicios exentos'),
  ('ITBIS18', 'ITBIS 18 %', 'itbis', 18, 'ambos', false, true, 2, 'Tasa general'),
  ('ITBIS16', 'ITBIS 16 %', 'itbis', 16, 'ambos', false, false, 3, 'Tasa reducida (algunos alimentos procesados)'),
  ('PROPINA10', 'Propina legal 10 %', 'propina', 10, 'ventas', false, false, 4, 'Solo si el negocio la cobra'),
  ('RET-ITBIS30', 'Retención ITBIS 30 %', 'ret_itbis', 30, 'compras', false, false, 10, 'Servicios de personas jurídicas (Norma 02-05)'),
  ('RET-ITBIS100', 'Retención ITBIS 100 %', 'ret_itbis', 100, 'compras', false, false, 11, 'Servicios de personas físicas'),
  ('RET-ISR2', 'Retención ISR 2 %', 'ret_isr', 2, 'compras', false, false, 12, 'Pagos del Estado y algunos servicios'),
  ('RET-ISR10', 'Retención ISR 10 %', 'ret_isr', 10, 'compras', false, false, 13, 'Honorarios y servicios de personas físicas'),
  ('RET-ISR27', 'Retención ISR 27 %', 'ret_isr', 27, 'compras', false, false, 14, 'Pagos al exterior')
) AS v(codigo, nombre, tipo, tasa, aplica_a, predeterminado_ventas, predeterminado_compras, orden, nota)
WHERE NOT EXISTS (SELECT 1 FROM finanzas.impuestos i WHERE lower(i.codigo) = lower(v.codigo));
