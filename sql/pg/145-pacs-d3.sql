-- 145 · pacs-d3 (Carlos 22-dic-2026, tarjeta: «Solo si no hay Worklist»). Si una imagen del equipo llega sin número de
-- estudio pero con el número escrito en el ID del paciente, se une a ese estudio y queda «Confirmar paciente»: no se
-- firma el informe hasta que una persona confirme que es el paciente correcto (P0). Se guarda lo que escribió el equipo.
-- Idempotente.
ALTER TABLE pacs.estudios ADD COLUMN IF NOT EXISTS confirmar_paciente boolean NOT NULL DEFAULT false;
ALTER TABLE pacs.estudios ADD COLUMN IF NOT EXISTS confirmar_id_equipo text;
ALTER TABLE pacs.estudios ADD COLUMN IF NOT EXISTS confirmar_nombre_equipo text;
ALTER TABLE pacs.estudios ADD COLUMN IF NOT EXISTS paciente_confirmado_por bigint REFERENCES seguridad.usuarios (id);
ALTER TABLE pacs.estudios ADD COLUMN IF NOT EXISTS paciente_confirmado_en timestamptz;

-- Vincular el mini PC con un código (Carlos 22-dic-2026, como su otro sistema): vale 10 minutos y una sola vez. El puente
-- lo canjea por su clave; aquí solo se guarda el hash del código.
CREATE TABLE IF NOT EXISTS pacs.puente_codigos (
  id          bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  codigo_hash text        NOT NULL UNIQUE,
  nombre      text        NOT NULL,
  vence_en    timestamptz NOT NULL,
  usado_en    timestamptz,
  puente_id   bigint      REFERENCES pacs.puentes (id),
  creado_por  bigint      REFERENCES seguridad.usuarios (id),
  creado_en   timestamptz NOT NULL DEFAULT now()
);
