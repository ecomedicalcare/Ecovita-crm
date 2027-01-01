# Plazos y claves de seguridad

> Cada cuánto se revisa lo que vence (N8-05 de la auditoría). Aquí van solo los **nombres** de las claves: los valores nunca se
> escriben en el repositorio, en un PR ni en un chat. Cómo se cambia cada una: `docs/rotacion-claves.md`.

## Arreglar una falla en un paquete
El plazo cuenta desde que el aviso llega. «Avisos de paquetes» revisa cada lunes y deja la corrida en rojo si hay una alta o crítica.

| Gravedad | Plazo | Si todavía no hay versión corregida |
|---|---|---|
| Crítica, o ya se está usando en ataques | 2 días | Apagar la función que usa el paquete |
| Alta | 7 días | Anotarla en `tools/avisos-paquetes.mjs` con el motivo y la fecha de revisión |
| Media | 30 días | Anotarla y revisarla cada mes |
| Baja | 90 días | Entra con la actualización del trimestre |

Para saber si una versión publicada trae el paquete: GitHub › Actions › el despliegue de ese día › archivo `componentes-…` (se guarda 90 días).

## Versiones con fecha de vencimiento
| Qué | Dónde se ve | Cuándo actuar |
|---|---|---|
| Node.js del servidor | Base de datos › Servidor | Cambiar de versión 3 meses antes de que termine su soporte (la 26, en abril de 2029) |
| Next.js, React y los demás paquetes | `package.json` | Actualización menor cada trimestre; la mayor, antes de que la anterior se quede sin arreglos |
| PostgreSQL | Base de datos | Cada año, comprobar con SmarterASP que la versión sigue con soporte |
| Acciones de GitHub | `.github/workflows/` (fijadas por su huella) | Cada trimestre |

## Claves y certificados
| Nombre | Dónde vive | Cada cuánto |
|---|---|---|
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `MI_CITA_SECRET` | `.env.production` | 1 año |
| `CRON_SECRET` | `.env.production` y GitHub | 1 año |
| `PGPASSWORD` | `.env.production` y panel de SmarterASP | 1 año |
| `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` | GitHub | 1 año |
| `VISOR_CLAVE_SERVICIO` | `.env.production` y servidor del visor | 1 año |
| `TURNSTILE_SECRET_KEY`, `RECAPTCHA_SECRET_KEY` | `.env.production` | 2 años |
| `GOOGLE_CLIENT_SECRET`, `MICROSOFT_CLIENT_SECRET` | `.env.production` | Antes de su fecha de vencimiento (la de Microsoft siempre tiene una) |
| `MAIL_PASSWORD`, `ANTHROPIC_API_KEY` y las claves de correo, IA, SMS, WhatsApp y JCE | `.env.production` o Configuraciones | 1 año |
| `ECF_CLAVE_CIFRADO`, `DOSFA_CLAVE` | `.env.production` | No se cambian sin plan: cifran datos |
| Certificado digital del e-CF | Configuraciones › Facturación electrónica | Renovarlo 30 días antes de que venza |
| Certificado https del sitio | Panel de SmarterASP | Comprobar cada trimestre que se renueva solo |
| Clave de recuperación de los respaldos | Solo quien la guardó, fuera de Ecognia | Al cambiarla, guardar también la anterior |

El mismo día que se va alguien que conocía una clave, esa clave se cambia, sin esperar su fecha.

## Revisión de cada trimestre
1. Abrir la última corrida de «Avisos de paquetes» y cerrar lo que pasó de su plazo.
2. Mirar las fechas de las dos tablas de arriba.
3. Quitar accesos que ya no hacen falta: usuarios de Ecognia, GitHub y SmarterASP.
4. Anotar la fecha y quién lo hizo en la bitácora de la clínica.
