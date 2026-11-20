-- 029 · Pacientes (pacientes-5): cargo y área del trabajador en su empresa (salud ocupacional). Se piden en el alta en
-- 3 pasos (Empresa → Documento → Datos) y en el formulario completo, y la evaluación médica nueva los toma para
-- «Puesto» y «Departamento». No existen en el CRM PHP. Idempotente; no toca datos.
ALTER TABLE clinico.pacientes ADD COLUMN IF NOT EXISTS cargo text;
ALTER TABLE clinico.pacientes ADD COLUMN IF NOT EXISTS area text;
