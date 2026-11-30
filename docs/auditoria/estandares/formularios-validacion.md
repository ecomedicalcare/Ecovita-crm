# Estándar · Formularios y validación (FRM)

Lo usa el auditor de esta área. Los hallazgos siguen `_formato.md`; cada regla se cita como `formularios-validacion.md §N`.

1. Campos del kit (`Entrada`, `AreaTexto`, `CampoValidado`) con etiqueta visible, no solo el placeholder. El obligatorio se marca y el opcional se dice.
2. Validación en vivo después de salir del campo, con el mensaje debajo, en español, que dice cómo arreglarlo. Los mensajes comunes salen de `MENSAJES_VALIDACION` (shared).
3. La misma regla en la pantalla y en la API (shared). La API nunca confía solo en la pantalla.
4. Al enviar: el botón queda «cargando», se impide el doble envío y, si falla, se conserva lo escrito y se lleva el foco al primer error.
5. Cerrar un formulario con cambios sin guardar pregunta antes. `inputmode` y `autocomplete` correctos (cédula, teléfono, correo, montos).
