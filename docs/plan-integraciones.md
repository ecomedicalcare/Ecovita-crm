# Plan de Configuraciones › API e Integraciones

> **Estado: propuesta (29-nov-2026).** Carlos: separar las API de Inteligencia y hacer un área aparte, **«API e
> Integraciones»**, que ordene todo lo que se conecta al CRM: webhooks, aplicaciones y servicios externos. Área nueva 7 de
> `plan-configuracion.md`. Inteligencia queda solo para la IA (`plan-inteligencia.md`). Rondas `api-0` … `api-5`.

## 1. Qué va aquí y qué no
- **Aquí:** las conexiones con otros sistemas, cada una con su estado, sus claves (cifradas) y su registro.
- **No se duplica:**
  - Correo, WhatsApp y SMS siguen en Communication Hub › Configuración; aquí solo aparece su tarjeta con el estado y un
    enlace.
  - La IA sigue en Inteligencia.
  - El e-CF sigue en Finanzas › Facturación electrónica; aquí solo su tarjeta.

## 2. Las cuatro secciones (`PestanasGoo`)
### 2.1 Integraciones (catálogo)
Tarjetas por grupo, cada una con su estado (Conectada · Falta configurar · Con errores · Apagada), «Probar», la última
actividad y quién la configuró.
| Grupo | Integraciones | Estado hoy |
|---|---|---|
| Comunicación | Correo (SMTP, SES, Resend, Brevo), WhatsApp (Wati, Meta), SMS (Twilio, Vonage, Infobip) | Existen (hub-1 a hub-3); aquí solo la tarjeta |
| Fiscal | DGII e-CF (directo o proveedor, fin-5c), padrón de RNC | Existen; la tarjeta enlaza a Finanzas |
| Traducción | Google Translate (Certificados) | **Se muda aquí desde Inteligencia** |
| Inicio de sesión | Google y Microsoft (claves OAuth, `plan-acceso.md`) | Nuevo |
| Calendario | Google Calendar y Outlook: la agenda de cada médico en su calendario (solo hora y «Cita», **sin datos del paciente**) | Nuevo, propuesta |
| Respaldos | Copia cifrada fuera del servidor (Google Drive, OneDrive o Backblaze B2, `plan-respaldos.md`) | Nuevo |
| Pagos | Pasarelas dominicanas (Azul, CardNet) para enlaces de pago y cobro en línea | Propuesta, para después |
| Clínico | Laboratorios (HL7 o FHIR) y equipos de imágenes (DICOM hacia PACS) | Propuesta, para después |
| Automatización | Zapier, Make o n8n por webhooks | Con la sección 2.3 |

### 2.2 Claves de API de Ecognia (para que otro sistema entre)
- Una clave por sistema externo, con nombre, **alcances** (por ejemplo `citas:leer` o `pacientes:crear`, iguales a los
  permisos `puede_*`), IP permitidas, vencimiento y límite de peticiones.
- Se ve **una sola vez** al crearla; se guarda solo su huella. Se puede revocar y rotar.
- Cada uso queda en la bitácora. El panel muestra las últimas peticiones y los errores.
- La API pública `/api/v1/…` se documenta con OpenAPI (solo lectura al principio).

### 2.3 Webhooks salientes (Ecognia avisa a otro sistema)
- Eventos: cita creada, confirmada, cancelada o completada; paciente nuevo; factura emitida o anulada; e-CF aceptado o
  rechazado; cobro recibido; informe de PACS firmado; documento médico-legal firmado; tarea vencida.
- Cada webhook tiene URL (solo HTTPS), eventos elegidos, **secreto para la firma HMAC**, reintentos con espera creciente,
  registro de entregas (código, tiempo, respuesta), «Reenviar» y «Enviar prueba». Se apaga solo tras muchos fallos
  seguidos y avisa.
- **Mínimo de datos:** el aviso lleva el tipo de evento y los id. Ningún dato clínico sale por webhook. Si el otro sistema
  necesita más, lo pide con su clave de API y sus alcances.
- La cola de entregas usa la misma tabla con `SKIP LOCKED` y el cron de cada minuto que el correo (`plan-email-marketing.md`).

### 2.4 Webhooks entrantes (otros sistemas avisan a Ecognia)
- Un panel con cada receptor: eventos del correo (SES, Resend), WhatsApp, respuestas del correo de campañas y, más
  adelante, los pagos.
- Cada uno muestra su URL para copiar, si la firma está verificada, los últimos eventos y los rechazados (firma mala o
  repetidos).

## 3. Seguridad
- Permiso nuevo `puede_cfg_integraciones`, que hereda de `puede_configurar_sistema`. Crear claves de API y webhooks: solo
  superadmin.
- Secretos cifrados (AES-256-GCM); nunca a la pantalla ni a la bitácora.
- Las URL de los webhooks no pueden apuntar a la red interna (protección contra SSRF).
- Todo cambio queda en la bitácora y en el Centro de seguridad (`plan-centro-seguridad.md`, sección Integraciones).

## 4. Rondas
| Ronda | Contenido |
|---|---|
| **api-0** | Ficha y bocetos en `/kit`; se agrega el área 7 a Configuraciones; se muda Google Translate desde Inteligencia |
| **api-1** | Catálogo de integraciones con el estado y «Probar» de lo que ya existe (correo, WhatsApp, SMS, e-CF, RNC, Translate) |
| **api-2** | Webhooks salientes: eventos, firma, cola, reintentos, registro, reenviar y prueba |
| **api-3** | Claves de API con alcances y la API `/api/v1` de solo lectura con OpenAPI |
| **api-4** | Webhooks entrantes (panel) e inicio de sesión con Google y Microsoft (con `plan-acceso.md`) |
| **api-5** | Calendario y respaldos externos; pagos y clínico, solo si Carlos los aprueba |

## 5. Decisiones para Carlos
- **N1.** ¿Qué integraciones nuevas quieres primero: calendario de los médicos, pagos en línea o laboratorios?
- **N2.** ¿La API pública arranca solo de lectura? Recomendado: sí.
