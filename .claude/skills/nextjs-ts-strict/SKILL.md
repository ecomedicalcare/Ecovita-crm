---
name: nextjs-ts-strict
description: Reglas de TypeScript estricto para Ecognia (web React 19 + Vite y API Next.js 15). Úsala al escribir, revisar o auditar tipos — any, aserciones (as unknown as, as never), respuestas de la API sin tipar, props de React, Zod en el borde y tsc --noEmit. También en la fase arq-4 de docs/plan-auditoria-arquitectura.md.
---

# TypeScript estricto en Ecognia

Manda `CLAUDE.md` y la skill `ecognia-arquitectura`. Esta skill solo afina los tipos.

## Reglas
1. `tsconfig.base.json` ya trae `strict` y `noUncheckedIndexedAccess`: no se apagan por archivo ni por carpeta.
2. **Cero `any`.** Para lo desconocido, `unknown` y se estrecha (Zod, `in`, `typeof`).
3. **Sin `as unknown as T` ni `as never`** salvo en el borde con una librería mal tipada (Chart.js, pg), con un
   comentario del porqué en la misma línea. Cada aserción nueva justifica su existencia en el PR.
4. **El borde se valida, no se afirma:** lo que entra a la API (`req.json()`, `searchParams`) pasa por un esquema Zod de
   `@ecovita/shared`; la web recibe `api<T>()` con el tipo de `@ecovita/shared`, nunca un tipo escrito a mano en el módulo.
5. Las filas SQL se tipan en `sel<T>()` / `uno<T>()` con el tipo de la fila, y se convierten a objeto de dominio en
   `comun.ts` del módulo (filas → objetos).
6. Props de React con `type Props = {...}` explícito; eventos con sus tipos de React; nada de `React.FC`.
7. Uniones discriminadas para estados (`{ estado: 'cargando' } | { estado: 'listo'; datos: T }`), no booleanos sueltos.
8. `satisfies` en vez de `as` para objetos de configuración (mapas de acciones, columnas, opciones de gráfica).
9. `// @ts-ignore` prohibido; `// @ts-expect-error` solo con motivo y fecha.

## Cómo auditar
```bash
npx tsc --noEmit -p apps/web && npx tsc --noEmit -p apps/api && npx tsc --noEmit -p packages/shared
grep -rnE ":\s*any\b|as any|<any>" apps packages --include=*.ts --include=*.tsx | grep -v node_modules
grep -rn "as unknown as\|as never" apps packages --include=*.ts --include=*.tsx | grep -v node_modules
```
Reporta por archivo: línea, el tipo afirmado y qué esquema o tipo de `@ecovita/shared` lo reemplaza.
