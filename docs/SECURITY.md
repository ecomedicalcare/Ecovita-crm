# Seguridad · Qué se protege

> Va desde el primer día. Ante la duda, la opción más segura, y se dice. Detalle e historia de arreglos:
> `docs/seguridad.md`; plan: `docs/plan-auditoria-seguridad.md` y `docs/plan-centro-seguridad.md`.

## Quién entra
- Login con usuario y contraseña (`POST /api/auth/login`), con bloqueo por intentos fallidos y **2FA** opcional.
  Hay rutas para Google, Microsoft y llaves de acceso (login-3 en curso, `plan-acceso.md`).
- Lo gestiona: Ecognia mismo (sin terceros): JWT HS256 con `jose`.
- **Access token 15 min** solo en memoria; **refresh 7 días** en cookie httpOnly limitada a `/api/auth`, guardado como
  hash, **rota en cada uso** y si se reutiliza uno viejo se revoca toda la cadena.
- Portal del paciente: número + clave + fecha de nacimiento, sesión de 30 min.

## Quién puede qué
Permisos `puede_*` por usuario en `seguridad.usuario_permisos` (136 distintos en la API), con plantillas de permisos.
`superadmin` los tiene todos. Lo fino (dueño, separación de funciones: quien aprueba no desembolsa) se revisa en el
servicio.

| Rol (plantilla) | Ve | Cambia | Borra |
|---|---|---|---|
| Superadmin | todo | todo | todo (borrado lógico) |
| Administrador | según plantilla | según plantilla | según plantilla |
| Médico | sus pacientes, agenda, documentos | sus documentos e informes | nada firmado |
| Recepción / caja | agenda, pacientes, cobro | citas, cobros | nada |

**Los permisos se comprueban en el servidor** (`conAuth` en cada ruta; `npm run revisar-rutas` deja el PR en rojo si
falta). Esconder un botón no protege nada.

## Secretos
- En variables de entorno (`.env.local` / `.env.production`), nunca en el código; al repo solo `.env.example`.
- `tools/escanear-secretos.sh` en cada `verificar` y en el CI.
- Nada privado llega al navegador (el access token es lo único y vive en memoria).
- Si una clave se filtra, se cambia ese mismo día (secretos JWT nuevos invalidan todas las sesiones).

## Lo que entra
- Todo se valida en el servidor con Zod (422 con los campos).
- Límite de intentos por ventana en PostgreSQL (`lib/limites.ts`, 20 usos: login, 2FA, reserva, portal, recuperar).
- Archivos: tipos permitidos y tamaño por ruta (15 MB general, 60 MB collage PACS, en `middleware.ts`).
- Cabeceras: CSP sin JS en línea, HSTS, `nosniff`, `X-Frame-Options: SAMEORIGIN`.

## Datos personales
- Guardamos lo clínico y personal que exige la atención (Ley 172-13, Ley 42-01; matriz en `docs/legal/`).
- Exportaciones y descargas a la bitácora; lo público (`/validar`) sin contenido clínico.
- En los registros nunca: contraseñas, tokens, claves ni datos de tarjeta.

## Antes de publicar
- [x] Ninguna ruta privada responde sin login (`revisar-rutas` en el CI).
- [x] Un usuario no ve datos de otro cambiando un id (`e2e/flujos/10-idor.spec.ts`).
- [x] No hay claves en el código ni en el repositorio (escaneo de secretos).
- [x] Los errores no enseñan detalles internos (`lib/http.ts` → 500 genérico).
- [~] Dependencias: `npm audit` en el CI solo informativo.

## Qué falta por reforzar
1. **`npm audit` no bloquea** el PR: decidir si los avisos «high» lo dejan en rojo.
2. **Tabla de roles real:** los roles son plantillas editables; falta exportar la matriz plantilla × permiso para que
   Carlos la revise de un vistazo.
3. **Retención y borrado de datos personales** (derecho de supresión, Ley 172-13) sin procedimiento escrito.
4. Probar la CSP con el captcha real en producción (pendiente en `seguridad.md`).
5. Prueba de ataque con Strix antes del lanzamiento (`pendientes-produccion.md` §5).
