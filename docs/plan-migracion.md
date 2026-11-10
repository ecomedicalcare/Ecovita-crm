# Plan de migración (PHP → JS)

Estrategia: **convivencia sobre la misma MySQL**. El CRM PHP sigue en producción; cada módulo se rehace en la plataforma
nueva, se prueba en paralelo con los mismos datos y, cuando está a la par, el menú del PHP apunta a la pantalla nueva.
Al final se apaga el PHP.

Referencia de cada módulo (archivos, tablas, permisos, acciones): `MAPA-CRM.md` del repo `carcopilator`.

## Fase 0 · Base (hecha en este esqueleto)

- [x] Monorepo: `apps/web` (React + TS + Tailwind), `apps/api` (Next.js + Sequelize), `packages/shared`
- [x] Login JWT contra `admin_users` (hash `$2y$` de PHP), permisos `puede_*`, bloqueo por intentos, refresh rotativo con detección de reutilización
- [x] CORS, `server.js` + `web.config` para iisnode, `web.config` de SPA
- [x] Módulo piloto: lista de pacientes con búsqueda y paginación
- [ ] Verificación 2FA (`verificar-2fa.php`) y dispositivos de confianza
- [ ] Login con Google (`google-login.php`, `google-callback.php`)
- [ ] Cambio y recuperación de contraseña (`cambiar-contrasena.php`, `recuperar-contrasena.php`)
- [ ] Política de seguridad real (`seg_politica()`), registro en `login_intentos_fallidos` y `activity_logs`
- [ ] Sesión compartida PHP ↔ JS durante la convivencia (p. ej. el PHP acepta el JWT o un enlace firmado)
- [ ] Portar el kit visual: `CK.Goo` (pestañas liquid), `ck-btn`, toasts, confirmar, panel/modal, scroll sutil
- [ ] Pruebas (Vitest para API y componentes, Playwright para flujos)
- [ ] Script para empaquetar la API para FTP

## Fases siguientes (orden sugerido: de menos a más dependencias)

| # | Módulo | Notas |
|---|---|---|
| 1 | Pacientes (completo) | Ficha, alta/edición, foto, carnet, papelera. Piloto ya iniciado |
| 2 | Médicos | |
| 3 | Agenda y Tareas | El módulo más grande (28 archivos, 62 acciones); calendario, recordatorios (cron) |
| 4 | Historia clínica, Evaluación médica, Notas de evolución | Comparten estudios (`evaluacion_estudios_archivos`) |
| 5 | Certificados, Indicaciones, Vademécum | Generación de PDF (definir librería: Puppeteer o pdf-lib) |
| 6 | Docs. médico-legales, Empresas, Reporte de salud | |
| 7 | Ítems, Inventario, Facturación | |
| 8 | Finanzas, Contabilidad, Gasto Express, Reportes | |
| 9 | PACS | Visor DICOM, IA |
| 10 | Usuarios y permisos, Configuración, Papelera, Logs | Panel de superadmin |
| 11 | Eco (IA + Guía), Ayuda, Dashboard | |
| 12 | Crons (`cron-*.php`) | Tareas programadas en Node o en el programador de SmarterASP |

## Decisiones pendientes

- Archivos subidos (`uploads/`): misma carpeta del servidor o almacenamiento externo.
- Librería de PDF y de correo (el PHP usa SMTP/Brevo) y WhatsApp (Wati).
- Si la versión de Node de SmarterASP no alcanza, mover la API a un VPS.
