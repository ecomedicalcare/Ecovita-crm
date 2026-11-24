-- 042 · Finanzas, ronda fin-3 (docs/plan-finanzas.md): Maestros › Contactos. finanzas.contactos (nació con los proveedores
-- de Inventario, 037) pasa a ser el maestro único de clientes y proveedores: persona física o jurídica, comprobante que se
-- le emite por defecto, límite de crédito, moneda y el vínculo con un paciente o una empresa de Salud ocupacional (así un
-- paciente o una empresa son clientes sin duplicarlos). Idempotente; no cambia datos existentes.
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS persona text NOT NULL DEFAULT 'juridica';
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS tipo_ncf text;
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS limite_credito numeric(14,2) NOT NULL DEFAULT 0;
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS moneda text NOT NULL DEFAULT 'DOP';
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS paciente_id bigint;
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS empresa_id bigint;
ALTER TABLE finanzas.contactos ADD COLUMN IF NOT EXISTS deleted_by bigint;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contactos_persona_ck') THEN
    ALTER TABLE finanzas.contactos ADD CONSTRAINT contactos_persona_ck CHECK (persona IN ('fisica', 'juridica'));
  END IF;
END $$;
CREATE UNIQUE INDEX IF NOT EXISTS contactos_paciente_uq ON finanzas.contactos (paciente_id) WHERE paciente_id IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS contactos_empresa_uq ON finanzas.contactos (empresa_id) WHERE empresa_id IS NOT NULL AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS contactos_rnc_idx ON finanzas.contactos (regexp_replace(coalesce(rnc, ''), '\D', '', 'g')) WHERE deleted_at IS NULL;
