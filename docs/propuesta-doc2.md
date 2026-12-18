# Propuesta doc-2 · Certificados con el motor de bloques (18-dic-2026)

> Plan: `docs/plan-documentos-acceso.md` §4. Sigue a doc-1 (#476). **APROBADO** (Carlos, 18-dic-2026: «Apruebo lo recomendado», F1–F6).

## Hoy
El certificado se arma en el código (`certificados/pdf/hoja.ts`), y lo único que se cambia es el texto del cuerpo de
cada tipo e idioma: 6 tipos (escolar, académico, laboral, viaje, aptitud física, buena salud) por cada idioma. El resto
es fijo:
- membrete de 3 columnas con el logo y la columna de fecha, estado, vigencia y número;
- título y texto con borde azul;
- aviso legal;
- tabla de datos del paciente, y signos vitales con antropometría e IMC;
- pie con firma, sello del médico, sello del centro, QR de validación, co-firmante y la banda del centro.

## Qué haría doc-2
1. **Bloques del sistema** (además de los de doc-1). Cada uno se mueve, se quita o se pone en otra zona, pero su
   contenido lo arma el sistema con los datos del certificado. Se dibujan igual que hoy:
   - **Estado y vigencia:** fecha de emisión, estado, días que faltan y número.
   - **Datos del paciente:** la tabla.
   - **Signos vitales e IMC:** solo salen si el médico los incluyó.
   - **Aviso legal.**
   - **QR de validación:** solo sale si está activo.
   - **Firmas y sellos:** médico, sello del médico, sello del centro y co-firmante.
2. **Logo, firma y sellos reales** en la vista previa y en el PDF (hoy en la prueba salen como recuadros).
3. **Varias hojas solas:** si el texto no cabe, sigue en otra hoja con el mismo encabezado y pie, y el N.° de página
   correcto. Se mide en el navegador antes de dibujar el PDF.
4. **Marcadores a Datos (E4, ya aprobado):** `[NOMBRE]`, `[N]`, `[FECHA_INICIO]` y los demás pasan solos a bloques
   Dato, con «Restaurar» para volver al texto anterior. Lo que el médico completa al emitir (`[DIAGNÓSTICO]`,
   `[REPOSO_DIAS]`…) sigue completándose igual en el modal de emisión.
5. **Pestaña Certificados de Plantillas:** el editor de doc-1 reemplaza el cuadro de texto actual. Se conservan las
   pestañas por idioma, «Agregar idioma» con traducción, las versiones con Borrador/Publicada y la bitácora.

## Decisiones para Carlos
- **F1 · Un diseño y seis textos:** el encabezado, el pie y la página (papel, márgenes, letra, marco) son **uno solo
  por idioma**, compartido por los 6 tipos. Cada tipo solo cambia su cuerpo, así no hay que repetir el membrete seis
  veces. Recomendado. Alternativa: un diseño completo por tipo.
- **F2 · Punto de partida:** el diseño por defecto **reproduce el certificado de hoy**, así nada cambia a la vista al
  pasar al motor y usted lo va ajustando. Recomendado. Alternativa: un diseño nuevo más sencillo.
- **F3 · Cambio seguro:** un interruptor «Usar el diseño nuevo» en Plantillas › Certificados, **apagado hasta que
  usted lo pruebe**. Cada certificado emitido guarda la versión de plantilla con la que salió (migración **125**:
  `plantilla_id` en `documentos.certificados`), así se reimprime igual aunque la plantilla cambie después.
  Recomendado.
- **F4 · Quién edita:** las plantillas de certificados pasan al permiso `puede_editar_certificados`, el mismo de hoy.
  La pestaña «Editor nuevo · prueba» se quita al terminar doc-2. Recomendado.
- **F5 · Papel:** carta y media carta (acostada), como ahora; A4 y A5 quedan en el formato pero no se ofrecen todavía.
  Recomendado.
- **F6 · Correo:** el certificado por correo usa el mismo dibujante para el PDF adjunto. El texto del correo sigue en
  «Correo de certificados» hasta doc-5. Recomendado.

## Pruebas
- Prueba e2e: emitir un certificado ficticio con el diseño nuevo, y que la vista previa y el PDF coincidan en carta y en
  media carta, también con un texto largo que pase a dos hojas.
- Pruebas unitarias de la conversión de marcadores a Datos y de «Restaurar».
- Capturas en 1440, 768 y 390 px, en claro y oscuro, guardian-espaciado y probador-botones en Certificados y Plantillas.
