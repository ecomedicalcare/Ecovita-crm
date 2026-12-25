# Plan: acceso, reserva, editor de documentos, correos por módulo y QR (doc-*)

> Pedido por Carlos el 17-dic-2026 con capturas (login, solicitar acceso, reserva, Plantillas, Certificados y el editor
> de plantillas de Kontab Salud como referencia de **funciones**, no de diseño). Se trabaja en esta cuenta desde el 18-dic (Carlos lo pidió aquí). **Cada
> ronda se le muestra a Carlos antes de cerrarla** (regla de lo visual) y nada se construye sin su visto bueno a las
> decisiones de §7. Reglas: Tailwind + kit (sin CSS nuevo en `modulos/`; cada ronda **baja** el CSS viejo que toca),
> `docs/marca-ecognia.md`, `docs/reglas-espaciado.md`, 300 líneas por archivo, `guardian-espaciado` al cerrar.

## 1. Login: el sombreado de usuario y contraseña (acc-1)
- **Qué pasa:** el fondo distinto de «admin» y de la contraseña es el **autollenado del navegador** (Chrome pinta
  `:-webkit-autofill` con su color). En un login no debe verse: el campo autollenado se ve igual que uno escrito.
- **Arreglo:** en la pieza de campo del kit (no en el módulo) usar la variante `autofill:` de Tailwind con una sombra
  interior del color del token del campo y el color del texto del token (`autofill:shadow-…` / `[-webkit-text-fill-color]`
  vía token en `tokens.css`), en claro y oscuro. Así queda arreglado en **todos** los formularios (login, reserva,
  registro, portal), no solo aquí. Comprobar con Chrome, Safari y Firefox con un usuario guardado.
- Archivos: `components/ui` (Input / InputGroup), `estilos/tokens.css`, `modulos/login/CamposPassword.tsx`.

## 2. «Solicitar acceso» pensado para Ecognia SaaS multiclínica (acc-2)
Hoy (`login/FormSolicitud.tsx`) cualquiera pide una cuenta y un administrador la aprueba: sirve para **una** clínica.
En un SaaS con varias clínicas hay **dos personas distintas** que llegan a esa pantalla (patrón de Auth0, WorkOS,
Asana, Slack):
1. **«Crear mi clínica»** (dueño o administrador nuevo): sus datos (nombre, correo, teléfono, contraseña con medidor),
   los de la clínica (RNC o cédula con su alternador, nombre, tipo: consultorio, centro de imágenes, clínica…), país y
   moneda, verificación del correo y **prueba gratis** de N días. Crea la empresa (inquilino) con su primer usuario
   superadmin y lo lleva al asistente de arranque (Mi empresa, logo, usuarios). Es lo que muestra Kontab («Mi empresa /
   Soy contador»), adaptado: **«Mi clínica» / «Trabajo en una clínica»**.
2. **«Trabajo en una clínica»** (médico, recepción, técnico): no crea nada. Entra por **invitación** (enlace del
   administrador, lo preferido) o **pide unirse**: busca su clínica por el **código de la clínica** (no por nombre, para
   no exponer la lista de clientes) y su solicitud llega a la campana del administrador de esa clínica, que la aprueba
   con rol y permisos. Con dominio de correo propio verificado, la clínica puede permitir que su dominio se una con
   aprobación.
- Lo que se conserva: verificación humana (Turnstile), campo trampa, verificación del correo, límite de intentos,
  bitácora, «Nadie del centro te pedirá nunca tu contraseña».
- Lo que se cuida: que quede claro **a qué clínica** entra y con qué rol; nunca unir en silencio a otra clínica ni
  duplicar la cuenta si el correo ya existe (ofrece «Iniciar sesión» o «Recuperar»); el acceso a datos clínicos solo
  después de la aprobación del administrador (Ley 172-13).
- Va con el plan multiempresa que ya existe (empresa en la sesión, `PaginaEmpresa.tsx`); la parte de cobro del SaaS
  (planes, facturación del servicio) es otro plan.

## 3. Reserva en línea sin la red neuronal (res-1)
La página pública de reserva (`modulos/reservar/`) no muestra la **red neuronal** de Ecognia que sí tiene el login.
Arreglo: sacar el fondo de red del login a una pieza del kit (`components/ecognia/FondoRed`), usarla en login, reserva,
«Mi cita», validación pública y el portal del paciente, con la clínica en lo de la empresa y Ecognia en lo de plataforma
(`marca-ecognia.md` §10), respetando movimiento reducido y sin costo en celulares lentos.

## 4. Editor de documentos por bloques (doc-1 … doc-4)
**Hoy:** Plantillas tiene pestañas Recetas y órdenes, Reglas y papel, Enviar al paciente, Recibo QR, Certificados y
Médico-legales. Recetas y órdenes funciona bien (color, símbolo, título, líneas como fichas, vista previa en vivo). En
**Certificados** solo se edita el **cuerpo** como texto con marcadores; el encabezado y el pie son automáticos y no se
pueden tocar, igual que líneas, rayas, puntos, color de fondo, márgenes y letra. Cada tipo de documento tiene su propio
editor, distinto de los otros.

**Lo que hace Kontab y queremos (las funciones, con nuestro diseño):**
- Pestañas **Encabezado · Cuerpo · Pie** (el encabezado y el pie se repiten en cada página).
- Barra de texto: negrita, cursiva, subrayado, tachado, tamaño, color, T1-T3, alinear, listas, **deshacer y rehacer**.
- **Bloques para insertar:** Dato (marcador del paciente, médico, documento), Imagen del sistema (logo, sello, firma),
  Imagen subida, Tabla de ítems (lo indicado), «Repetir por cada…», «Solo si hay…» (condición), 2 y 3 columnas, Tabla,
  Línea (raya, puntos, doble), Espacio, Salto de página, N.° de página y **Bloque del sistema** (firma del médico con
  exequátur, pie del centro).
- **Página y letra:** márgenes en mm, alto del encabezado y del pie, letra, tamaño base, interlineado, color del texto y
  de títulos (o el de la marca), **marco alrededor de la hoja** (color, grosor, esquinas, distancia) y color de fondo.
- **Vista previa en vivo** con «Datos de ejemplo» o un paciente ficticio, aviso «Aproximada; Ver PDF muestra lo que sale»
  y **versiones** (Borrador → Publicada, con historial y volver a una anterior).

**Cómo lo hacemos en Ecognia:**
- **doc-1 · Motor común** (`kit/documento/`): la plantilla se guarda como JSON de bloques (nunca HTML que se ejecute),
  validado con Zod en `packages/shared`; un solo dibujante a HTML que usan la vista previa, el PDF y el correo (lo que
  pide `auditor-editor-pdf`: lo que se ve = lo que sale). Editor con TipTap (sobre ProseMirror: deshacer/rehacer,
  bloques propios) o el Quill que ya usamos si basta; se decide en doc-1 con una prueba (D3).
- **doc-2 · Certificados** pasa a este editor dentro de Plantillas (pestaña Certificados ordenada por tipo e idioma),
  con encabezado, cuerpo y pie editables; los marcadores actuales (`[NOMBRE]`, `[N]`, `[FECHA_INICIO]`…) pasan a bloques
  Dato. Lo ya personalizado se convierte solo y se puede «Restaurar».
- **doc-2b (hecho, 18-dic):** «Franjas» (color de las franjas del diseño) y los editores de certificados y
  médico-legales dentro de Plantillas.
- **doc-3 (hecho, 18-dic):** recetas, órdenes, referimientos e indicaciones con el motor (Plantillas › Diseño de la
  hoja): un diseño común, piezas movibles, vigencia como Dato, versión guardada por documento (migración 129).
- **doc-4a (hecho, 19-dic):** informe de PACS y evaluación médica con el motor (Plantillas › Diseño de la hoja, selector
  «Documento»): encabezado y pie que se repiten en cada hoja, cuerpo repartido con el `paginar` de siempre, cada tipo
  con su diseño, su interruptor y la versión guardada al firmar (`diseno_id`, migración 130).
- **doc-4b (hecho, 19-dic):** médico-legales con el motor (selector «Legales»): piezas movibles, el texto de cada
  plantilla repartido en hojas (listas por punto, tablas por fila), el PDF hoja por hoja, la versión guardada al firmar
  (`diseno_id`, fuera de la huella; migración 131) y el interruptor `dl_diseno_nuevo`. El texto sigue en su editor.
- Cada plantilla por empresa (SaaS), con permiso `puede_editar_plantillas`, bitácora y migración nueva.

## 5. Plantillas de correo por módulo (doc-5)
Nueva pestaña **Correos** en Plantillas, con **PestanasGoo** por módulo: Agenda (confirmación, recordatorio, cambio),
Recetas y órdenes, Certificados, PACS (informe listo, adenda), Facturas, Evaluaciones, Portal (clave, regenerada).
Cada correo: asunto, cuerpo con el mismo editor (bloques Dato, botón «Ver mi documento»), vista previa en claro y en el
celular, «Enviarme una prueba», y si va con adjunto o con enlace. La cabecera usa «Correos a pacientes» de Mi empresa.
WhatsApp: el texto corto de cada aviso en la misma ficha. Sustituye `CorreoCert.tsx` y los textos sueltos de cada módulo.

## 6. El QR: validar el documento ≠ acceder a los resultados (qr-1, qr-2)
**Cómo lo hacen los sistemas clínicos** (HealthCerts de Singapur, recetas electrónicas, el ACR para informes): son
**dos cosas distintas**:
1. **QR de validación** en cada documento impreso (receta, orden, certificado, informe de PACS): lo escanea un tercero
   (farmacia, escuela, empleador, otra clínica) para saber si es **auténtico y vigente**. Lleva un código opaco (o firma)
   y la página pública muestra solo: válido o anulado, tipo, fecha, clínica, médico con exequátur y el paciente
   **enmascarado**. **Sin contenido clínico** (sin diagnóstico ni medicamentos). Con límite de intentos y bitácora.
2. **Acceso del paciente a sus documentos**: con **clave**, no con el QR del documento. Es el **ticket de acceso** que
   ya se aprobó para PACS (R1–R4), extendido a todo.

**En Ecognia:**
- **qr-1 · Unificar la validación:** hoy cada módulo tiene su propia verificación (PACS entrega el PDF y las imágenes
  desde el QR; certificados y recetas tienen la suya). Pasa a una sola página `/validar/:codigo` con lo de arriba, el
  mismo diseño y la red neuronal. Lo que hoy se descarga desde el QR de PACS se mueve al portal (con clave).
- **qr-2 · Ticket de acceso del paciente para todo:** la pestaña **«Recibo QR»** que ya existe (ticket térmico con QR,
  no de pago) se convierte en ese ticket: número de visita, QR al **Portal del paciente**, **clave** y fecha de
  nacimiento como segundo dato; agrupa **todos los documentos de esa consulta** (receta, orden, certificado, informe de
  PACS con su collage). Sale aparte de la factura (decisión de Carlos del 17-dic) y es el mismo de pacs-r1; el portal es
  el de pacs-r2, ampliado a todos los documentos. Clave por visita, cifrada, que vence y se regenera.

## 7. Decisiones para Carlos
> **APROBADO (Carlos, 18-dic-2026: «Apruebo lo recomendado»):** D1 dos puertas con invitación o código de la clínica;
> D2 prueba gratis de **14 días** con RNC o cédula, nombre, tipo de centro y teléfono (lo demás en el asistente);
> D3 TipTap; D4 el orden recomendado; D5 QR de validación sin datos clínicos. Pidió ver cada ronda antes de subirla.
- **D1 · Solicitar acceso:** las dos puertas «Mi clínica» / «Trabajo en una clínica», con unirse por **invitación o
  código de la clínica** (recomendado) frente a dejarlo como hoy hasta lanzar el SaaS.
- **D2 · Prueba gratis:** días de prueba y qué datos de la clínica se piden al registrarse (recomendado: RNC o cédula,
  nombre, tipo de centro, teléfono; lo demás en el asistente).
- **D3 · Motor del editor:** TipTap (recomendado: bloques propios, deshacer/rehacer, sin CSS propio) o extender Quill.
- **D4 · Orden:** acc-1 y res-1 (rápidos) → doc-1 motor → doc-2 certificados → doc-5 correos → qr-1 → qr-2 (con
  pacs-r1/r2) → doc-3 y doc-4 → acc-2 (cuando se defina el lanzamiento del SaaS). Recomendado.
- **D5 · QR de validación sin datos clínicos** (recomendado) frente a mostrar el documento completo como hoy en PACS.

## 8. Rondas
| Ronda | Contenido |
|---|---|
| **acc-1** | Autollenado del navegador en el campo del kit (todos los formularios, claro y oscuro) |
| **res-1** | Pieza `FondoRed` del kit en login, reserva, «Mi cita» y validación |
| **doc-1** | Motor de documentos por bloques (shared + kit), dibujante único, prueba con certificados |
| **doc-2** | Certificados con encabezado, cuerpo y pie editables, página y letra, marco, versiones |
| **doc-5** | Pestaña Correos por módulo con PestanasGoo, prueba de envío |
| **qr-1** | Validación pública única sin contenido clínico. **Hecho (18-dic):** Q1 `/validar/:codigo` con prefijo y redirección de lo viejo; Q2 paciente enmascarado y sin contenido clínico; Q3 descarga con fecha de nacimiento hasta qr-2; Q4 límite 20/10 min, bitácora y código opaco del médico-legal (migración 127); Q5 factura solo con límite; Q6 PACS «Anulado» |
| **qr-2** | Ticket de acceso (el «Recibo QR» actual) + portal del paciente para todos los documentos (con pacs-r1/r2). **V1–V6 aprobados (18-dic):** V1 visita = paciente + día (la cita la ancla); V2 clave de 8 sin letras confusas, solo huella, vence a 90 días, reimprimir la cambia; V3 QR a `/portal/V-…#k=` + fecha de nacimiento, 5 intentos, sesión de 30 min; V4 portal con estado y descargas, «Entregado» en PACS; V5 el ticket desde Agenda, Recetas y Órdenes, PACS, Certificados y Evaluaciones, con WhatsApp; V6 /validar sin descarga para documentos con ticket. **qr-2a hecho (18-dic, migración 128):** visita, clave y ticket. **qr-2b hecho (18-dic):** portal `/portal` con clave + fecha de nacimiento, descargas por /validar con pase, «Entregado» en PACS y V6. |
| **qr-3** | **Hecho (23-dic, Carlos: tarjeta «Siempre, junto con la factura»):** al cobrar en la Agenda, el POS o Ventas, el ticket de acceso sale solo detrás de la factura si lleva algo clínico y el paciente no tiene todavía su ticket de hoy (`auto`; interruptor «Imprimirlo solo al cobrar» en Plantillas › Ticket de acceso, encendido de fábrica). Botón «Ticket del portal» en la factura. Reimprimir a mano pide confirmar (409 `ya_impreso`) porque la clave nueva anula la del papel del paciente. |
| **doc-3 / doc-4** | Recetas, órdenes, indicaciones, médico-legales, evaluación y PACS con el mismo encabezado y pie |
| **acc-2** | Solicitar acceso SaaS: «Mi clínica» / «Trabajo en una clínica», invitaciones y aprobación |

## Fuentes
- Onboarding B2B multiclínica: [Auth0](https://auth0.com/blog/user-onboarding-strategies-b2b-saas/),
  [WorkOS](https://workos.com/blog/b2b-saas-onboarding-organizations-users),
  [invitaciones (SaaSFrame)](https://www.saasframe.io/blog/invite-team-members-ux-examples),
  [clínicas con Stytch](https://www.joinnextdev.com/a/stytch/onboard-clinic-organizations-and-member-access-with-stytch-b2b-discovery).
- QR de validación: [HealthCerts](https://medium.com/singapore-gds/healthcerts-part-3-c3c13e16130e),
  [código de seguridad en recetas (SeriousMD)](https://help.seriousmd.com/en/articles/12128526-what-is-the-security-code-i-am-seeing-in-my-prescriptions),
  [receta electrónica con QR](https://issuu.com/irjet/docs/implementation_of_a_secure_e-prescr_77b966db58de54).
- Referencia de funciones del editor: capturas de Kontab Salud que mandó Carlos (17-dic-2026).
