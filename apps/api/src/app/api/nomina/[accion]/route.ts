import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { parametros } from '@/modulos/nomina/leer';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/nomina/:accion — lecturas de Nómina (nom-0: parámetros legales). Las escrituras llegan en nom-1. */
export const GET = conAuth<P>('puede_ver_nomina', async (_req, _ctx, { accion }) => {
  const r: Record<string, () => Promise<unknown>> = { parametros: () => parametros() };
  const hacer = Object.hasOwn(r, accion) ? r[accion] : undefined;
  if (!hacer) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await hacer(), SIN_CACHE);
});
