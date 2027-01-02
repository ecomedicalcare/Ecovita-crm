import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { esquemasVademecum, TOPE_LISTA } from '@/modulos/vademecum/esquemas';
import { tienePermiso } from '@ecovita/shared';
import { peticionDe } from '@/modulos/acceso/peticion';
import { duplicado, exportar, ficha, listar, resumen } from '@/modulos/vademecum/leer';
import { estado, guardar } from '@/modulos/vademecum/escribir';
import { importar } from '@/modulos/vademecum/importar';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** GET /api/vademecum/:accion — lecturas (puede_ver_vademecum). */
export const GET = conAuth<P>('puede_ver_vademecum', async (req, ctx, { accion }) => {
  const s = new URL(req.url).searchParams;
  const f = Object.fromEntries(['q', 'vista', 'categoria', 'forma', 'orden', 'page'].map((k) => [k, s.get(k)]));
  const r: Record<string, () => Promise<unknown>> = {
    listar: () => listar(f),
    resumen: () => resumen(),
    ficha: () => ficha(Number(s.get('id')) || 0),
    duplicado: async () => ({ duplicado: await duplicado(s.get('nombre') ?? '', s.get('concentracion') ?? '', Number(s.get('excepto')) || 0) }),
    exportar: async () => ({ rows: await exportar(s.get('inactivos') === '1') }),
    permisos: async () => ({ gestionar: tienePermiso(ctx.claims.permisos, ctx.claims.rol, 'puede_gestionar_vademecum'), recetar: tienePermiso(ctx.claims.permisos, ctx.claims.rol, 'puede_crear_indicaciones') }),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/vademecum/:accion — escrituras (puede_gestionar_vademecum), cada una en la bitácora. */
export const POST = conAuth<P>('puede_gestionar_vademecum', async (req, ctx, { accion }) => {
  const i = porAccion(esquemasVademecum, accion, await leerObjeto(req, accion === 'importar' ? TOPE_LISTA : 500_000));
  const p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = {
    guardar: () => guardar(ctx.usuarioId, i, p),
    desactivar: () => estado(ctx.usuarioId, i, false, p),
    reactivar: () => estado(ctx.usuarioId, i, true, p),
    importar: () => importar(ctx.usuarioId, i, p),
  };
  return json(await w[accion]!(), SIN_CACHE);
});
