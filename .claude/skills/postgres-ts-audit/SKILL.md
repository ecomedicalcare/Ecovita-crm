---
name: postgres-ts-audit
description: Auditoría de PostgreSQL + TypeScript en la API de Ecognia (lib/pg.ts detrás de PgBouncer en SmarterASP). Úsala al revisar consultas lentas, N+1 (await de sel/uno/ej dentro de un for), paginación con OFFSET, búsquedas ILIKE sin índice trigram, índices que faltan, timeouts, pool y transacciones, y al escribir el SQL de índices de la fase arq-3 de docs/plan-auditoria-arquitectura.md. Complementa supabase-postgres-best-practices.
---

# Auditoría PostgreSQL + TypeScript (Ecognia)

Manda `CLAUDE.md`, `docs/postgres/plan.md` y la skill `ecognia-arquitectura`.

## Lo que se revisa
1. **N+1:** `await sel|uno|ej(` dentro de `for`/`map`. En lecturas se reemplaza por una consulta con `= ANY(:ids)` o un
   JOIN; en escrituras por un `INSERT … SELECT FROM unnest(:a::int[], :b::text[])` dentro de `tx`.
2. **Paginación:** `OFFSET` grande en listas que crecen (citas, ventas, pacientes) → keyset (`WHERE (fecha, id) < (:f, :id)`).
3. **Búsqueda:** `ILIKE '%' || :q || '%'` necesita índice GIN `gin_trgm_ops` sobre la expresión exacta (con
   `sistema.sin_tildes(...)` si la consulta la usa), o no sirve.
4. **Índices:** cada `WHERE`/`ORDER BY` frecuente tiene índice compuesto en el orden de la igualdad primero y el rango
   después; las listas con `deleted_at IS NULL` usan índice **parcial** `WHERE deleted_at IS NULL`. FK sin índice = alerta.
5. **Aislamiento:** hoy Ecognia es una instalación por clínica (sin `tenant_id`). Donde exista `empresa_id`,
   `clinica_id`, `sede_id` o `medico_id` de alcance, toda consulta lo filtra en el servicio, nunca solo en la web.
6. **PgBouncer (transaction mode):** sin sentencias preparadas con nombre, sin `SET` de sesión fuera de `tx` (usa
   `SET LOCAL`), sin `LISTEN`, sin cursores ni advisory locks de sesión (solo `pg_advisory_xact_lock`).
7. **Timeouts:** `query_timeout` del cliente no detiene la consulta en el servidor; hace falta `statement_timeout`
   (rol o `SET LOCAL`) y `idle_in_transaction_session_timeout`.
8. **Pool:** `max` pequeño (PgBouncer multiplexa); cada `connect()` con `release()` en `finally` (ya lo hace `tx`).

## Índices en producción
Solo con una migración nueva `sql/pg/NNN-*.sql`. `CREATE INDEX CONCURRENTLY IF NOT EXISTS` **no puede ir dentro de una
transacción**: confirma que `tools/sql-pg.mjs` corre ese archivo sin `BEGIN`, o sepáralo en su propio archivo. Antes de
proponer un índice, pega el `EXPLAIN (ANALYZE, BUFFERS)` de la consulta con la base ficticia.
