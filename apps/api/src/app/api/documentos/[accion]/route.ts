import { tienePermiso } from '@ecovita/shared';
import { conAuth, type Contexto } from '@/lib/auth/guard';
import { HttpError, json } from '@/lib/http';
import { peticionDe } from '@/modulos/acceso/peticion';
import { eliminar, guardar, listar, obtener, publicar } from '@/modulos/documentos-motor/servicio';
import { borrarPaleta, guardarPaleta, listarPaletas } from '@/modulos/documentos-motor/paletas';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/**
 * Cada tipo con el permiso de su módulo: certificados con «Editar certificados» (doc-2, F4) y el diseño común de recetas,
 * órdenes, referimientos e indicaciones (tipo 'receta', doc-3) con el de Plantillas › Indicación médica; el informe de PACS
 * y la evaluación (doc-4a) con el de configurar su módulo. Los demás tipos
 * siguen solo para el superadministrador hasta su ronda.
 */
const tiene = (ctx: Contexto, k: Parameters<typeof tienePermiso>[2]) => tienePermiso(ctx.claims.permisos, ctx.claims.rol, k);
const soloCert = (ctx: Contexto, tipo: unknown) => {
  const ok = ctx.claims.rol === 'superadmin'
    || (tipo === 'certificado' && tiene(ctx, 'puede_editar_certificados'))
    || (tipo === 'receta' && tiene(ctx, 'puede_configurar_sistema') && tiene(ctx, 'puede_cfg_indicaciones'))
    || ((tipo === 'informe_pacs' || tipo === 'imagenes_pacs') && tiene(ctx, 'puede_cfg_pacs')) || (tipo === 'evaluacion' && tiene(ctx, 'puede_cfg_evaluaciones'))
    || (tipo === 'medicolegal' && tiene(ctx, 'puede_gestionar_plantillas_doc'));
  if (!ok) throw new HttpError(403, 'No tienes permiso para editar las plantillas de este documento.', 'sin_permiso');
};

/** N2-11: una plantilla que no se puede editar responde igual que una que no existe. */
const suya = async (ctx: Contexto, id: number) => {
  const f = await obtener(id);
  try { soloCert(ctx, f.tipo); } catch { throw new HttpError(404, 'Plantilla no encontrada.', 'no_encontrado'); }
  return f;
};

/** pl-pacs3: las paletas son de todo el centro; las usa quien pueda editar el diseño de alguna hoja. */
const algunDiseno = (ctx: Contexto) => {
  const ok = ['receta', 'informe_pacs', 'imagenes_pacs', 'evaluacion', 'medicolegal'] /* las hojas con panel de estilo */.some((t) => { try { soloCert(ctx, t); return true; } catch { return false; } });
  if (!ok) throw new HttpError(403, 'No tienes permiso para editar el diseño de ninguna hoja.', 'sin_permiso');
};

/** GET /api/documentos/:accion — plantillas del motor de documentos (listar, obtener). */
export const GET = conAuth<P>(null, async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams;
  if (accion === 'listar') soloCert(ctx, s.get('tipo')); // obtener lo revisa con el tipo guardado
  if (accion === 'paletas') algunDiseno(ctx);
  const r: Record<string, () => Promise<unknown>> = { listar: () => listar(s), paletas: () => listarPaletas(), obtener: () => suya(ctx, Number(s.get('id')) || 0) };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/documentos/:accion — guardar, publicar y eliminar, y las paletas; cada una queda en la bitácora. */
export const POST = conAuth<P>(null, async (req, ctx, { accion }) => {
  const i = (await req.json().catch(() => ({}))) as unknown;
  const id = Number((i as { id?: unknown })?.id) || 0;
  const q = { uid: ctx.usuarioId }, p = peticionDe(req);
  if (accion === 'paleta_guardar' || accion === 'paleta_borrar') {
    algunDiseno(ctx);
    return json(await (accion === 'paleta_guardar' ? guardarPaleta(q, i, p) : borrarPaleta(q, i, p)), SIN_CACHE);
  }
  if (accion === 'guardar') soloCert(ctx, (i as { tipo?: unknown })?.tipo);
  if (id) await suya(ctx, id);
  const w: Record<string, () => Promise<unknown>> = { guardar: () => guardar(q, i, p), publicar: () => publicar(q, i, p), eliminar: () => eliminar(q, i, p) };
  if (!w[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await w[accion](), SIN_CACHE);
});
