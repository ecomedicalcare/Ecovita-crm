-- 182 · La bitácora solo crece (Carlos, 1-ene-2027; auditoría de seguridad, Nivel 6). Idempotente.
-- Una fila de sistema.auditoria no se cambia ni se borra desde la aplicación. Las herramientas de mantenimiento
-- (tools/respaldos/restaurar.mjs y tools/limpiar-datos.mjs) apagan estos disparadores mientras trabajan y los vuelven a encender.

CREATE OR REPLACE FUNCTION sistema.bitacora_solo_crece() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'La bitácora no se cambia ni se borra (%).', TG_OP USING ERRCODE = 'insufficient_privilege';
END $$;

DROP TRIGGER IF EXISTS auditoria_solo_crece ON sistema.auditoria;
CREATE TRIGGER auditoria_solo_crece BEFORE UPDATE OR DELETE ON sistema.auditoria FOR EACH ROW EXECUTE FUNCTION sistema.bitacora_solo_crece();
DROP TRIGGER IF EXISTS auditoria_no_se_vacia ON sistema.auditoria;
CREATE TRIGGER auditoria_no_se_vacia BEFORE TRUNCATE ON sistema.auditoria FOR EACH STATEMENT EXECUTE FUNCTION sistema.bitacora_solo_crece();
