import { z } from 'zod';
import type { Contexto } from '@/lib/auth/guard';
import { HttpError } from '@/lib/http';
import { uno } from '../pacientes/filtros';
import { esMio, exigir, exigirVer, permisos, type Quien } from './acceso';
import { sqlPacientes } from './comun';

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

/** Evolución de un paciente: con Historia clínica, cualquiera que vea al médico; sin ella, solo el propio médico y de SUS pacientes. */
export async function exigirEvolucion(q: Quien, id: number, pid: number) {
  await exigirVer(q, id);
  if (permisos(q).hc) return;
  exigir(await esMio(q, id), 'Necesitas permiso de Historia clínica para ver la evolución.');
  const suyo = await uno(`SELECT 1 AS x FROM (${await sqlPacientes()}) x WHERE x.mid = :id AND x.pid = :pid LIMIT 1`, { id, pid });
  exigir(!!suyo, 'Ese paciente no está entre los tuyos.');
}
