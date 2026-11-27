-- Investigación DGII (docs/auditoria/flujo-2-anulaciones.md, «Investigación DGII»):
-- 3) «enviando»: cuándo se intentó mandar un e-CF (se guarda ANTES de hablar con la DGII). Si el intento se cortó, antes de
--    reenviarlo o anularlo se consulta a la DGII si llegó (TrackId por e-NCF).
ALTER TABLE finanzas.ecf_envios ADD COLUMN IF NOT EXISTS envio_intentado_en timestamptz;
-- 2) Lo que dijo la DGII de la secuencia al rechazar: si quedó utilizada, el e-NCF no se reutiliza ni se anula con ANECF.
ALTER TABLE finanzas.ecf_envios ADD COLUMN IF NOT EXISTS secuencia_utilizada boolean;
