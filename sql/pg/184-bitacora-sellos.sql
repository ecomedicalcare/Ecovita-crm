-- 184 · Sello diario de la bitácora (Carlos, 1-ene-2027; auditoría de seguridad, Nivel 7). Idempotente.
-- Cada día se guarda la huella SHA-256 de las filas de sistema.auditoria, encadenada con la del sello anterior. Si alguien
-- cambia o borra una fila por fuera de la aplicación, la huella deja de cuadrar. El respaldo diario se lleva una copia.
-- La 183 es de otra ronda en curso.

CREATE TABLE IF NOT EXISTS sistema.auditoria_sellos (
  hasta    date PRIMARY KEY,
  desde    date,
  filas    integer NOT NULL,
  anterior text NOT NULL,
  huella   text NOT NULL,
  creado_en timestamptz NOT NULL DEFAULT now()
);
COMMENT ON COLUMN sistema.auditoria_sellos.desde IS 'Primer día que cubre; vacío en el primer sello, que cubre todo lo anterior';

DROP TRIGGER IF EXISTS sellos_solo_crecen ON sistema.auditoria_sellos;
CREATE TRIGGER sellos_solo_crecen BEFORE UPDATE OR DELETE ON sistema.auditoria_sellos FOR EACH ROW EXECUTE FUNCTION sistema.bitacora_solo_crece();
DROP TRIGGER IF EXISTS sellos_no_se_vacian ON sistema.auditoria_sellos;
CREATE TRIGGER sellos_no_se_vacian BEFORE TRUNCATE ON sistema.auditoria_sellos FOR EACH STATEMENT EXECUTE FUNCTION sistema.bitacora_solo_crece();
