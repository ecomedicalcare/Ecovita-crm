# Plantilla de un módulo nuevo (`<modulo>`, permiso `puede_ver_<modulo>`)

Copia, cambia los nombres y borra lo que no uses. Cada archivo ≤ 300 líneas. El ejemplo real es `tareas`.

Antes de empezar, responde las cinco preguntas de seguridad de `docs/seguridad.md` y deja las respuestas en la ficha.

## 1. Tipos compartidos — `packages/shared/src/<modulo>.ts`

```ts
import { z } from 'zod';

/** Lo que el formulario envía: la misma regla en la pantalla y en la API. */
export const EsquemaCosa = z.object({
  id: z.number().int().positive().optional(),
  nombre: z.string().trim().min(2, 'Escribe al menos 2 letras.').max(120),
});
export type DatosCosa = z.infer<typeof EsquemaCosa>;
export interface Cosa { id: number; nombre: string; creada: string }
export interface ListaCosas { cosas: Cosa[]; total: number; pagina: number }
```

Y en `packages/shared/src/index.ts`: `export * from './<modulo>.js';`

## 2. Migración — `sql/pg/NNN-<modulo>.sql` (número siguiente)

```sql
-- <Modulo>: tabla de cosas (por qué existe y qué la usa).
CREATE TABLE IF NOT EXISTS <esquema>.cosas (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  nombre      text NOT NULL,
  creado_por  bigint REFERENCES seguridad.usuarios(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  deleted_at  timestamptz
);
CREATE INDEX IF NOT EXISTS cosas_vivas ON <esquema>.cosas (nombre) WHERE deleted_at IS NULL;
```

Permiso nuevo: agrégalo a `packages/shared/src/permisos.ts` y a la migración de permisos.

## 3. Servicio — `apps/api/src/modulos/<modulo>/leer.ts` y `escribir.ts`

```ts
// leer.ts
import type { ListaCosas } from '@ecovita/shared';
import { sel, uno } from '@/lib/pg';

const POR_PAGINA = 25;
export async function listar(g: URLSearchParams): Promise<ListaCosas> {
  const pagina = Math.max(1, Number(g.get('pagina')) || 1);
  const b = `%${(g.get('q') ?? '').trim()}%`;
  const cosas = await sel<{ id: number; nombre: string; creada: string }>(
    `SELECT id, nombre, to_char(created_at, 'YYYY-MM-DD') AS creada FROM <esquema>.cosas
      WHERE deleted_at IS NULL AND nombre ILIKE :b ORDER BY nombre LIMIT :n OFFSET :o`,
    { b, n: POR_PAGINA, o: (pagina - 1) * POR_PAGINA });
  const t = await uno<{ n: number }>(`SELECT count(*)::int AS n FROM <esquema>.cosas WHERE deleted_at IS NULL AND nombre ILIKE :b`, { b });
  return { cosas, total: t?.n ?? 0, pagina };
}
```

```ts
// escribir.ts — valida con el mismo esquema de shared, escribe y deja rastro en la bitácora
import { EsquemaCosa } from '@ecovita/shared';
import { ej } from '@/lib/pg';
import { HttpError } from '@/lib/http';
import type { Peticion } from '@/modulos/acceso/registro';

export async function guardar(q: { uid: number }, i: unknown, p: Peticion) {
  const r = EsquemaCosa.safeParse(i);
  if (!r.success) throw new HttpError(400, r.error.issues[0].message, String(r.error.issues[0].path[0] ?? ''));
  // INSERT / UPDATE con :parámetros; luego la bitácora con p (quién, IP, qué).
  return { ok: true as const, msg: 'Cosa guardada.' };
}
```

## 4. Ruta — `apps/api/src/app/api/<modulo>/[accion]/route.ts`

Igual a la de `tareas`: `conAuth('puede_ver_<modulo>', …)`, mapa de acciones, `HttpError(404)` si no existe,
`json(…, SIN_CACHE)`. Una exportación también se registra en la bitácora. Corre `npm run revisar-rutas`.

## 5. Web — `apps/web/src/modulos/<modulo>/api.ts`

```ts
import type { ListaCosas } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

const B = '/api/<modulo>/';
export const claveLista = (o: { q: string; pagina: number }) => `${B}listar?q=${encodeURIComponent(o.q)}&pagina=${o.pagina}`;
export const listar = (clave: string) => api<ListaCosas>(clave);
export async function enviar(accion: string, datos: Record<string, unknown>) {
  const r = await api<{ ok: true; msg: string }>(`${B}${accion}`, { method: 'POST', body: JSON.stringify(datos) });
  invalidar(B);
  return r;
}
```

## 6. Pantalla — `apps/web/src/modulos/<modulo>/Pagina<Modulo>.tsx`

```tsx
import { useConsulta, useVista } from '@/lib/consulta';
import { claveLista, listar } from './api';

/** <Modulo>: qué hace y para quién (una línea). */
export function PaginaModulo() {
  const [vista, setVista] = useVista('<modulo>', { q: '', pagina: 1 });
  const clave = claveLista(vista);
  const { datos } = useConsulta(clave, () => listar(clave));
  // Encabezado → PestanasGoo (si hay 3+ secciones) → filtros → .ck-lista con «Acciones» y Paginacion dentro.
  // Piezas del kit / components/ecognia / components/ui; sin clases arbitrarias ni CSS en esta carpeta.
  return null;
}
```

## 7. Registro — `apps/web/src/modulos/registro.ts`

```ts
{
  // <Modulo>: una línea de qué es.
  clave: '<modulo>',
  ruta: '/<modulo>',
  permiso: 'puede_ver_<modulo>',
  Pagina: cargar(() => import('./<modulo>/PaginaModulo'), 'PaginaModulo'),
  datos: () => precargar(claveLista({ q: '', pagina: 1 }), () => listar(claveLista({ q: '', pagina: 1 }))),
},
```

## 8. Ficha y prueba

- `docs/modulos/<modulo>.md` con lo que Carlos aprobó (estilo, botones, lógica, impresos, exportaciones, correos).
- `e2e/flujos/N-<modulo>.spec.ts`: abre la ruta como el usuario ficticio, crea, edita, busca y borra; axe sin hallazgos.
- Fila en `docs/modulos/README.md`.
