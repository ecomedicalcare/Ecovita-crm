-- Busca la dirección vieja (medicrm.ecomedicc.do) guardada en la base de Ecognia. Solo lee: no cambia nada.
-- Úsese en la consola de PostgreSQL (pgAdmin o psql) sobre la base de producción, después de la mudanza a
-- ecognia.ecomedicc.do (docs/plan-dominios.md §6). Revisa cada columna de texto o JSON de todos los esquemas propios
-- y lista solo las que tienen al menos una fila con «medicrm». Cada fila que salga se corrige a mano desde su
-- pantalla (Configuraciones, plantillas de correo, etc.), no con UPDATE directo.
-- Puede tardar unos segundos: recorre todas las tablas.
SELECT c.table_schema AS esquema, c.table_name AS tabla, c.column_name AS columna, x.filas
FROM information_schema.columns c
JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name AND t.table_type = 'BASE TABLE'
CROSS JOIN LATERAL (
  SELECT (xpath('/row/n/text()', query_to_xml(format(
    'SELECT count(*) AS n FROM %I.%I WHERE %I::text ILIKE %L', c.table_schema, c.table_name, c.column_name, '%medicrm%'
  ), false, true, '')))[1]::text::int AS filas
) x
WHERE c.data_type IN ('text', 'character varying', 'character', 'json', 'jsonb')
  AND c.table_schema NOT IN ('pg_catalog', 'information_schema')
  AND x.filas > 0
ORDER BY 1, 2, 3;
