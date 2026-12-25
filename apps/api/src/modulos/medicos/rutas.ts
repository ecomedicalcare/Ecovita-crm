import { z } from 'zod';
import type { Contexto } from '@/lib/auth/guard';
import { HttpError } from '@/lib/http';
import { exigir, permisos, type Quien } from './acceso';

/** Piezas comunes de las rutas /api/medicos/*. */
export const quien = (ctx: Contexto): Quien => ({ uid: ctx.usuarioId, claims: ctx.claims });
export const idDe = (v: string | undefined) => {
  const id = Number(v);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, 'ID inválido.', 'id_invalido');
  return id;
};
export const params = (req: Request) => new URL(req.url).searchParams;
export const NO_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
export const pagina = (v: string | null) => z.coerce.number().int().min(1).max(10_000).catch(1).parse(v ?? 1);
export const fechaQ = (v: string | null, def: Date) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : def.toISOString().slice(0, 10));
export const listaVer = (q: Quien) => exigir(permisos(q).todos, 'No tienes permiso para ver el directorio de médicos.');

