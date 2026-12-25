# Estándar · Contratos web ↔ API ↔ shared (CON)

Lo usa `auditor-contratos`. Los hallazgos siguen `_formato.md`; cada regla se cita como `contratos.md §N`.

1. Cada llamada de `api.ts` tiene su ruta y acción en la API, con el mismo método.
2. Lo que viaja entre web y API tiene un solo tipo y un solo esquema Zod, en `packages/shared`; la API valida con él.
3. La web solo lee campos que la API devuelve, con el mismo tipo (números convertidos, fechas con la zona de Santo Domingo).
4. La validación de la pantalla es la misma regla que la de la API (la de shared), con el mensaje de `MENSAJES_VALIDACION`.
5. El permiso de la ruta, el de `modulos/registro.ts` y la condición que muestra el botón coinciden: nadie ve un botón que le da 403.
6. Después de escribir, `invalidar()` refresca todas las listas que cambian.
7. Los errores de la API (`HttpError` con `campo`) se muestran en ese campo o en un aviso con salida.
8. No quedan acciones de la API sin uso ni tipos de shared huérfanos.
