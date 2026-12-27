# API · Cómo se hablan la web y el servidor

> Cada ruta, qué recibe y qué devuelve. La IA no crea rutas sin proponerlas. El código manda: 168 `route.ts` en
> `apps/api/src/app/api/` y los tipos de entrada y salida en `packages/shared` (Zod).

## La forma de siempre
- Ruta: `/api/<modulo>/<accion>` con un mapa de acciones por método (`GET` lee, `POST` escribe).
- Permiso: `conAuth('puede_…')` en cada ruta (o `rutaPerfil`, `rutaAdmin`, `soloSuperadmin`, o en la lista de
  públicas de `tools/revisar-rutas.mjs`).
- Bien: el objeto pedido tal cual (`{ ... }` o `[...]`), con `Cache-Control: no-store, private` en datos clínicos.
- Con error (`lib/http.ts`):
```json
{ "error": "Mensaje claro para el usuario.", "codigo": "campo_o_motivo" }
```
- Datos inválidos: **422** `{ "error": "Datos inválidos", "codigo": "validacion", "detalles": { "campo": ["…"] } }`.
- Error no controlado: **500** `{ "error": "Error interno del servidor" }` (sin detalles; el detalle va al registro).
- Códigos usados: 400 entrada mal formada, 401 sin sesión, 403 sin permiso, 404 no existe, 409 conflicto (estado o
  archivo faltante), 413 pesa mucho, 422 validación, 429 demasiados intentos.

## Módulos (carpetas de `app/api`)
agenda · apps · archivos · auth · basedatos · certificados · compras · configuracion · contabilidad · contactos ·
correos · cron · dashboard · docmed · documentos · ecf · empresa · empresas · evaluaciones · gasto-express · health ·
historia · honorarios · inventario · items · kiosco-ponche · ponche-tableta (pública, con la llave de la tableta) · marco · medico-legales · medicos · migracion ·
mis-honorarios · nomina · notas · pacientes · pacs · padron · perfil · plantillas · ponchar · ponche · preferencias ·
publico · reloj · reporte-salud · reportes · seguros · tareas · tesoreria · tv · usuarios · vademecum · ventas · visitas

## Ejemplos
### `POST /api/auth/login`
- Login: no · Recibe: `{ usuario, password, captcha? }` · Devuelve: access token y usuario (o `requiere_2fa`) ·
  Errores: `{ success: false, error, codigo }` (datos incorrectos, cuenta bloqueada por intentos o inactiva).

### `GET /api/health`
- Login: no · Devuelve: `{ ok: true, db: "ok" }` o `motivo` si falla.

### `POST /api/pacs/enviar`
- Login: sí · Permiso: el de PACS · Recibe: estudio, canal, `modoImagenes`, archivos, `por_enlace` ·
  Valida: tope de 20 MB · Errores: 413 `pesa_mucho`, 409 `archivo_falta`.

## Qué falta por reforzar
1. **No hay catálogo generado de rutas**: con 168 rutas y varias acciones cada una, conviene un script que liste
   ruta · método · acción · permiso (sale de `revisar-rutas`) y lo escriba aquí, en vez de mantenerlo a mano.
2. **Formas de éxito distintas** entre módulos (algunos `{ ok: true }`, otros el objeto); la guía pide un formato
   único `{ data, error }`. No se recomienda cambiarlo ahora (rompe todo); sí fijar la regla para lo nuevo.
3. El login conserva la forma heredada `{ success, error, codigo… }`: anotar como excepción.
