-- Documentos médicos (docmed-1a): el Vademécum del CRM es la tabla `medicamentos` (vademecum-actions.php e
-- indicaciones-actions.php buscan y enlazan ahí); la tabla `vademecum` es vieja y nadie la usa. El generador del esquema
-- había apuntado vademecum_id a documentos.vademecum: aquí se corrige a documentos.medicamentos. Los enlaces que no
-- correspondan a un medicamento se dejan vacíos (el nombre, la dosis y todo lo recetado se conservan); la próxima
-- «Copiar todo» de /migracion los vuelve a enlazar con la regla corregida.
ALTER TABLE documentos.indicacion_medicamentos DROP CONSTRAINT IF EXISTS indicacion_medicamentos_vademecum_id_fk;
ALTER TABLE documentos.receta_medicamentos DROP CONSTRAINT IF EXISTS receta_medicamentos_vademecum_id_fk;
UPDATE documentos.indicacion_medicamentos SET vademecum_id = NULL WHERE vademecum_id IS NOT NULL AND vademecum_id NOT IN (SELECT id FROM documentos.medicamentos);
UPDATE documentos.receta_medicamentos SET vademecum_id = NULL WHERE vademecum_id IS NOT NULL AND vademecum_id NOT IN (SELECT id FROM documentos.medicamentos);
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'indicacion_medicamentos_medicamento_fk') THEN
  ALTER TABLE documentos.indicacion_medicamentos ADD CONSTRAINT indicacion_medicamentos_medicamento_fk FOREIGN KEY (vademecum_id) REFERENCES documentos.medicamentos(id) ON DELETE SET NULL;
END IF; END $$;
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'receta_medicamentos_medicamento_fk') THEN
  ALTER TABLE documentos.receta_medicamentos ADD CONSTRAINT receta_medicamentos_medicamento_fk FOREIGN KEY (vademecum_id) REFERENCES documentos.medicamentos(id) ON DELETE SET NULL;
END IF; END $$;
