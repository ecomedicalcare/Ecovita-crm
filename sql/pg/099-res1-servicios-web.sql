-- res-1 (docs/plan-reservar.md): qué servicios se ofrecen en la reserva en línea (/reservar y la página web de la clínica).
-- * web_visible: se ofrece en línea. Al empezar, encendido solo en los servicios activos que crean su cita al facturarlos
--   (los estudios); los cargos internos quedan apagados. Un ítem nuevo empieza apagado: se publica a propósito.
-- * web_categoria: grupo en el que se muestra (vacío = la categoría del ítem).
-- * web_preparacion: indicaciones para el paciente antes de venir (ayuno, vejiga llena…).
-- * web_destacado: sale primero.
ALTER TABLE finanzas.items ADD COLUMN IF NOT EXISTS web_visible boolean;
ALTER TABLE finanzas.items ADD COLUMN IF NOT EXISTS web_categoria text;
ALTER TABLE finanzas.items ADD COLUMN IF NOT EXISTS web_preparacion text;
ALTER TABLE finanzas.items ADD COLUMN IF NOT EXISTS web_destacado boolean;
UPDATE finanzas.items SET web_visible = (coalesce(tipo_item, 'servicio') = 'servicio' AND coalesce(requiere_cita, true) AND coalesce(activo, true))
  WHERE web_visible IS NULL;
UPDATE finanzas.items SET web_destacado = false WHERE web_destacado IS NULL;
ALTER TABLE finanzas.items ALTER COLUMN web_visible SET DEFAULT false;
ALTER TABLE finanzas.items ALTER COLUMN web_visible SET NOT NULL;
ALTER TABLE finanzas.items ALTER COLUMN web_destacado SET DEFAULT false;
ALTER TABLE finanzas.items ALTER COLUMN web_destacado SET NOT NULL;
