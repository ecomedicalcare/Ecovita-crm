-- 096 · arq-3a (Carlos, 9-dic-2026, docs/plan-auditoria-arquitectura.md): tiempos límite en el servidor.
-- El tope de 120 s de la API (PG_QUERY_TIMEOUT_MS) solo corta en Node: la consulta seguía corriendo en PostgreSQL y
-- ocupaba una de las pocas conexiones. Con el rol de la API, el servidor también la corta, y una transacción olvidada
-- abierta se cierra sola. Va en el rol (no en la sesión) porque PgBouncer en modo transacción no conserva un SET.
-- Lo largo (migraciones, padrón de la DGII) lo amplía con SET LOCAL dentro de su transacción.
-- Si el rol no puede cambiarse a sí mismo, solo avisa: la API sigue con su tope de 120 s.
DO $$
BEGIN
  EXECUTE format('ALTER ROLE %I SET statement_timeout = %L', current_user, '120s');
  EXECUTE format('ALTER ROLE %I SET idle_in_transaction_session_timeout = %L', current_user, '60s');
  EXECUTE format('ALTER ROLE %I SET lock_timeout = %L', current_user, '15s');
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'arq-3a: el rol % no puede fijar sus tiempos límite; pídelo al proveedor (statement_timeout 120s, idle_in_transaction_session_timeout 60s, lock_timeout 15s).', current_user;
END $$;
