# Propuesta doc-1 · Motor de documentos por bloques (18-dic-2026)

> Plan: `docs/plan-documentos-acceso.md` §4 (D3 TipTap aprobado). **APROBADO** (Carlos, 18-dic-2026: «Apruebo lo recomendado», E1–E5).
> **Hecho (18-dic-2026)** en `modulo/doc-1`: ver «En curso» del traspaso.
> doc-1 no cambia ninguna pantalla que ya se usa: deja el motor listo y lo prueba con un certificado. Certificados pasa
> a él en doc-2.

## Hoy
- Certificados: el cuerpo es texto con marcadores (`[NOMBRE]`, `[N]`, `[FECHA_INICIO]`…) y algunas etiquetas
  (`<strong>`, `<em>`, `<u>`, `<br>`). El encabezado y el pie los arma el código (`certificados/pdf/hoja.ts`) y no se
  pueden cambiar. El PDF sale de HTML (`docmed/pdf/bytes`).
- Cada documento (recetas, médico-legales, evaluación, PACS) tiene su propio editor y su propio dibujante.

## Qué construye doc-1
1. **Formato guardado (shared, Zod):** la plantilla es JSON, nunca HTML que se ejecute.
   `{ pagina, encabezado, cuerpo, pie }`. `pagina` lleva márgenes en mm, alto del encabezado y del pie, letra, tamaño
   base, interlineado, color del texto y de los títulos, marco y fondo. Encabezado, cuerpo y pie son listas de bloques.
2. **Bloques de la primera versión:** párrafo y título (con negrita, cursiva, subrayado, tachado, color, tamaño y
   alineación), lista, **Dato** (paciente, médico, documento, clínica; reemplaza los marcadores), imagen del sistema
   (logo, firma, sello), línea (raya, puntos, doble), espacio, salto de página, columnas (2 y 3), tabla y N.° de página.
   «Repetir por cada…», «Solo si hay…» y la tabla de ítems llegan en doc-3, cuando las recetas los necesiten.
3. **Un solo dibujante** (`packages/shared`): de bloques + datos a HTML seguro, todo escapado. Lo usan la vista previa,
   el PDF y el correo, así lo que se ve es lo que sale.
4. **Editor** (`kit/documento/`): TipTap con pestañas Encabezado · Cuerpo · Pie (`PestanasGoo`), barra de texto con
   deshacer y rehacer, menú «Insertar bloque» y vista previa en vivo con datos ficticios. Solo Tailwind + kit.
5. **Prueba:** un certificado médico armado con el motor sale igual en la vista previa y en el PDF (prueba automática
   que compara los dos), en carta y en media carta.

## Decisiones para Carlos
- **E1 · Peso:** TipTap añade del orden de 100 KB comprimidos (lo mido al instalarlo), que se cargan **solo al abrir el editor** (no tocan el inicio,
  que sigue bajo 300 KB). Recomendado.
- **E2 · Dónde se ve:** en doc-1, una página de prueba dentro de Plantillas visible solo para el superadmin
  («Editor nuevo · prueba»), para que usted lo pruebe antes de que reemplace nada. Recomendado; alternativa: solo
  capturas.
- **E3 · Datos guardados:** migración nueva `124` con la tabla `documentos.plantillas` (por empresa, tipo, idioma,
  versión, estado Borrador/Publicada, JSON y quién la cambió) y la bitácora de cada cambio. Recomendado.
- **E4 · Marcadores viejos:** al pasar Certificados (doc-2), `[NOMBRE]` y los demás se convierten solos en bloques
  Dato y se puede «Restaurar» el texto anterior. Recomendado.
- **E5 · Bloques de la primera versión:** los del punto 2; los que repiten o dependen de una condición, en doc-3.
  Recomendado.
