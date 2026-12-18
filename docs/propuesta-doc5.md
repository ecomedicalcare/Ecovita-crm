# doc-5 · Correos a pacientes en Plantillas (propuesta)

> Plan `docs/plan-documentos-acceso.md` §5. Propuesta del 18-dic-2026 para que Carlos apruebe G1–G6.

## Hoy
- **Textos repartidos en 6 pantallas:**
  - Agenda: Configuración › Notificaciones.
  - Recetas y órdenes: Plantillas › Enviar al paciente.
  - Certificados: `CorreoCert.tsx`.
  - Médico-legales: Configuración › Legales.
  - Facturas: Configuración › Facturación.
  - Empresas: modal de plantillas.
- **Textos que se escriben en cada envío y, si quedan vacíos, salen fijos:** PACS y Evaluaciones al paciente.
- **Cada módulo arma su propio HTML:** la cabecera común (logo de «Correos a pacientes» de Mi empresa) la usan unos sí y
  otros no.
- **No hay «Enviarme una prueba» en ningún correo al paciente.**
- **Algunos textos de WhatsApp son fijos:** Certificados y PACS.

## Qué se construye
1. **Pestaña «Correos» en Plantillas**, con `PestanasGoo` por módulo:
   - Agenda: confirmación, recordatorio, cancelación, gracias y no asistió.
   - Recetas y órdenes.
   - Certificados: certificado y apostilla.
   - PACS: informe listo.
   - Evaluaciones: al paciente.
   - Facturas: factura y cotización.
   - Médico-legales.

   Cada sección la ve quien hoy puede editar ese módulo.
2. **Ficha de cada correo:**
   - Asunto con Datos.
   - Cuerpo con el editor de doc-2 en modo texto (B/I/U, listas, Datos).
   - Botón «Ver mi documento» o «Cambiar mi cita» (se pone o se quita).
   - «Adjuntar el PDF» (sí o no) donde aplica.
   - Texto corto de WhatsApp (y SMS en Agenda y Recetas) en la misma ficha.
   - «Restaurar» vuelve al texto de siempre.
3. **Un solo dibujante de correo** en `packages/shared`, con HTML seguro para correo (tablas y estilos en línea). Lleva:
   - La cabecera de «Correos a pacientes».
   - La tarjeta con el texto.
   - El botón.
   - El pie con los datos de la clínica.

   Lo usan la vista previa y el envío real, así lo que se ve es lo que llega.
4. **Vista previa** en escritorio y en celular (375 px), con un paciente ficticio, y **«Enviarme una prueba»** al correo
   del usuario con datos ficticios.
5. **Cada módulo envía con su plantilla publicada.** Mientras no haya una publicada, sale el texto de hoy, así nada
   cambia hasta que usted publique. En PACS y Evaluaciones la plantilla llena el texto del modal de envío, y se sigue
   pudiendo cambiar en cada envío.
6. **Las pantallas viejas de textos** (`CorreoCert.tsx`, los textos de Notificaciones, Legales y Facturación, y los
   textos de «Enviar al paciente») quedan con un enlace «Editar en Plantillas › Correos». Las reglas de canal (qué se
   envía, doble confirmación, tutor) se quedan donde están.

## Decisiones para Carlos
- **G1 · Dónde se guardan:** en la tabla de plantillas de doc-1 (`documentos.plantillas`, tipo `correo`), con
  Borrador/Publicada, versiones y bitácora, como los certificados. Migración **126**. Recomendado.
- **G2 · Textos de hoy:** se copian solos a la primera versión. Las variables `{nombre}`, `{fecha}`… pasan a Datos, y
  «Restaurar» vuelve al texto de siempre. Recomendado.
- **G3 · Qué queda fuera:**
  - Correos de seguridad: contraseña, 2FA, invitación, dispositivo nuevo.
  - Avisos internos al administrador.
  - Honorarios, Nómina, cobros a empresas y la ARS.

  Siguen fijos. Los de seguridad no se editan, para que nadie pueda imitar un aviso de la cuenta. Las plantillas a
  empresas ya tienen su propio editor. Recomendado.
- **G4 · Lo que todavía no existe:** PACS «adenda», Agenda «cambio de cita» y Portal «clave» no se envían hoy. Recomendado:
  - «Cambio de cita» entra en doc-5 (Agenda ya sabe cuándo cambia una cita).
  - «Adenda» y «Portal» se hacen con qr-2, cuando existan el portal y la adenda en PACS.
- **G5 · Rondas:** el cambio es grande. Recomendado partirlo en tres rondas, cada una mostrada antes de subir:
  - **doc-5a:** el motor de correos, la pestaña y Certificados, Recetas y órdenes y Facturas (ya son editables hoy).
  - **doc-5b:** Agenda con WhatsApp y SMS, y Médico-legales.
  - **doc-5c:** PACS y Evaluaciones; los textos del modal pasan a la plantilla.
- **G6 · Vista previa del correo en modo oscuro:** no se ofrece. Cada programa de correo pinta el oscuro a su manera.
  Se cuida que el logo y el botón se vean en ambos. Recomendado.

## Pruebas
- **Unitarias:** dibujante de correo (HTML seguro, Datos, botón y adjunto) y paso de variables a Datos y de vuelta.
- **API:**
  - Permiso por sección.
  - «Enviarme una prueba» solo al correo del usuario.
  - Sin plantilla publicada sale el texto de hoy.
- **e2e:** editar, publicar y enviar un certificado ficticio con el texto nuevo, comparando la vista previa con el
  correo que se arma.
- **Cierre de cada ronda:** capturas en 1440, 768 y 390 px en claro y oscuro, guardian-espaciado y probador-botones.

## Hecho
- **doc-5b (18-dic-2026):**
  - Catálogo `packages/shared/src/correo-agenda.ts`: 6 correos de la Agenda y el médico-legal, con sus textos de hoy;
    Datos `cita.*` (fecha, hora, estudio, médico, etiqueta, fecha y hora anteriores), solo en correos.
  - API: `correos-motor/hoy-agenda.ts` (texto de hoy desde la configuración), `correoListo`, `agenda/avisos/conPlantilla.ts`
    y `cambio.ts` (aviso de cambio por correo, SMS y WhatsApp, nunca rompe el guardado). Los avisos, recordatorios,
    SMS, WhatsApp y el correo médico-legal usan el publicado.
  - Web: chips en la sección Agenda; casilla «Avisar al paciente» al mover o editar la hora; Notificaciones y Legales
    con «Editar en Plantillas › Correos» en vez de sus textos.
  - Pruebas: `packages/shared/test/doc-5b-correos-agenda.test.ts`, `apps/api/test/doc-5b-hoy-agenda.test.ts`,
    `e2e/flujos/19-correos-agenda.spec.ts`.
- **doc-5a (18-dic-2026):**
  - Motor en shared: `correo-plantillas.ts` (esquema, catálogo `CORREOS`, texto de hoy → Datos) y `correo-dibujar.ts`
    (dibujante único: tablas, estilos en línea, todo escapado, en claro siempre).
  - Datos nuevos: `paciente.primer_nombre`, `documento.tipo` y el grupo «Envío» (enlace, validar, vence, cliente,
    total, destino), que solo ofrecen los correos.
  - Migración **126**: `documentos.plantillas` con tipo `correo` y su `clave`; una publicada por clave.
  - API `/api/correos/listar|guardar|publicar|descartar|prueba`; cada acción revisa el permiso de su sección y va a la
    bitácora. Los envíos de certificados, apostilla, recetas/órdenes, facturas y cotizaciones usan el publicado.
  - Web: pestaña «Correos» en Plantillas y el enlace «Editar en Plantillas › Correos» en Certificados, Enviar al
    paciente y Facturación (sus textos quedan de respaldo).
  - Pruebas: `packages/shared/test/doc-5-correos.test.ts`, `apps/api/test/doc-5-correos.test.ts`,
    `e2e/flujos/17-correos.spec.ts`.
