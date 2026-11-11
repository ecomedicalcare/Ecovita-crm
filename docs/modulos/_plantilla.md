# <Nombre del módulo> (`<clave>`)

Copiar este archivo como `docs/modulos/<clave>.md` al empezar el módulo.

## Origen en el CRM PHP
- **Sección en MAPA-CRM.md:** <clave>
- **Archivos PHP/JS/CSS:** …
- **Tablas:** …
- **Permisos:** …

## Destino en Ecovita
| Parte | Archivo(s) |
|---|---|
| Tipos y Zod | `packages/shared/src/<clave>.ts` |
| Modelos | `apps/api/src/models/…` |
| Servicio | `apps/api/src/modulos/<clave>/servicio.ts` |
| Endpoints | `apps/api/src/app/api/<clave>/…` |
| Pantalla | `apps/web/src/modulos/<clave>/…` |
| Registro | entrada `<clave>` en `apps/web/src/modulos/registro.ts` |

## Reestructuración (qué cambió de lugar o de orden)
- …

## Lista de paridad
Una línea por cada función que el usuario puede ver o hacer en el PHP. Nada puede faltar; el estilo y el orden pueden
cambiar (regla de Carlos). Si una función queda en otro lugar, se anota dónde («→ pestaña X», «→ menú de la fila»).
Se marca solo cuando se probó contra el PHP con los mismos datos.

### Pantallas y pestañas
- [ ] …

### Acciones (`<clave>-actions.php`)
- [ ] `accion` — qué hace — permiso

### Validaciones y reglas
- [ ] …

### PDF, correo, WhatsApp, exportaciones
- [ ] …

### Diseño
- [ ] Celular · [ ] Tablet · [ ] Escritorio · [ ] Claro · [ ] Oscuro

## Diseño normalizado al kit
Piezas que en el CRM PHP tenían una variante propia y aquí usan la pieza común del kit (con el color del módulo), o «ninguna».

## Diferencias aceptadas
Cambios intencionales respecto al PHP (con motivo), o "ninguna".

## Notas para soporte
Lo que un desarrollador necesita saber para mantener este módulo.
