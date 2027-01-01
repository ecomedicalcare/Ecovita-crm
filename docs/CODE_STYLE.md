# Estilo de código · Cómo se escribe Ecognia

> Que todo parezca escrito por la misma persona, aunque lo escriba la IA. Sale del código real (20-dic-2026); el
> detalle por capa está en la skill `ecognia-arquitectura`.

## Lenguaje y herramientas
- TypeScript en modo estricto en web, API y shared.
- Formato: Prettier (`.prettierrc.json`; hoy solo se exige en `components/`, `estilos/` y `lib/utils.ts`).
- Linter: ESLint (`eslint.config.mjs` en la web; la API se revisa con tipos y pruebas: Next 16 quitó `next lint`).
- Mapa del código: graphify (`graphify def/callers/outline`) antes de leer o buscar.

## Nombres (en español)
| Qué | Así | Ejemplo |
|---|---|---|
| Componentes y páginas | PascalCase | `PaginaTareas`, `EnviarPaciente` |
| Hooks | `use` + PascalCase | `useImagenesEnvio`, `useVista` |
| Funciones y variables | camelCase | `listar`, `planAdjuntosPacs` |
| Constantes | MAYÚSCULAS | `MAX_MB_ENVIO_PACS` |
| Archivos de componentes | PascalCase.tsx | `ImagenesEnvio.tsx` |
| Archivos de lógica | camelCase.ts | `seleccion.ts`, `api.ts` |
| Base de datos | snake_case, esquema.tabla | `pacs.informes`, `creado_en` |
| Rutas de la API | `/api/<modulo>/<accion>` | `/api/pacs/enviar` |
| Permisos | `puede_<verbo>_<cosa>` | `puede_ver_pacs` |

## Reglas
- Antes de crear algo, busca si ya existe (kit, `shared`, `lib/`).
- Máximo 300 líneas por archivo (`npm run limite-lineas`); se divide por responsabilidad.
- Funciones cortas que hacen una sola cosa; nada de abstracciones «por si acaso».
- Errores: `throw new HttpError(status, 'Mensaje para el usuario.', 'campo')` en la API; en la web `ErrorApi` con
  salida para el usuario.
- Comentarios: el **porqué**, con fecha cuando es una regla de Carlos.
- Estilos solo con Tailwind y tokens; nada de `style={{}}`, colores fijos ni CSS nuevo en `modulos/`.
- Datos con `useConsulta`, nunca `useEffect` + fetch sueltos.

## Nunca
- Dependencias nuevas sin preguntar.
- Copiar y pegar lógica: se saca a una función (o a `shared` si la usan web y API).
- Cambiar archivos que no tienen que ver con la tarea.
- Código muerto, `console.log` olvidados o identificadores del modelo de IA en commits.
- Leer, comparar o portar el CRM PHP.

## Qué falta por reforzar
1. **Prettier no cubre todo**: solo tres carpetas; ampliarlo a `modulos/` por módulo (cuando pase su ronda twm-*)
   para no generar un PR gigante.
2. **La API no tiene linter**: Next 16 quitó `next lint`. Falta ponerle ESLint directo con la configuración de la web.
3. No hay regla escrita de nombres para pruebas (`*.test.ts`, `NN-tema.spec.ts`): queda anotada en `TESTING.md`.
