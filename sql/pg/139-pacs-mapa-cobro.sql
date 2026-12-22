-- 139 · map-2b (plan docs/plan-informe-pacs.md §5; D3 de Carlos y su decisión del 22-dic-2026: «Por facturar»).
-- El mapeo que el médico agrega sin estar en la orden del estudio deja su propia orden clínica «Por facturar»
-- (origen sin_factura, con el ítem «Mapeo vascular» de su región). Sale en Ventas › Caja › Por facturar y en la cita
-- de la Agenda; al facturar ese ítem al paciente, la línea adopta la orden. El informe se firma igual, pero no se
-- entrega (envío, PDF final, QR y portal) hasta que la orden del mapeo deje entregar. Idempotente.
ALTER TABLE pacs.mapas ADD COLUMN IF NOT EXISTS orden_id bigint REFERENCES clinico.ordenes (id);
CREATE INDEX IF NOT EXISTS mapas_orden_idx ON pacs.mapas (orden_id) WHERE orden_id IS NOT NULL;
