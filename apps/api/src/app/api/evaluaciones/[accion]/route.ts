import { conAuth } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import type { Quien } from '@/modulos/evaluaciones/comun';
import { eliminar, eliminarMasivo, eliminarTodo } from '@/modulos/evaluaciones/escribir';
import { lista, opciones, pacientes, pulso } from '@/modulos/evaluaciones/leer';
import { lineaTiempo } from '@/modulos/evaluaciones/linea';
import { firmaMedico, leerForm } from '@/modulos/evaluaciones/form';
import { guardar } from '@/modulos/evaluaciones/guardar';
import type { GuardarEval } from '@ecovita/shared';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };
const FILTROS = ['q', 'tab', 'estado', 'vigencia', 'desde', 'hasta', 'medico', 'empresa', 'paciente', 'evolucion', 'consentimiento', 'page'];

/** GET /api/evaluaciones/:accion — lista, pulso y panel lateral (evaluacion_medica_actions.php · puede_ver_evaluaciones). */
export const GET = conAuth<P>('puede_ver_evaluaciones', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams, q: Quien = { uid: ctx.usuarioId, claims: ctx.claims };
  const f = Object.fromEntries(FILTROS.map((k) => [k, s.get(k)]));
  const r: Record<string, () => Promise<unknown>> = {
    opciones: () => opciones(q),
    lista: () => lista(f),
    pulso: () => pulso(f),
    pacientes: () => pacientes(s.get('q') ?? ''),
    form: () => leerForm(q, Number(s.get('id')) || 0, Number(s.get('paciente_id')) || 0, s.get('modo') === 'editar'),
    firma_medico: () => firmaMedico(Number(s.get('id')) || 0),
    linea_tiempo: () => lineaTiempo(Number(s.get('paciente_id')) || 0, Number(s.get('eval_id')) || 0),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/evaluaciones/:accion — envíos a la papelera (cada uno revisa puede_eliminar_evaluaciones y queda en la bitácora). */
export const POST = conAuth<P>('puede_ver_evaluaciones', async (req, ctx, { accion }) => {
  const i = ((await req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
  const p = peticionDe(req), q: Quien = { uid: ctx.usuarioId, claims: ctx.claims };
  const w: Record<string, () => Promise<unknown>> = {
    guardar: () => guardar(q, i as unknown as GuardarEval, p),
    eliminar: () => eliminar(q, i, p),
    eliminar_masivo: () => eliminarMasivo(q, i, p),
    eliminar_todo: () => eliminarTodo(q, i, p),
  };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion](), SIN_CACHE);
});
