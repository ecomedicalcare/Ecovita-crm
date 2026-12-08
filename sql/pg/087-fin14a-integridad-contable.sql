-- 087 · fin-14a · Integridad contable en la base (docs/plan-finanzas.md fin-14; principios de docs/finanzas-traspaso-claude-code.md).
-- 1) Montos en numeric(18,2). 2) Lo confirmado no se borra ni se le cambian montos, fecha, número, diario, período ni
-- líneas: se cancela (período abierto) o se revierte con otro asiento. 3) Nada se confirma ni se cancela en un período
-- cerrado. 4) Un asiento confirmado cuadra (debe = haber = total), revisado al final de la transacción.
-- Lo copiado del CRM viejo (legacy_id) no pasa por estas reglas: /migracion lo trae tal cual. Idempotente.

ALTER TABLE contabilidad.asientos ALTER COLUMN total_debe TYPE numeric(18,2), ALTER COLUMN total_haber TYPE numeric(18,2);
ALTER TABLE contabilidad.asientos_detalle ALTER COLUMN debe TYPE numeric(18,2), ALTER COLUMN haber TYPE numeric(18,2);

-- ¿La fecha cae en un período contable o año fiscal cerrado? (la misma regla que periodoDe en agenda/contab.ts)
CREATE OR REPLACE FUNCTION contabilidad.periodo_cerrado(f date) RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM contabilidad.periodos_contables p WHERE f BETWEEN p.fecha_inicio AND p.fecha_fin
                   AND p.deleted_at IS NULL AND coalesce(p.estado, 'abierto') <> 'abierto')
      OR EXISTS (SELECT 1 FROM contabilidad.periodos_fiscales y WHERE f BETWEEN y.fecha_inicio AND y.fecha_fin
                   AND y.deleted_at IS NULL AND coalesce(y.estado, 'abierto') <> 'abierto')
$$;

-- 2) y 3) Cabecera del asiento
CREATE OR REPLACE FUNCTION contabilidad.asiento_guarda() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.estado = 'confirmado' AND OLD.legacy_id IS NULL THEN
      RAISE EXCEPTION 'El asiento % está confirmado: no se borra, se cancela o se revierte.', OLD.numero USING ERRCODE = 'P0001';
    END IF;
    RETURN OLD;
  END IF;
  IF NEW.legacy_id IS NOT NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE' AND OLD.estado = 'confirmado' THEN
    IF NEW.fecha IS DISTINCT FROM OLD.fecha OR NEW.numero IS DISTINCT FROM OLD.numero OR NEW.diario_id IS DISTINCT FROM OLD.diario_id
       OR NEW.total_debe IS DISTINCT FROM OLD.total_debe OR NEW.total_haber IS DISTINCT FROM OLD.total_haber
       OR NEW.periodo_contable_id IS DISTINCT FROM OLD.periodo_contable_id OR NEW.deleted_at IS DISTINCT FROM OLD.deleted_at THEN
      RAISE EXCEPTION 'El asiento % está confirmado: sus montos, fecha y número no cambian. Se corrige con un asiento de reversa.', OLD.numero USING ERRCODE = 'P0001';
    END IF;
    IF NEW.estado NOT IN ('confirmado', 'cancelado') THEN
      RAISE EXCEPTION 'El asiento % está confirmado: no vuelve a borrador.', OLD.numero USING ERRCODE = 'P0001';
    END IF;
    IF NEW.estado = 'cancelado' AND contabilidad.periodo_cerrado(OLD.fecha) THEN
      RAISE EXCEPTION 'El asiento % está en un período cerrado: no se cancela, se revierte con fecha de hoy.', OLD.numero USING ERRCODE = 'P0001';
    END IF;
    RETURN NEW;
  END IF;
  IF NEW.estado = 'confirmado' AND NEW.deleted_at IS NULL AND contabilidad.periodo_cerrado(NEW.fecha) THEN
    RAISE EXCEPTION 'El período de la fecha % está cerrado: no se registran asientos en él.', NEW.fecha USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS asientos_guarda ON contabilidad.asientos;
CREATE TRIGGER asientos_guarda BEFORE INSERT OR UPDATE OR DELETE ON contabilidad.asientos FOR EACH ROW EXECUTE FUNCTION contabilidad.asiento_guarda();

-- 2) Líneas: las de un asiento confirmado no se cambian ni se borran (sí se agregan al crearlo, en la misma transacción)
CREATE OR REPLACE FUNCTION contabilidad.detalle_guarda() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE a record;
BEGIN
  SELECT estado, numero, legacy_id INTO a FROM contabilidad.asientos WHERE id = OLD.asiento_id;
  IF a.estado = 'confirmado' AND a.legacy_id IS NULL AND OLD.legacy_id IS NULL THEN
    RAISE EXCEPTION 'El asiento % está confirmado: sus líneas no cambian. Se corrige con un asiento de reversa.', a.numero USING ERRCODE = 'P0001';
  END IF;
  RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;
DROP TRIGGER IF EXISTS asientos_detalle_guarda ON contabilidad.asientos_detalle;
CREATE TRIGGER asientos_detalle_guarda BEFORE UPDATE OR DELETE ON contabilidad.asientos_detalle FOR EACH ROW EXECUTE FUNCTION contabilidad.detalle_guarda();

-- 4) Cuadre al final de la transacción (las líneas se insertan después de la cabecera)
CREATE OR REPLACE FUNCTION contabilidad.asiento_cuadra() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE aid bigint; a record; d numeric; h numeric;
BEGIN
  -- IF y no CASE: PL/pgSQL revisa los campos de cada rama
  IF TG_TABLE_NAME = 'asientos' THEN aid := NEW.id;
  ELSIF TG_OP = 'DELETE' THEN aid := OLD.asiento_id;
  ELSE aid := NEW.asiento_id;
  END IF;
  SELECT estado, numero, legacy_id, deleted_at, total_debe, total_haber INTO a FROM contabilidad.asientos WHERE id = aid;
  IF NOT FOUND OR a.estado <> 'confirmado' OR a.deleted_at IS NOT NULL OR a.legacy_id IS NOT NULL THEN RETURN NULL; END IF;
  SELECT coalesce(sum(debe), 0), coalesce(sum(haber), 0) INTO d, h FROM contabilidad.asientos_detalle WHERE asiento_id = aid AND deleted_at IS NULL;
  IF abs(d - h) > 0.005 OR abs(d - coalesce(a.total_debe, 0)) > 0.005 OR abs(coalesce(a.total_debe, 0) - coalesce(a.total_haber, 0)) > 0.005 OR d = 0 THEN
    RAISE EXCEPTION 'El asiento % no cuadra: debe %, haber %, total %.', a.numero, d, h, a.total_debe USING ERRCODE = 'P0001';
  END IF;
  RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS asientos_cuadra ON contabilidad.asientos;
CREATE CONSTRAINT TRIGGER asientos_cuadra AFTER INSERT OR UPDATE ON contabilidad.asientos
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION contabilidad.asiento_cuadra();
DROP TRIGGER IF EXISTS asientos_detalle_cuadra ON contabilidad.asientos_detalle;
CREATE CONSTRAINT TRIGGER asientos_detalle_cuadra AFTER INSERT OR UPDATE OR DELETE ON contabilidad.asientos_detalle
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION contabilidad.asiento_cuadra();
