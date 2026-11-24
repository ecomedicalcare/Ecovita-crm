-- 039 · Communication Hub, hub-3 (pedido de Carlos, 24-nov-2026): hasta 3 proveedores por canal (SMS, WhatsApp, correo)
-- con cambio automático al siguiente cuando uno agota su cuota, y aviso en la campanita.
-- sistema.proveedores_uso: cuántos mensajes salió por cada proveedor (ranura 1–3) cada día, para el límite diario/mensual.
-- sistema.proveedores_agotados: el proveedor que se quedó sin cuota (por su límite o porque el proveedor lo dijo), hasta
-- cuándo se salta y si alguien lo reactivó a mano (deleted_at). notificaciones_log anota por qué proveedor salió. Idempotente.
CREATE TABLE IF NOT EXISTS sistema.proveedores_uso (
  canal  text    NOT NULL CHECK (canal IN ('sms', 'whatsapp', 'correo')),
  slot   integer NOT NULL CHECK (slot BETWEEN 1 AND 3),
  dia    date    NOT NULL,
  n      integer NOT NULL DEFAULT 0,
  PRIMARY KEY (canal, slot, dia)
);

CREATE TABLE IF NOT EXISTS sistema.proveedores_agotados (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  canal       text        NOT NULL CHECK (canal IN ('sms', 'whatsapp', 'correo')),
  slot        integer     NOT NULL CHECK (slot BETWEEN 1 AND 3),
  proveedor   text        NOT NULL,
  motivo      text        NOT NULL,
  siguiente   text,
  desde       timestamptz NOT NULL DEFAULT now(),
  hasta       timestamptz NOT NULL,
  deleted_at  timestamptz,
  deleted_by  bigint
);
CREATE INDEX IF NOT EXISTS proveedores_agotados_activos_idx ON sistema.proveedores_agotados (canal, slot, hasta) WHERE deleted_at IS NULL;

ALTER TABLE sistema.notificaciones_log ADD COLUMN IF NOT EXISTS proveedor text;
