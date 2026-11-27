-- ag-2b / H1 (docs/auditoria/agenda-2-cierre.md): lo cobrado en la Agenda sin factura entra al turno de caja de quien
-- cobra (manda el cierre de Ventas). agenda.cita_pagos (existía vacía) pasa a ser el registro de esos cobros: turno,
-- método, quién, y su anulación (si el turno ya cerró, la devolución queda en el turno abierto de quien anula, como H8).
ALTER TABLE agenda.cita_pagos ADD COLUMN IF NOT EXISTS caja_sesion_id bigint REFERENCES ventas.caja_sesiones (id);
ALTER TABLE agenda.cita_pagos ADD COLUMN IF NOT EXISTS metodo text;
ALTER TABLE agenda.cita_pagos ADD COLUMN IF NOT EXISTS creado_por bigint REFERENCES seguridad.usuarios (id);
ALTER TABLE agenda.cita_pagos ADD COLUMN IF NOT EXISTS anulado_en timestamptz;
ALTER TABLE agenda.cita_pagos ADD COLUMN IF NOT EXISTS anulado_caja_sesion_id bigint REFERENCES ventas.caja_sesiones (id);
CREATE INDEX IF NOT EXISTS cita_pagos_turno_idx ON agenda.cita_pagos (caja_sesion_id) WHERE caja_sesion_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS cita_pagos_devolucion_idx ON agenda.cita_pagos (anulado_caja_sesion_id) WHERE anulado_caja_sesion_id IS NOT NULL;
