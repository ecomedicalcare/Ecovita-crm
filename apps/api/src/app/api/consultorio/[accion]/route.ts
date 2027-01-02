import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { esquemasConsultorio } from '@/modulos/consultorio/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { abrir, atender, descartar, finalizar, guardar } from '@/modulos/consultorio/atender';
import { bandeja } from '@/modulos/consultorio/bandeja';
import { documentosConsulta } from '@/modulos/consultorio/documentos';
import { evaluacionConsulta } from '@/modulos/consultorio/evaluacion';
import { quien } from '@/modulos/historia/comun';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/consultorio/:accion — la bandeja del médico conectado y una consulta suya. */
export const GET = conAuth<P>('puede_ver_consultorio', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams;
  const q = await quien(ctx);
  const r: Record<string, () => Promise<unknown>> = {
    bandeja: () => bandeja(q, s),
    documentos: () => documentosConsulta(q, Number(s.get('consulta')) || 0),
    consulta: () => abrir(q, Number(s.get('id')) || 0, peticionDe(req)),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/consultorio/:accion — cada una exige puede_atender_consultorio y que la cita o la consulta sea suya. */
export const POST = conAuth<P>('puede_ver_consultorio', async (req, ctx, { accion }) => {
  const i = porAccion(esquemasConsultorio, accion, await leerObjeto(req, 2_000_000));
  const q = await quien(ctx);
  const p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = {
    atender: () => atender(q, i, p),
    guardar: () => guardar(q, i, p),
    finalizar: () => finalizar(q, i, p),
    descartar: () => descartar(q, i, p),
    evaluacion: () => evaluacionConsulta(q, i, p),
  };
  return json(await w[accion]!(), SIN_CACHE);
});
