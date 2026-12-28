-- 170 · Tanda S1 de la auditoría del 27-dic-2026 (seguridad y servidor).
-- LAT-003: una consulta podía ocupar una conexión del pool hasta 120 s. El
-- servidor la corta ahora a los 30 s. Lo largo ya amplía su tope con SET LOCAL dentro de su transacción (migraciones,
-- padrón de la DGII, respaldos), así que no le afecta. Si el rol no puede cambiarse a sí mismo, solo avisa.
DO $$
BEGIN
  EXECUTE format('ALTER ROLE %I SET statement_timeout = %L', current_user, '30s');
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'LAT-003: el rol % no puede fijar su statement_timeout; pídelo al proveedor (30s).', current_user;
END $$;

-- LAT-009: la lista de Inventario sembraba los lotes en cada lectura. Se hace una vez aquí; las escrituras siembran su
-- artículo antes de moverlo.
SELECT inventario.sembrar_lotes(NULL);
