# Pendientes para producción (configurar al final)

Carlos configurará el `.env.production` del servidor completo al final de la migración. Esta es la lista de lo que hay que
poner y comprobar. **Nunca se sube el `.env` real al repositorio**; la referencia de cada variable está en
`apps/api/.env.example` y en `apps/api/src/lib/env.ts`.

## 1 · Variables del `.env.production`
- [ ] `APP_URL`: dirección pública **real** de Ecognia, con `https://` si ya tiene certificado. Sale en el **enlace del QR**
      de los PDF (validación), en los correos y en los enlaces de descarga. Si queda mal, el QR lleva a otro sitio.
- [ ] `CRM_PUBLICO_URL`: dirección del CRM PHP mientras convivan (de ahí salen el logo y las fotos de los PDF).
- [ ] `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `PGSSL`: PostgreSQL de producción.
- [ ] `DB_*`: MySQL del CRM (solo lectura, para la copia en /migracion).
- [ ] `JWT_ACCESS_SECRET` y `JWT_REFRESH_SECRET`: dos claves largas y **distintas** (`openssl rand -base64 48`).
- [ ] `COOKIE_SECURE=true` en cuanto el dominio tenga HTTPS; `COOKIE_SAMESITE=strict`.
- [ ] `CORS_ORIGINS`: el dominio de Ecognia.
- [ ] `TURNSTILE_*` o `RECAPTCHA_*`: las mismas claves del `config.php`, **con el dominio de Ecognia agregado** en
      Cloudflare / Google.
- [ ] `MAIL_*`: solo si Configuraciones › Correo no tiene el SMTP.
- [ ] `CRON_SECRET`: clave al azar; programar las llamadas a `/api/cron/*` con ella.
- [ ] `WEB_RESERVA_ORIGENES` y `WEB_RESERVA_EXITO`: si la página web envía reservas.

## 2 · Comprobaciones después de configurarlo
- [ ] `/api/health` responde `{"ok":true,"db":"ok"}`.
- [ ] Emitir una receta y una orden de prueba: en el PDF salen el **logo**, la **firma** y el **sello** del médico, y el
      **QR** abre la página de validación en el dominio correcto.
- [ ] Lo mismo en Certificados y Médico-legales (firma, sello y QR).
- [ ] Iniciar sesión con el captcha real (Turnstile o reCAPTCHA) y revisar la **consola del navegador**: sin errores de
      CSP (Content-Security-Policy) ni del captcha.
- [ ] Enviar un documento por correo y comprobar que el enlace de descarga funciona.
