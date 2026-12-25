-- 095 · fin-14c · IDOR: identificador público (docs/plan-finanzas.md fin-14; docs/guias/ids-predecibles-idor.md).
-- Las facturas, cobros, asientos, facturas de proveedor, reclamos y lotes de la ARS llevan un `public_id` (UUID v4, no
-- adivinable). Es el que viaja en las URL y la API; el `id` bigint sigue siendo la llave interna y de las llaves foráneas.
-- La API lo resuelve con el alcance del usuario en la misma consulta (`lib/idPublico.ts`) y responde 404 igual si no
-- existe o no le toca. Idempotente. Agregar la columna no dispara los triggers de inmutabilidad de 14a (no es UPDATE).
ALTER TABLE ventas.documentos     ADD COLUMN IF NOT EXISTS public_id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE ventas.cobros         ADD COLUMN IF NOT EXISTS public_id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE contabilidad.asientos ADD COLUMN IF NOT EXISTS public_id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE compras.facturas      ADD COLUMN IF NOT EXISTS public_id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE finanzas.ars_reclamos ADD COLUMN IF NOT EXISTS public_id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE finanzas.ars_lotes    ADD COLUMN IF NOT EXISTS public_id uuid NOT NULL DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX IF NOT EXISTS documentos_public_id_uk   ON ventas.documentos (public_id);
CREATE UNIQUE INDEX IF NOT EXISTS cobros_public_id_uk       ON ventas.cobros (public_id);
CREATE UNIQUE INDEX IF NOT EXISTS asientos_public_id_uk     ON contabilidad.asientos (public_id);
CREATE UNIQUE INDEX IF NOT EXISTS compras_public_id_uk      ON compras.facturas (public_id);
CREATE UNIQUE INDEX IF NOT EXISTS ars_reclamos_public_id_uk ON finanzas.ars_reclamos (public_id);
CREATE UNIQUE INDEX IF NOT EXISTS ars_lotes_public_id_uk    ON finanzas.ars_lotes (public_id);
