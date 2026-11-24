import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { listarContactos } from '@/modulos/maestros/contactos';
import { accionContacto, guardarContacto, importarEmpresas } from '@/modulos/maestros/contactosEscribir';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/contactos/:accion — Maestros › Contactos (fin-3). Pide sesión; el permiso se revisa en cada acción: ver con
 * «Ver facturas», «Ver existencias» o «Ver contabilidad»; editar con «Facturar», «Crear y editar artículos» o
 * «Registrar movimientos» contables.
 */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  if (accion !== 'lista') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await listarContactos(q, new URL(req.url).searchParams), SIN_CACHE);
});

export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>, q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { guardar: () => guardarContacto(q, i, p), accion: () => accionContacto(q, i, p), importar_empresas: () => importarEmpresas(q, p) };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion]());
});
