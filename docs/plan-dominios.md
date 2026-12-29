# Plan de dominios de Ecognia

Carlos, 9-dic-2026. Dice en qué dirección vive Ecognia hoy y a cuál se mudará si se vende a otros centros. **Hoy manda la
opción B.** La opción A queda registrada para cuando se decida vender.

## 1. Lo que ya había en `main` (revisado el 9-dic)

- El 9-dic Ecognia se publicaba en **`medicrm.ecomedicc.do`**, por `http://` y sin certificado. Desde el 28-dic vive en
  **`https://ecognia.ecomedicc.do`** (§5 y §6).
- El multiempresa ya se nombraba en varios documentos, pero ninguno era un plan de dominios:
  - `docs/marca-ecognia.md` y `docs/plan-identidad-ecognia.md` tratan de la marca, no de la dirección;
  - `docs/plan-escritorio-offline.md` §6 separa los datos por empresa (`empresa_id` o una base por empresa);
  - `docs/finanzas-traspaso-claude-code.md` deja abiertas la fase 8 y la pregunta 9 («¿multi-tenant desde el inicio?»).
- Por eso este documento es nuevo. El diseño de datos multiempresa sigue en `plan-escritorio-offline.md` §6.

## 2. Opción B: hoy, uso interno en un subdominio de ecomedicc.do (elegida)

- Ecognia sigue en un subdominio de `ecomedicc.do`, solo para el centro.
- **Nombre confirmado (Carlos, 28-dic-2026): `ecognia.ecomedicc.do`.** El cambio es de raíz y **sin redirección**: la
  dirección anterior se quita del sitio y nada la sigue usando (QR, reservas, turnos, ponche, correos). Ver §5.
- **Conviene decidir el nombre antes de cargar las claves de Google y Microsoft y antes de registrar huellas**, porque
  las tres cosas quedan atadas a la dirección.
- Privado: `robots.txt` con `Disallow: /`, la cabecera `X-Robots-Tag: noindex` y la etiqueta `meta robots`.
  El login no se publica en buscadores.

Pasos para Carlos en el panel de SmarterASP, con el nombre elegido `<sub>`:

1. Agregar el subdominio y apuntarlo a la carpeta del sitio (`/Eco-crm`). Si se cambia el nombre, se agrega el nuevo y se
   quita el viejo cuando el nuevo funcione (§5, sin redirección).
2. Certificado SSL gratis (Let's Encrypt) para `<sub>`.
3. `.env.production`:
   - `APP_URL=https://<sub>`;
   - `CORS_ORIGINS=https://<sub>`;
   - `FORZAR_HTTPS=true` y `COOKIE_SECURE=true`.
4. Direcciones de vuelta en las consolas (`docs/guia-google-microsoft.md`):
   - `https://<sub>/api/auth/google/callback`;
   - `https://<sub>/api/auth/microsoft/callback`.
5. Si se cambia `medicrm` por el nombre nuevo, cambiar también el comentario del flujo de despliegue y las menciones de
   `docs/flujo-migracion.md`. Ese cambio lo hace Claude en un PR cuando Carlos confirme el nombre.

## 3. Opción A: a futuro, dominio propio al vender Ecognia (registrada, no se hace todavía)

- **`ecognia.do`** sería la página que promociona Ecognia (pública e indexable). Es un sitio aparte del CRM.
- **`app.ecognia.do`** sería la aplicación: el login de todos los centros. Los nombres son ejemplos y aún no están
  decididos.
- Opcional más adelante: un subdominio por centro (`<centro>.ecognia.do`). Para eso hacen falta tres cosas:
  - el diseño de datos por empresa (`plan-escritorio-offline.md` §6);
  - un certificado comodín (`*.ecognia.do`);
  - un ajuste en las llaves de acceso.
- **Llaves de acceso (huella o Face ID) y dominio:** hoy el identificador de las llaves sale del nombre de `APP_URL`
  (`rpDe` en `apps/api/src/modulos/acceso/llaves/rp.ts`).
  - Con un subdominio por centro, conviene una variable `WEBAUTHN_RP_ID=ecognia.do`. Así una misma huella sirve en
    `app.ecognia.do` y en `<centro>.ecognia.do`.
  - Es un cambio pequeño y se hace en la ronda del multiempresa.
- Antes de empezar, Carlos decide:
  1. comprar `ecognia.do` (NIC.do) y, si puede, `ecognia.com`, para que nadie lo tome;
  2. el nombre de la aplicación (`app.` u otro);
  3. si cada centro tendrá su subdominio o todos entran por `app.`.

## 4. Lista para mudarse de un dominio a otro (de B a A, o al renombrar el subdominio)

Sale de cómo está hecho Ecognia hoy. Nada se pierde, pero cada punto hay que hacerlo:

- [ ] **Certificado** en el dominio nuevo antes de cambiar nada.
- [ ] **`.env.production`:** `APP_URL` y `CORS_ORIGINS` con el dominio nuevo; reiniciar el sitio.
- [ ] **Google y Microsoft:** agregar las direcciones de vuelta nuevas en las dos consolas. Se dejan las viejas hasta
      terminar la mudanza; la llave secreta no cambia.
- [ ] **Huella o Face ID:** las llaves de acceso quedan atadas al dominio donde se crearon y no funcionan en el nuevo. Cada
      usuario las vuelve a registrar en Mi perfil › Seguridad. Mientras, entra con su contraseña y, si es administrador,
      con el código 2FA. Avisar a los usuarios antes.
- [ ] **Redirección 301** del dominio viejo al nuevo, por lo menos durante el tiempo que se guardan los documentos. Los QR ya impresos
      (validación de informes de PACS, facturas y certificados) llevan la dirección vieja y deben seguir abriendo.
- [ ] **Correos:** los enlaces de los correos ya enviados apuntan a la dirección vieja y la redirección los cubre. Los nuevos
      salen con `APP_URL`.
- [ ] **Sesiones:** la cookie es del dominio, así que cada usuario vuelve a iniciar sesión una vez.
- [ ] **Vigilancia** (UptimeRobot, `…/api/health`) con la dirección nueva.
- [ ] **Documentos del repo:** el comentario del flujo de despliegue, `docs/flujo-migracion.md`, `docs/pendientes-produccion.md` y
      este plan.

## 5. Mudanza a `ecognia.ecomedicc.do` (28-dic-2026), en este orden

Lo hace Carlos en los paneles; Claude lo guía por capturas. Ninguna clave se manda por chat.

1. **DNS:** ver dónde se manejan los DNS de `ecomedicc.do` (SmarterASP, NIC.do, Cloudflare u otro). Si no son de
   SmarterASP, crear un registro para `ecognia` igual al que hoy tiene `medicrm` (mismo CNAME o la misma IP).
2. **SmarterASP › Sitio › Dominios:** agregar `ecognia.ecomedicc.do` al **mismo sitio** que `medicrm` (la misma carpeta).
   Cuando la nueva funcione (paso 4), se quita la dirección anterior del sitio: no se redirige (Carlos, 28-dic-2026).
3. **Certificado SSL** (Let's Encrypt, gratis) para `ecognia.ecomedicc.do`.
4. **`.env.production`** (por FTP, en la carpeta del sitio, nunca en el repo):
   ```
   APP_URL=https://ecognia.ecomedicc.do
   CORS_ORIGINS=https://ecognia.ecomedicc.do
   FORZAR_HTTPS=true
   COOKIE_SECURE=true
   ```
   Se reinicia el sitio (o se sube `reinicio.txt`). Comprobar `https://ecognia.ecomedicc.do/api/health`.
5. **Claves que faltan** en el mismo archivo, cada una larga y al azar (`openssl rand -base64 48`): `DOSFA_CLAVE` (una vez
   puesta no se cambia), `CRON_SECRET`, `ECF_CLAVE_CIFRADO` y `ALERTA_ERRORES_A`. Los `JWT_*` se cambian por unos nuevos
   aprovechando la mudanza (todos vuelven a entrar una vez, que igual pasa por el cambio de dominio).
6. **Base de datos:** `PG_POOL_MAX` según el límite de conexiones del plan de SmarterASP; `PGSSL_CA` si dan el
   certificado. Las variables `DB_*` (MySQL viejo) solo sirven para /migracion y se vacían tras el corte.
7. **Google y Microsoft:** `docs/guia-google-microsoft.md` con `https://ecognia.ecomedicc.do`. Si ya existían clientes con
   `medicrm`, se agrega la dirección nueva y se deja la vieja hasta terminar.
8. **Captcha** (Turnstile o reCAPTCHA): agregar `ecognia.ecomedicc.do` a los dominios permitidos de la clave.
9. **QR y enlaces:** en el código no hay ninguna dirección fija. Los QR de los impresos (facturas, certificados, PACS,
   recetas, notas, evaluaciones, reporte de salud, carnet) y los enlaces de turnos (TV), ponche (tableta) y reservas salen
   de la página abierta (`location.origin`) o de `APP_URL`, así que todo lo nuevo sale con `ecognia`. Lo que vive fuera
   del CRM se cambia a mano: el código de reservas pegado en la página web de la clínica (Configuraciones › Horarios ›
   Reserva en línea, copiar de nuevo), el enlace de la TV de turnos y el de la tableta de ponche (abrirlos otra vez desde
   su pantalla), y el webhook de WhatsApp/Instagram en Meta si está activo. Lo impreso antes del vaciado del 30-dic no se
   conserva (plan limpio).
10. **Después:** avisar que las huellas o Face ID se vuelven a registrar en Mi perfil › Seguridad; cambiar UptimeRobot a la
   dirección nueva; si una página web externa manda reservas, revisar `WEB_RESERVA_ORIGENES` y `WEB_RESERVA_EXITO`.

## 6. Inventario de enlaces y QR que usaban `medicrm` (29-dic-2026)

Revisado en `main` (commit `625bc85`). **En el código no queda ninguna dirección `medicrm`.** Cada QR y enlace sale de la
página abierta (`location.origin`, en la web) o de `APP_URL` (en la API), así que todo lo que se genere desde
`ecognia.ecomedicc.do` sale ya con la dirección nueva, sin tocar código. Los PDF no se guardan: se arman al pedirlos, y
al reimprimir un documento su QR sale con `ecognia`. Las validaciones (`/validar/...`) van por la clave del documento,
no por el dominio.

| Qué | De dónde sale la dirección | Qué hacer |
|---|---|---|
| QR de facturas, cotizaciones, certificados, recetas e indicaciones, notas, evaluaciones, reporte de salud, PACS y médico-legales | `location.origin` (web) o `APP_URL` (API, `medicolegal/verificar`) | Nada. Lo impreso antes del 30-dic se borra con el vaciado (lim-2) |
| **Carnet del paciente** (QR a `/pacientes/<id>`) | `location.origin` | **Reimprimir** los carnets que se hayan entregado: los pacientes quedan tras el vaciado y su QR viejo apunta a `medicrm` |
| Correos (citas, avisos, nómina, honorarios, accesos, logo) | `APP_URL` | Nada si `APP_URL` ya es `https://ecognia…`. Los correos ya enviados con `medicrm` dejan de abrir; reenviar solo lo vigente |
| TV de turnos (`/tv`, `/panel-tv`) | `location.origin` + clave | Abrir de nuevo el enlace desde Configuraciones › Turnos o Inicio › TV y cargarlo en la pantalla |
| Tableta de ponche (`/tableta-ponche`) | `location.origin` + llave | Volver a abrirla desde Nómina › Ponche › Tableta |
| Reservas en la web de la clínica (`reservar.js`) | `location.origin` | Copiar de nuevo el código de Configuraciones › Horarios › Reserva en línea y pegarlo en la web |
| Webhook de WhatsApp/Instagram en Meta | `APP_URL` + `/api/publico/meta` | Cambiarlo en Meta si está activo |
| Google y Microsoft (inicio de sesión) | `APP_URL` | Ya hechos con `ecognia` (28-dic). Quitar `medicrm` de los clientes viejos cuando ya no se use |
| Huellas y Face ID (llaves de acceso) | dominio de `APP_URL` | Cada usuario las registra otra vez en Mi perfil › Seguridad |
| POS sin conexión y app instalada | se guardan por dominio en cada equipo | Antes de quitar `medicrm`, subir las ventas pendientes del POS en cada caja; luego instalar la app desde `ecognia` y borrar la vieja |
| Valores escritos a mano en la base (textos de configuración, plantillas) | lo que alguien haya escrito | Correr `tools/buscar-medicrm.sql` (solo lee) y corregir lo que salga desde su pantalla |
| Favoritos, UptimeRobot, captcha | fuera del CRM | Cambiar a la dirección nueva |

El código de 2FA (Google Authenticator) no depende del dominio y sigue igual.
