## Módulo / sección
<!-- clave del MAPA-CRM.md y fase (ver docs/flujo-migracion.md) -->

## Qué reemplaza del CRM PHP
<!-- archivos PHP/JS/CSS de origen -->

## Paridad
- [ ] Ficha `docs/modulos/<clave>.md` actualizada; puntos de la lista probados contra el PHP con los mismos datos
- [ ] Mismos permisos que el PHP
- [ ] Diseño con el kit: celular · tablet · escritorio · claro · oscuro (capturas abajo)

## Verificación
- [ ] Si agrega una función: respondidas las cinco preguntas de seguridad de `docs/seguridad.md`
- [ ] `npm run verificar` en verde (300 líneas, tipos, secretos, compilación)
- [ ] Tablas nuevas solo con `sql/NNN-*.sql` idempotente; ninguna tabla o columna del CRM renombrada o borrada

## Capturas
