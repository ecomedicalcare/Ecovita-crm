# Novedades (`novedades`)

> Pedido de Carlos (29-dic-2026): «una opción de ver las novedades del CRM como lo hacía el CRM anterior», donde quede
> registrada cada optimización o mejora, y que cada mejora sea notificada.

## Lo que hace
- **Ruta** `/novedades`, sin permiso (como la ayuda). Se abre desde el menú de la cuenta, la campana, el Centro de ayuda
  (pestaña Novedades, con las dos últimas publicaciones) y Ctrl+K («novedades», «mejoras», «qué hay de nuevo»).
- **Publicadas**: cada día con sus mejoras, marcadas **Nuevo**, **Mejora** o **Arreglo** y dónde aplican. Lo publicado
  desde la visita anterior lleva «Nuevo para ti». Buscador sin tildes y «Ver anteriores» de 8 en 8 días.
- **En camino**: lo que falta por mejorar o se está haciendo; pasa a «Publicadas» al fusionarse.
- **Aviso**: la campana muestra «N novedades en Ecognia desde tu última visita» y el menú de la cuenta, «N nuevas».
  Al abrir Novedades se apaga en todas las pestañas. Quien nunca entró ve como nuevo solo el último día.

## Cómo está hecho
- Fuente única: `docs/novedades.md` (formato en su cabecera). La web lo empaqueta con `?raw` en su propio trozo de JS
  (`modulos/novedades/datos.ts`), que el encabezado pide 2,5 s después del arranque: sin tabla, sin API y sin peso en
  la carga inicial. Lector y conteo en `packages/shared/src/novedades.ts`.
- Lo visto: una fecha por usuario en `localStorage` (`ecognia:novedades-vistas:<id>`), sin datos de pacientes.
- `packages/shared/test/novedades.test.ts` revisa el formato de `docs/novedades.md` y que no queden códigos internos
  (rondas, números de PR, migraciones): el CI queda en rojo si una línea no lo cumple.

## Regla
Cada PR que cambie algo que se vea o se use agrega su línea en `docs/novedades.md` (CLAUDE.md, «Arranque y proceso»).
