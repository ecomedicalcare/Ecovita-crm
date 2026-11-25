-- fin-4c: Caja (reemplaza la de Facturación del CRM, caja_sesiones). Un turno por usuario: se abre con el fondo, los
-- cobros del turno quedan enlazados (ventas.cobros.caja_sesion_id) y al cerrar se cuenta el efectivo (con o sin el
-- desglose de billetes y monedas) contra lo esperado = fondo + efectivo cobrado; la diferencia queda registrada.
-- (El CRM comparaba el contado solo contra el efectivo cobrado, sin el fondo: corregido.)
CREATE TABLE IF NOT EXISTS ventas.caja_sesiones (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  numero           text        NOT NULL,                   -- CAJ-2026-00001
  usuario_id       bigint      NOT NULL,
  estado           text        NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'cerrada')),
  abierta_en       timestamptz NOT NULL DEFAULT now(),
  fondo            numeric(14,2) NOT NULL DEFAULT 0 CHECK (fondo >= 0),
  notas_apertura   text,
  cerrada_en       timestamptz,
  cerrada_por      bigint,
  esperado_efectivo numeric(14,2),
  contado_efectivo numeric(14,2),
  diferencia       numeric(14,2),
  totales          jsonb,                                  -- {efectivo, tarjeta, transferencia, cheque, seguro, otro, total, cobros}
  conteo           jsonb,                                  -- {"2000": 3, "1000": 5, …} billetes y monedas
  notas_cierre     text,
  reabierta_en     timestamptz,
  reabierta_por    bigint,
  motivo_reapertura text
);
CREATE UNIQUE INDEX IF NOT EXISTS caja_una_abierta ON ventas.caja_sesiones (usuario_id) WHERE estado = 'abierta';
CREATE INDEX IF NOT EXISTS caja_sesiones_fecha ON ventas.caja_sesiones (abierta_en DESC);
CREATE INDEX IF NOT EXISTS cobros_caja ON ventas.cobros (caja_sesion_id) WHERE caja_sesion_id IS NOT NULL;
