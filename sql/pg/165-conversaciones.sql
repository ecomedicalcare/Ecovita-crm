-- 165 · eco-8b (Carlos, 26-dic-2026): la recepcionista contesta por WhatsApp y por Instagram. `conversaciones` es un hilo por persona
-- y canal; `conversacion_mensajes`, lo que se dijo. Solo texto: los audios, fotos y archivos no se descargan. Todo se borra a los
-- 90 días (modulos/conversaciones/datos.ts › purgarConversaciones). Idempotente.
CREATE TABLE IF NOT EXISTS sistema.conversaciones (
  id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  canal             text NOT NULL CHECK (canal IN ('whatsapp', 'instagram')),
  -- El teléfono en WhatsApp (o el id de Meta si la persona lo oculta) y el id de la persona en Instagram
  contacto          text NOT NULL,
  meta_id           text,
  nombre            text NOT NULL DEFAULT '',
  -- «persona»: la recepcionista se calla y contesta alguien de la clínica
  estado            text NOT NULL DEFAULT 'auto' CHECK (estado IN ('auto', 'persona')),
  pendiente         boolean NOT NULL DEFAULT false,
  contexto          jsonb NOT NULL DEFAULT '{}',
  avisada           boolean NOT NULL DEFAULT false,
  atiende_id        bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  persona_en        timestamptz,
  ultima_entrante_en timestamptz,
  ultimo_en         timestamptz NOT NULL DEFAULT now(),
  creado_en         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (canal, contacto)
);
CREATE INDEX IF NOT EXISTS conversaciones_ultimo_idx ON sistema.conversaciones (ultimo_en DESC);
CREATE INDEX IF NOT EXISTS conversaciones_pendiente_idx ON sistema.conversaciones (ultimo_en DESC) WHERE pendiente;
CREATE INDEX IF NOT EXISTS conversaciones_meta_idx ON sistema.conversaciones (canal, meta_id) WHERE meta_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS conversaciones_atiende_idx ON sistema.conversaciones (atiende_id) WHERE atiende_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS sistema.conversacion_mensajes (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  conversacion_id bigint NOT NULL REFERENCES sistema.conversaciones (id) ON DELETE CASCADE,
  autor           text NOT NULL CHECK (autor IN ('paciente', 'recepcionista', 'persona')),
  usuario_id      bigint REFERENCES seguridad.usuarios (id) ON DELETE SET NULL,
  texto           text NOT NULL,
  -- El id que le pone Meta: evita contestar dos veces el mismo mensaje
  externo_id      text UNIQUE,
  estado          text NOT NULL DEFAULT 'recibido' CHECK (estado IN ('recibido', 'enviando', 'enviado', 'entregado', 'leido', 'fallido')),
  error           text,
  creado_en       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversacion_mensajes_hilo_idx ON sistema.conversacion_mensajes (conversacion_id, id);
CREATE INDEX IF NOT EXISTS conversacion_mensajes_creado_idx ON sistema.conversacion_mensajes (creado_en);
CREATE INDEX IF NOT EXISTS conversacion_mensajes_usuario_idx ON sistema.conversacion_mensajes (usuario_id) WHERE usuario_id IS NOT NULL;
