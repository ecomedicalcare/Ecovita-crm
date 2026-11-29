# Plan de Soporte y Legal (aprobado por Carlos el 29-nov-2026; avance en `docs/modulos/soporte-legal.md`)

> **Propuesta para Carlos.** Se construye solo lo que apruebe, por rondas. Pedido (28-nov): poner en el plan de migración
> **Soporte** (Centro de ayuda, Preguntas frecuentes, Atajos de teclado, Novedades, Contacto) y **Legal** (Política de
> privacidad, Protección de datos, Términos de uso, Política de cookies), más optimizados y con un mejor marco legal;
> investigar las leyes que aplican al CRM y crear un **agente legal** que redacte las políticas.
>
> **Aviso:** las políticas que redacte el agente son **borradores técnicos**. Antes de publicarlas las revisa un abogado
> dominicano. Ni el agente ni este plan son asesoría legal.

## 1 · Qué hay hoy
- **Ecognia:**
  - El pie (`marco/Pie.tsx`) ya enlaza `/ayuda#faq`, `#atajos`, `#novedades`, `#contacto` y `/privacidad#privacidad`,
    `#datos`, `#terminos`, `#cookies`, **pero esas rutas no existen todavía**.
  - En `docs/modulos/README.md`, «Centro de ayuda» y «Privacidad y términos» están ⬜.
- **CRM PHP:**
  - `ayuda.php` tiene saludo, tus módulos, preguntas frecuentes, atajos, novedades y contacto.
  - `privacidad.php` tiene una sola página: qué información se trata, para qué, con quién se comparte, cómo se protege,
    cuánto tiempo se conserva y servicios de terceros. Cita solo la Ley 172-13 y la Ley 42-01, con textos generales.
  - No tiene versiones, aceptación registrada, derechos del titular, registro de tratamientos, encargados, plazos de
    conservación concretos ni procedimiento ante una brecha.

## 2 · Marco legal que toca a Ecognia (lo que encontró la investigación)
| Norma | Qué exige o aporta para este CRM |
|---|---|
| **Constitución, art. 44 y art. 70** | Derecho a la intimidad y a la protección de datos personales; acción de hábeas data ([art. 44](https://do.vlex.com/vid/derecho-intimidad-honor-personal-1114842651), [art. 70](https://do.vlex.com/vid/habeas-data-articulo-70-1114842648)) |
| **Ley 172-13** de protección de datos personales | Principios, consentimiento y derechos de acceso, rectificación, cancelación y oposición, con plazo de respuesta. Está **en proceso de reforma** (el Gobierno anunció su actualización en noviembre de 2026): las políticas deben poder actualizarse por versiones ([texto, Senado](https://memoriahistorica.senadord.gob.do/bitstreams/c6b9cd0e-5bbf-4e97-a6c6-ac1fc7069725/download), [phlaw](https://phlaw.com/es/ley-172-13-sobre-proteccion-de-datos-personales/), [reforma, Diario Libre](https://www.diariolibre.com/politica/gobierno/2026/11/17/gobierno-impulsa-reformas-legales-contra-la-corrupcion/3722608)) |
| **Ley 42-01** General de Salud | Derechos del paciente (art. 28): que su proceso conste por escrito en una historia clínica, y confidencialidad. Hay sanciones por divulgar sin autorización ([texto, OMC](https://www.importlicensing.wto.org/sites/default/files/members/44/Ley%20No.42%20-%20Salud_08.03.2001.pdf)) |
| **Reglamento Técnico para la Gestión del Expediente Clínico** (MISPAS, 2.ª ed. 2023), Norma Nacional de Expedientes Clínicos (2003) y Reglamento General de Hospitales (Decreto 351-01) | El establecimiento es quien custodia el expediente. El expediente electrónico debe garantizar seguridad, autenticidad, integridad y conservación, y su uso se notifica al Ministerio. Los plazos difieren entre fuentes (mínimo 5 años desde el último acto según la norma de 2003; conservación indefinida del electrónico según el reglamento de 2023): **hay que confirmarlos** ([reglamento 2023](https://msp.gob.do/web/Transparencia/documentos_oai/2270/cp-04-rt-expediente-clinico/23290/reglamento-tecnico-18.pdf), [norma 2003](https://repositorio.msp.gob.do/bitstream/handle/123456789/60/Normas%20Nacionales%20de%20Expedientes%20Clinicos%20de%20Atencion%20Medicas_2003.pdf?sequence=1&isAllowed=y), [Reglamento de Hospitales](https://conabios.gob.do/wp-content/uploads/2021/08/11-Reglamento-General-de-Hospitales-de-la-Republica-Dominicana.pdf)) |
| **Ley 126-02** de comercio electrónico y Decreto 335-03 | Validez de documentos y firmas electrónicas. La firma en el pad es un «mecanismo de identificación acordado por las partes» y su valor depende de la evidencia ([Ley 126-02](https://indotel.gob.do/wp-content/uploads/2022/10/ley-no-126-02.pdf), [Decreto 335-03](https://indotel.gob.do/wp-content/uploads/2022/10/decreto-335-03.pdf)) |
| **Ley 53-07** de crímenes y delitos de alta tecnología | Delitos de acceso ilícito, interceptación y daño a datos. Respalda las reglas de uso aceptable de los términos y la cooperación con las autoridades ([texto, DGII](https://dgii.gov.do/legislacion/leyesTributarias/Documents/Otras%20Leyes%20de%20Inter%C3%A9s/53-07.pdf)) |
| **Ley 358-05** de protección al consumidor | Información clara al paciente como usuario de servicios, y cláusulas no abusivas en los términos ([texto](https://drlawyer.com/espanol/wp-content/uploads/2020/10/Ley-358-05-Protección-Derechos-ConsumidorUsuario.pdf)) |
| **Código Tributario (Ley 11-92, art. 50 h)** y **Ley 32-23** de facturación electrónica | Conservar los documentos fiscales y contables **10 años**, en digital o en papel. El e-CF no quita ese deber ([DGII, consulta](https://dgii.gov.do/legislacion/consultas/Consultas%20Tecnicas%202023/Diciembre/Consulta%2018-Conservaci%C3%B3n%20de%20documentos.pdf)) |
| **Ley 87-01** de Seguridad Social (ARS) | Intercambio de datos con las ARS para autorizaciones y reclamaciones. Se declara como finalidad y como destinatario |
| **Referencias internacionales** (no obligatorias en RD) | RGPD (si se atienden pacientes de la UE), HIPAA (pacientes o socios de EE. UU.) e ISO 27001 y 27799. Sirven como buena práctica para seguridad y para la redacción |

Lo que **falta confirmar** (lo hace el agente legal, con su fuente):
- los artículos exactos de la Ley 172-13 sobre datos de salud (sensibles), transferencias internacionales y sanciones;
- el plazo vigente de conservación del expediente;
- si hay norma de telemedicina;
- qué exige el uso de WhatsApp, Brevo, IA y nube fuera del país.

## 3 · Cómo queda (optimizado)
**Soporte (`/ayuda`, con sesión).** Es una sola página con `PestanasGoo` y búsqueda arriba que busca en todo:
- **Tus módulos:** solo los que permite el rol, con su atajo y un recorrido corto.
- **Preguntas frecuentes:**
  - el contenido es editable en Configuraciones (no en el código), por módulo;
  - tiene «¿Te sirvió?»;
  - las preguntas sin respuesta llegan como sugerencias.
- **Atajos de teclado:** salen del registro real de atajos (no se copian a mano). Se muestran según Windows o Mac.
- **Novedades:** cada versión publicada con lo nuevo por módulo y un punto de «nuevo» en el menú hasta que se lea. Se
  alimenta de los PR fusionados.
- **Contacto:**
  - un formulario de soporte que crea un ticket (Tareas, y luego el Communication Hub);
  - adjunta la captura, la pantalla y el navegador, **sin datos de pacientes**;
  - también WhatsApp, correo, horario y el estado del sistema.

**Legal (`/legal/...`, pública, sin sesión).** También se enlaza desde el portal del paciente, la cita en línea, los
correos y los QR.
| Documento | Para quién | Qué cubre |
|---|---|---|
| **Aviso de privacidad para pacientes** | Pacientes y acompañantes | Responsable, datos que se piden y por qué, base (consentimiento, obligación legal, atención de salud), destinatarios (ARS, laboratorios, DGII, autoridades), conservación, derechos y cómo ejercerlos, menores, comunicaciones por WhatsApp y correo, IA |
| **Política de protección de datos** | Personal y auditores | Roles, seguridad (permisos, bitácora, cifrado, 2FA, copias), encargados (hosting, correo, WhatsApp, IA, PACS), transferencias, plazos de conservación por tipo de dato, brechas: qué hacer y a quién avisar, capacitación |
| **Términos de uso del CRM** | Usuarios del personal | Cuentas y contraseñas, uso aceptable, confidencialidad, firmas electrónicas, propiedad y disponibilidad, Ley 53-07, sanciones internas |
| **Política de cookies y almacenamiento** | Todos | Solo lo técnico necesario (sesión, preferencias de Personalizar). Si un día hay analítica o terceros, se pide consentimiento con un aviso |
| **Términos del portal y de la cita en línea** | Pacientes | Citas, cancelación, recordatorios, pagos, validez de los PDF con QR |

**Lo que lo hace mejor que el CRM PHP:**
1. **Versiones:** cada política tiene versión, fecha de vigencia y huella. Las anteriores quedan archivadas.
2. **Aceptación registrada:**
   - el personal acepta los términos nuevos al entrar (queda en la bitácora);
   - el paciente acepta el aviso en el alta, la cita en línea o el portal (fecha, canal, versión);
   - el consentimiento de WhatsApp y correo es aparte y se puede retirar.
3. **Derechos del titular (ARCO y hábeas data):**
   - formulario público y bandeja interna con plazos y avisos;
   - exportación de los datos del paciente;
   - lo que la ley obliga a conservar (expediente, facturas) se **bloquea** en vez de borrarse, y se le explica al titular.
4. **Registro de tratamientos y de encargados:** qué datos, para qué, dónde y con quién. Se genera del mapa real del CRM y
   se revisa cada trimestre.
5. **Plazos de conservación** configurables con su base legal (expediente, imágenes PACS, firmas, facturas 10 años,
   bitácora). La Papelera y los crons los respetan.

## 4 · Rondas
| Ronda | Qué se entrega |
|---|---|
| **sl-0** | El agente `asesor-legal` investiga y deja `docs/legal/marco-legal.md` (matriz norma → requisito → dónde lo cumple Ecognia → qué falta, con fuentes) y `docs/legal/mapa-datos.md` (qué datos trata el CRM, dónde, quién los ve y con quién se comparten, sacado del código) |
| **sl-1** | Centro de ayuda `/ayuda`: las 5 secciones con búsqueda, contenido editable en Configuraciones y contacto que crea un ticket. Paridad con `ayuda.php` |
| **sl-2** | Borradores de las 5 políticas (`docs/legal/borradores/`), redactados por el agente con el marco de sl-0, **para el abogado** |
| **sl-3** | Páginas públicas `/legal/...` con versiones y fecha de vigencia, enlaces desde el pie, el portal, la cita en línea y los correos. Paridad con `privacidad.php` |
| **sl-4** | Aceptación registrada (personal y pacientes), consentimiento de comunicaciones aparte y revocable, aviso de cookies solo si hace falta |
| **sl-5** | Derechos del titular: formulario, bandeja con plazos, exportación y bloqueo en lugar de borrado |
| **sl-6** | Registro de tratamientos y encargados, plazos de conservación configurables y procedimiento de brecha (con plantilla de aviso) |

Cada ronda cierra con:
- capturas a Carlos (375 y 1280 px, claro y oscuro) y el kit;
- `docs/seguridad.md` cumplido;
- `npm run verificar` y un PR en verde.

## 5 · Decisiones para Carlos (con la propuesta por defecto)
1. **Responsable de los datos:** *(propuesta: la empresa de Mi empresa, con su RNC. En multiempresa, cada empresa es
   responsable de sus pacientes y Ecognia es el encargado)*.
2. **Contacto de privacidad:** *(propuesta: un correo propio, por ejemplo privacidad@…, y un responsable interno)*.
3. **Abogado que revisa:** ¿quién? *(propuesta: nada se publica sin su visto bueno; hasta entonces sigue el texto actual,
   mejorado)*.
4. **Plazos de conservación:** *(propuesta: el expediente según el reglamento del MISPAS que confirme el abogado; las
   facturas 10 años; la bitácora 5 años)*.
5. **Orden:** *(propuesta: sl-0 y sl-1 primero; las políticas sl-2 en paralelo mientras las revisa el abogado)*.
