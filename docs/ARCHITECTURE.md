# Arquitectura · Cómo funciona Ecognia por dentro

> Dónde va cada cosa y por qué. La IA no cambia de tecnología ni de estructura sin proponerlo a Carlos. El detalle de
> cómo se escribe cada capa está en la skill `.claude/skills/ecognia-arquitectura` (obligatoria antes de tocar código).

## La foto
Una SPA de React habla con una API de Next.js (solo route handlers) que guarda todo en PostgreSQL. Los tipos y reglas
que comparten ambas viven en `packages/shared`. Un solo sitio IIS sirve la web y la API.

```text
Navegador (React 19 SPA) → API Next.js 15 (/api/<modulo>/[accion]) → PostgreSQL 16
                                   ↘ servicios externos: SMTP (correo), DGII (e-CF), WhatsApp, captcha
```

## Tecnología elegida
| Pieza | Elegido | Por qué |
|---|---|---|
| Lenguaje | TypeScript estricto en todo (Node ≥ 20.9; el CI y el servidor usan 26) | Un solo idioma y tipos compartidos |
| Frontend | React 19 + Vite 6 + React Router 7 (SPA) | Rápida, sin servidor de páginas |
| Estilo | Tailwind v4 + shadcn/ui (Radix) con el aspecto del kit | Un solo origen de tokens, sin CSS propio |
| API | Next.js 15 route handlers, `zod` | Rutas delgadas, validación tipada |
| Base de datos | PostgreSQL 16 con esquemas por área | Integridad, transacciones, `timestamptz` |
| Login | JWT propio con `jose` (access 15 min en memoria + refresh 7 días en cookie httpOnly que rota) | Sin terceros; compatible con hashes PHP |
| Correo | `nodemailer` por SMTP | Lo que tiene la clínica |
| Gráficas | Chart.js por `kit/graficas` | Una sola librería |
| PDF | HTML en el navegador → hojas paginadas (motor de bloques TipTap para documentos) | Tamaño de papel configurable |
| Hosting | SmarterASP (IIS + iisnode), despliegue por GitHub Actions | El hosting actual de la clínica |

## Carpetas
```text
packages/shared/src/          tipos, esquemas Zod y cálculos (dinero, ITBIS, NCF, nómina)
apps/api/src/app/api/<m>/     rutas delgadas: permiso, acción, json()   (168 route.ts)
apps/api/src/modulos/<m>/     servicios con SQL (comun, leer, escribir, <tema>)
apps/api/src/lib/             pg, http, auth, limites, archivos, imagenes, cifrado, validacion
apps/web/src/modulos/<m>/     Pagina<M>.tsx, api.ts, use<Algo>.ts, partes  (46 módulos)
apps/web/src/modulos/registro.ts  rutas, permiso y carga perezosa de cada módulo
apps/web/src/kit/ · components/ui · components/ecognia   piezas visuales
apps/web/src/estilos/tokens*.css  tokens (@theme)
sql/pg/NNN-*.sql              migraciones (132)
e2e/flujos/                   Playwright · tools/  revisores del CI
```

## Reglas de convivencia
- La interfaz nunca habla con la base: pasa por `api.ts` del módulo → ruta → servicio.
- La lógica de negocio vive en `modulos/<m>/` de la API y los cálculos puros en `shared`; nunca en componentes.
- Datos en la web con `useConsulta` (caché y refresco detrás), escrituras con `invalidar()`.
- Cada ruta con `conAuth('puede_…')`; SQL solo con `sel`/`uno`/`ej`/`tx` y parámetros `:nombre`.
- Máximo 300 líneas por archivo; se divide por responsabilidad.
- Nada depende del CRM PHP; archivos en la carpeta propia de Ecognia, nunca públicos.

## Así viaja un dato (ejemplo: crear una cita)
1. Recepción llena el modal de cita (`modulos/agenda`); la web valida con el esquema de `shared`.
2. `api.ts` hace `POST /api/agenda/guardar` con el access token.
3. `conAuth('puede_…')` comprueba quién es y su permiso; el servicio vuelve a validar con Zod.
4. Se guarda en `agenda.*` dentro de una transacción y se anota en la bitácora.
5. Responde JSON; `invalidar('/api/agenda/')` refresca la Agenda.

## Si algo se cae
- **Base de datos:** la API responde 500 «Error interno del servidor» sin detalles; la web muestra el error con
  «Reintentar» y la última foto en caché.
- **Servicio externo (correo, DGII, WhatsApp):** el envío falla con mensaje claro y queda en la bitácora; e-CF con
  reintento y estado pendiente.

## Decisiones que no se tocan
Ver `docs/DECISIONS.md` (PostgreSQL, sin PHP, kit único, Tailwind, Chart.js, sin letras externas…).

## Qué falta por reforzar
1. **`README.md` está desactualizado:** habla de modelos Sequelize (`apps/api/src/models/`, ya no existe), de
   `admin_users` y del 2FA «pendiente» (ya está). Hay que reescribirlo con esta foto.
2. La tabla de «si algo se cae» no está probada para la DGII ni el SMTP caídos (falta prueba automática).
3. No hay diagrama de módulos y dependencias entre ellos (Agenda → POS → Ventas → Contabilidad); está en texto en
   `plan-auditoria-flujos.md`.
