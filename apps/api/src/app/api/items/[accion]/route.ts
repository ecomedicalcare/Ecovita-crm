import { FILTROS_ITEM0, ORDENES_ITEM, VISTAS_ITEM, type FiltrosItem } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { esquemasItems, TOPE_ITEM } from '@/modulos/items/esquemas';
import { peticionDe } from '@/modulos/acceso/peticion';
import { itemDet, listarItems, opcionesItems, pulsoItems } from '@/modulos/items/leer';
import { estatusItems, guardarItem } from '@/modulos/items/guardar';
import { eliminarItems, restaurarItems } from '@/modulos/items/papelera';
import { exportarItems, fichasItems, guardarMasivo, importarItems } from '@/modulos/items/masivos';
import { clasificarItems, renumerarItems, reordenarCodigo, saludCatalogo } from '@/modulos/items/orden';
import { alternarClasif, eliminarCategoria, eliminarSubcategoria, eliminarUnidad, guardarCategoria, guardarPrefs, guardarSubcategoria, guardarUnidad,
  moverSubcategoria, reordenarCategorias } from '@/modulos/items/clasificacion';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** Filtros de la URL (?vista ?q ?categoria ?subcategoria ?unidad ?estado ?orden ?per), validados contra las listas compartidas. */
function filtrosDe(sp: URLSearchParams): FiltrosItem {
  const g = (k: string) => (sp.get(k) ?? '').trim().slice(0, 100), v = g('vista'), o = g('orden'), e = g('estado');
  return { ...FILTROS_ITEM0, vista: VISTAS_ITEM.some((x) => x[0] === v) ? (v as FiltrosItem['vista']) : 'todos', q: g('q'),
    categoria: Number(sp.get('categoria')) || 0, subcategoria: Number(sp.get('subcategoria')) || 0, unidad: Number(sp.get('unidad')) || 0,
    estado: e === 'activo' || e === 'inactivo' ? e : '', orden: ORDENES_ITEM.some((x) => x[0] === o) ? (o as FiltrosItem['orden']) : 'codigo', per: Number(sp.get('per')) || 24 };
}

/** GET /api/items/:accion — lecturas de item-actions.php (ver el catálogo basta). */
export const GET = conAuth<P>('puede_ver_items', async (req, ctx, { accion }) => {
  const sp = new URL(req.url).searchParams, q = { uid: ctx.usuarioId, claims: ctx.claims }, f = filtrosDe(sp), page = Number(sp.get('page')) || 1;
  const r: Record<string, () => Promise<unknown>> = {
    opciones: () => opcionesItems(q), pulso: () => pulsoItems(), listar: () => listarItems(f, page), papelera: () => listarItems({ ...f, per: 48 }, page, true),
    item: () => itemDet(Number(sp.get('id')) || 0), salud: () => saludCatalogo(),
    exportar: () => exportarItems(q, f, peticionDe(req)),
    fichas: () => fichasItems(q, sp.get('ids') ?? '', sp.get('filtro') === '1' ? f : null, peticionDe(req)),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/items/:accion — crear pide «crear ítems»; lo demás, «editar ítems». Todo queda en la bitácora. */
export const POST = conAuth<P>('puede_ver_items', async (req, ctx, { accion }) => {
  const i = porAccion(esquemasItems, accion, await leerObjeto(req, accion === 'guardar' ? TOPE_ITEM : 5_000_000)), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = {
    guardar: () => guardarItem(q, i, p), estatus: () => estatusItems(q, i, p), eliminar: () => eliminarItems(q, i, p), restaurar: () => restaurarItems(q, i, p),
    reordenar_codigo: () => reordenarCodigo(q, i, p), clasificar: () => clasificarItems(q, i, p), renumerar: () => renumerarItems(q, p),
    guardar_categoria: () => guardarCategoria(q, i, p), eliminar_categoria: () => eliminarCategoria(q, i, p), reordenar_categorias: () => reordenarCategorias(q, i, p),
    guardar_subcategoria: () => guardarSubcategoria(q, i, p), mover_subcategoria: () => moverSubcategoria(q, i, p), eliminar_subcategoria: () => eliminarSubcategoria(q, i, p),
    guardar_unidad: () => guardarUnidad(q, i, p), eliminar_unidad: () => eliminarUnidad(q, i, p), alternar: () => alternarClasif(q, i, p), guardar_prefs: () => guardarPrefs(q, i, p),
    guardar_masivo: () => guardarMasivo(q, i, p), importar: () => importarItems(q, i, p),
  };
  return json(await w[accion]!(), SIN_CACHE);
});
