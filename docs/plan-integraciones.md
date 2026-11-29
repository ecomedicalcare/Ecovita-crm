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

## 1b. Prioridad de Carlos (29-nov): calendario, Zapier y Excel
- **Una sola aplicación de Microsoft** (Microsoft Entra, en la cuenta de Microsoft 365 de la clínica) sirve para todo lo de
  Microsoft: inicio de sesión (`plan-acceso.md`), calendario de Outlook, Excel en OneDrive y los respaldos
  (`plan-respaldos.md`). Se registra una vez, con la guía, y cada permiso se activa cuando llega su ronda.
- **Calendario.** Primero **Outlook** (la clínica usa Microsoft 365) y después Google Calendar.
  - Cada médico conecta su calendario y sus citas aparecen ahí con la hora, la sala y «Cita», **sin el nombre del paciente
    ni el estudio**.
  - Mover o cancelar en Ecognia actualiza el calendario. El calendario solo se lee; no crea citas en Ecognia.
- **Zapier.** Sobre los webhooks salientes (§2.3) y las claves de API (§2.2): «cuando pase X en Ecognia, haz Y en otra
  app». Se deja una guía con 3 recetas listas (por ejemplo, factura emitida → fila en Google Sheets). Ojo: el disparador
  «Webhooks by Zapier» es de los planes pagos de Zapier.
- **Excel con lo facturado.** Un libro de Excel en el OneDrive de la clínica que **se llena solo**:
  - **Una fila por factura**, añadida al emitirla, con el NCF o e-NCF, la fecha, el cliente (nombre y RNC o cédula), el
    subtotal, el ITBIS, el total, el método de pago, el vendedor, la sucursal y el estado.
  - Si se anula, la fila cambia de estado; no se borra.
  - Una hoja por mes y otra con el resumen.
  - Si Microsoft no responde, queda en cola y se reintenta. Botón «Reconstruir el libro» para un rango de fechas.
  - **Por privacidad**, la descripción de la línea no dice el estudio («Servicios médicos» o la categoría), salvo que
    Carlos decida otra cosa (N3). El nombre del servicio puede revelar un dato de salud.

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
| Calendario | Outlook primero y después Google Calendar: la agenda de cada médico en su calendario (solo hora y «Cita», **sin datos del paciente**) | **Prioridad 1** (Carlos, 29-nov) |
| Hojas de cálculo | **Excel en OneDrive con todo lo facturado** (§1b) | **Prioridad 1** (Carlos, 29-nov) |
| Respaldos | Copia cifrada fuera del servidor (Google Drive, OneDrive o Backblaze B2, `plan-respaldos.md`) | Nuevo |
| Pagos | Pasarelas dominicanas (Azul, CardNet) para enlaces de pago y cobro en línea | Propuesta, para después |
| Clínico | Laboratorios (HL7 o FHIR) y equipos de imágenes (DICOM hacia PACS) | Propuesta, para después |
| Automatización | **Zapier** (y Make o n8n) por webhooks | **Prioridad 1** (Carlos, 29-nov), con la sección 2.3 |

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
| **api-4** | Aplicación de Microsoft: Excel con lo facturado y el calendario de Outlook; después Google Calendar |
| **api-5** | Zapier (recetas y guía); webhooks entrantes (panel); inicio de sesión con Google y Microsoft (con `plan-acceso.md`). Pagos y clínico, solo si Carlos los aprueba |

## 5. Decisiones para Carlos
- **N1 (respondida, 29-nov):** primero el **calendario**, **Zapier** y **Excel con todo lo facturado**.
- **N3.** En el Excel de facturación, ¿la línea dice el estudio exacto o solo «Servicios médicos» o la categoría?
  Recomendado: la categoría, por privacidad.
- **N2.** ¿La API pública arranca solo de lectura? Recomendado: sí.
