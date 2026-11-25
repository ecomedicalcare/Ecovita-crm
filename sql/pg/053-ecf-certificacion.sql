-- 053 · Finanzas, ronda fin-6 (docs/plan-finanzas.md): avance de la certificación como emisor electrónico (12 pasos de la
-- DGII). Una fila por paso marcado: estado, nota, número de solicitud o referencia, fecha y quién lo marcó. Los pasos
-- automáticos se calculan con los datos del sistema; aquí queda lo que se hizo en la Oficina Virtual. Idempotente.
CREATE TABLE IF NOT EXISTS finanzas.ecf_certificacion (
  paso            text        PRIMARY KEY,
  estado          text        NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'en_curso', 'listo')),
  nota            text,
  referencia      text,
  fecha           date,
  actualizado_por bigint,
  actualizado_en  timestamptz NOT NULL DEFAULT now()
);
