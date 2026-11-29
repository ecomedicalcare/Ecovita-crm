# Plan · Configuraciones (Carlos, 22–23-nov-2026)

> **Decisión de Carlos (23-nov):** se **preservan las pestañas** de cada módulo y **la vista de cada pestaña como en el
> CRM** (le gustan en especial Certificados, PACS, Evaluación médica e Ítems). La propuesta del lienzo
> (https://claude.ai/artifact/GTYGJjeXMkTUh5V6kk5HaU: 19 pestañas → 7 áreas, otro estilo) **queda descartada**.
> Se migra igual que Ítems: **exactamente igual, solo adaptado al kit**. Las mejoras van aparte y solo si Carlos las aprueba.

## Versión 3 (Carlos, 23-nov): mezcla de las dos
Lienzo: https://claude.ai/artifact/GTYGJjeXMkTUh5V6kk5HaU (Centro · Documentos clínicos › Certificados · Communication Hub).
**Las 19 pestañas se agrupan en 6 áreas + el Communication Hub.** Dentro de cada área, las secciones van en
`PestanasGoo`; las vistas que le gustan a Carlos **se conservan iguales al CRM** (con su color, resumen de arriba,
sub-menú, tarjetas y vista previa); las demás se unen en una sola vista.

| Área | Secciones (CRM = la vista se conserva tal cual) |
|---|---|
| Centro de configuración | buscador de ajustes, puesta a punto, tarjetas de las áreas, últimos cambios con «Deshacer» |
| 1 · Mi empresa | Clínica + Horarios unidas: Datos y logos · Firma y sello · Horarios y feriados |
| 2 · Documentos clínicos | Historia Clínica · Nota de Evolución · Indicación Médica · **Certificados** · **Evaluación Médica** · Documentos legales (todas CRM) |
| 3 · Servicios y operación | **PACS** · **Ítems** · Inventario · Médicos y especialidades (todas CRM) |
| 4 · Seguridad y accesos | Seguridad + Permisos unidas (solo superadmin) |
| 5 · Finanzas | Contabilidad (CRM); luego e-CF / NCF y ARS |
| 6 · Inteligencia | IA (Claude, Gemini y GPT, consumo y saldo) + Asistente Eco al final (`plan-inteligencia.md`) |
| 7 · API e Integraciones | Catálogo de integraciones, claves de API, webhooks salientes y entrantes (`plan-integraciones.md`, Carlos 29-nov) |
| **Communication Hub** (menú Comunicación) | Notificaciones y Correo SMTP se mudan aquí, a su pestaña «Configuración»: canales (WhatsApp, correo, SMS, pantalla TV y voz), cuándo se avisa, plantillas con `{preparacion}` y vista de WhatsApp |

- El Hub completo (campañas, automatizaciones, panel) sigue siendo el último módulo (`plan-communication-hub.md`); ahora
  solo se construye su pestaña **Configuración**, que es la que ya usan Agenda y los envíos.
- `?tab=` del CRM redirige al área y sección nueva. El permiso por sección del CRM se conserva (candado + tarjeta).

### Decisiones de Carlos (23-nov, después de aprobar)
- **Finanzas (24-nov-2026):** sale de la espera por rondas, según `docs/plan-finanzas.md` §3.
- **Finanzas en espera (antes):** va junto con la fase de Finanzas (Facturación e-CF, CxC, CxP, Contabilidad, ARS y el plan de
  `plan-modulos-nuevos.md`). Primero se construyen esos módulos; luego se define y se construye esta área. Mientras,
  la pestaña Contabilidad sigue en el CRM.
- **Inteligencia (Eco IA) en espera:** se define cuando se desarrolle Eco IA (`plan-asistente-ia.md`).
- **Por fases, conectando lo ya migrado:** cada ronda de Configuraciones conecta, actualiza y optimiza los ajustes de
  los módulos que ya están en Ecognia (p. ej. Indicación médica en Plantillas, Clasificación de Ítems, retención de
  PACS, avisos de la Agenda): una sola fuente, sin duplicar pantallas, y lo que se guarda aquí lo leen esos módulos.

- **Actualizaciones seguras** (novedades, «Actualizar ahora» firmado con reversa, interruptores de mejoras): en el
  plan, `docs/plan-actualizaciones.md`.

## Referencia: las 19 pestañas del CRM
- Encabezado «Configuraciones / <sección>» con el ícono, el nombre en el color de la pestaña y su descripción.
- Las **19 pestañas** en `PestanasGoo`, en el mismo orden, cada una con **su color** (`--tc`) y su ícono; las que la persona
  no tiene permitidas se ven **con candado** (no se esconden) y muestran la tarjeta «No tienes permiso…» con quién es el
  superadministrador y «Lo que sí puedes configurar».
- Cada pestaña con **su misma vista, tarjetas, campos, botones y vistas previas** (CSS de `configuracion-*.css`):

| # | Pestaña (`?tab=`) | Color | Permiso / notas |
|---|---|---|---|
| 1 | Clínica (`clinica`) | | datos, logos, firma y sello |
| 2 | Horarios (`horarios`) | | |
| 3 | Contabilidad (`contabilidad`) | | pide «Ver contabilidad» |
| 4 | IA (`ia`) | | |
| 5 | Seguridad (`seguridad`) | | solo superadmin |
| 6 | Notificaciones (`notificaciones`) | | |
| 7 | Correo SMTP (`smtp`) | | solo superadmin |
| 8 | Permisos (`permisos`) | | solo superadmin |
| 9 | Historia clínica (`hc`) | | |
| 10 | Indicaciones (`indicaciones`) | | ya enlazada con Plantillas |
| 11 | Certificados (`certificados`) | #16a34a | vista del CRM (le gusta a Carlos) |
| 12 | Evaluación médica (`evaluaciones`) | #0d9488 | vista del CRM (le gusta a Carlos) |
| 13 | Documentos legales (`legales`) | #4f46e5 | |
| 14 | Nota de evolución (`notaevolucion`) | | |
| 15 | Médicos y especialidades (`especialidades`) | #d97706 | |
| 16 | Inventario (`inventario`) | #0f766e | |
| 17 | PACS (`pacs`) | #0284c7 | vista del CRM (le gusta a Carlos) |
| 18 | Ítems (`estudios`) | #0891b2 | ya migrada como «Clasificación y numeración»: se muda aquí igual |
| 19 | Asistente (`asistente`) | | |

(Los colores vacíos se copian de `$tabs_def` al escribir la ficha.)

- El sidebar sigue `plan-modulos-nuevos.md` §6: «Configuración» como título y **cada pestaña un ítem** que abre
  `/configuracion/<pestaña>` con esa pestaña activa; dentro de la pantalla siguen las `PestanasGoo`.
- `?tab=<clave>` del CRM redirige a la pestaña nueva (los enlaces de otros módulos siguen funcionando).

## Cómo se trabaja
- Antes de cada ronda: ficha de paridad `docs/modulos/configuracion.md` con cada campo, botón, validación y acción de
  `configuracion-actions.php` / `configuracion.js` de esa pestaña. Nada puede faltar.
- **Captura del CRM al lado de la migrada** para cada pestaña, para que Carlos compare antes de cerrar.
- Solo cambia lo que exige el kit (botones `ck-btn`, tarjetas `ck-card`, Personalizar, claro/oscuro, celular) y la
  corrección de errores del CRM (anotada en la ficha). El color de cada pestaña se conserva.
- Claves (SMTP, WhatsApp, IA) cifradas en el servidor; firmas y sellos en carpeta privada; cada guardado a la bitácora.
- Datos en PostgreSQL (`config.*`, migración nueva `039-*`); máximo 300 líneas por archivo (una subcarpeta por pestaña).

## Rondas propuestas
1. **config-1**: marco (encabezado, 19 pestañas con color y candado, tarjeta sin permiso, menú, redirecciones) +
   Clínica y Horarios.
2. **config-2**: Certificados, Evaluación médica, Documentos legales, Nota de evolución, Historia clínica, Indicaciones.
3. **config-3**: PACS, Ítems (mudanza), Inventario, Médicos y especialidades.
4. **config-4**: Notificaciones, Correo SMTP, Asistente, IA.
5. **config-5**: Seguridad, Permisos, Contabilidad.

## Mejoras opcionales (solo si Carlos las aprueba, una por una, sin cambiar las vistas)
1. Buscador de ajustes en el encabezado (escribes «logo» y te lleva a la pestaña y al campo).
2. Punto de aviso en la pestaña cuando falta algo (p. ej. correo sin probar, token de WhatsApp por vencer).
3. Barra fija «cambios sin guardar» con Descartar / Guardar y aviso al salir.
4. Vista previa del recordatorio por WhatsApp/correo con la preparación del paciente (`plan-items.md`).
