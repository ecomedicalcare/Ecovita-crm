import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { esquemasContactos } from '@/modulos/maestros/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { listarContactos } from '@/modulos/maestros/contactos';
import { estadoCuenta, estadoCuentaCsv } from '@/modulos/maestros/estadoCuenta';
import { accionContacto, guardarContacto, importarEmpresas } from '@/modulos/maestros/contactosEscribir';
import { aprobarCredito } from '@/modulos/maestros/credito';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * /api/contactos/:accion — Maestros › Contactos (fin-3). Pide sesión; el permiso se revisa en cada acción: ver con
 * «Ver facturas», «Ver existencias» o «Ver contabilidad»; editar con «Facturar», «Crear y editar artículos» o
 * «Registrar movimientos» contables. El estado de cuenta (fin-7c2) pide «Ver facturas» o «Ver contabilidad» (lo de
 * proveedores, solo «Ver contabilidad»); su CSV queda en la bitácora.
 */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  const q = { uid: ctx.usuarioId, claims: ctx.claims };
  const sp = new URL(req.url).searchParams;
  if (accion === 'estado_csv') return estadoCuentaCsv(q, sp, peticionDe(req));
  if (accion === 'estado') return json(await estadoCuenta(q, sp), SIN_CACHE);
  if (accion !== 'lista') throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await listarContactos(q, sp), SIN_CACHE);
});

export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  const i = porAccion(esquemasContactos, accion, await leerObjeto(req, 100_000)), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = { guardar: () => guardarContacto(q, i, p), accion: () => accionContacto(q, i, p), importar_empresas: () => importarEmpresas(q, p), credito: () => aprobarCredito(q, i, p) };
  return json(await w[accion]!());
});
