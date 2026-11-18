-- 020 · Plantillas rápidas: dónde va cada tipo propio (Recetas u Órdenes y referimientos). Pedido de Carlos: los tipos
-- propios de órdenes (esquema de vacunación, pruebas toxicológicas…) iban siempre a Recetas. Los de fábrica no cambian.
ALTER TABLE documentos.indicacion_plantillas ADD COLUMN IF NOT EXISTS ambito text;
-- Los dos que ya existen como órdenes en el centro pasan a Órdenes (el resto sigue en Recetas; se cambia en Plantillas)
UPDATE documentos.indicacion_plantillas SET ambito = 'ordenes'
 WHERE ambito IS NULL AND deleted_at IS NULL
   AND clave NOT IN ('laboratorio', 'imagen', 'interconsulta', 'reposo', 'dieta', 'general', 'receta')
   AND (nombre ILIKE '%vacunaci%' OR nombre ILIKE '%toxicol%');
