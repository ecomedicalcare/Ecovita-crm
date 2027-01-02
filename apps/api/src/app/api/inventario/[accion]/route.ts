import { FILTROS_INV0, ORDENES_INV, VISTAS_INV, type FiltrosInv } from '@ecovita/shared';
import { conAuth } from '@/lib/auth/guard';
import { leerObjeto } from '@/lib/cuerpo';
import { porAccion } from '@/lib/esquema';
import { HttpError, json } from '@/lib/http';
import { esquemasInventario } from '@/modulos/inventario/esquemas';
import { uno } from '@/lib/pg';
import { peticionDe } from '@/modulos/acceso/peticion';
import { articuloInv, buscarInv, conteoInv, kardexInv, listarInv, opcionesInv, resumenInv, vistasInv } from '@/modulos/inventario/leer';
import { comprobanteInv, movimientosInv } from '@/modulos/inventario/movs';
import { cargarCatalogo, codigoSugerido, eliminarArticulos, estatusArticulo, guardarArticulo } from '@/modulos/inventario/articulos';
import { aplicarConteo, registrarDocumento, revertirMovimiento } from '@/modulos/inventario/mover';
import { csvInv, excelInv, reporteInv } from '@/modulos/inventario/reportes';
import { pdfCtx } from '@/modulos/evaluaciones/pdf';
import { almacenesInv, guardarAlmacen, lotesInv } from '@/modulos/inventario/almacenes';
import { guardarProveedor, proveedoresInv } from '@/modulos/inventario/proveedores';
import { ordenInv, ordenesInv } from '@/modulos/inventario/ordenes';
import { estadoOrden, guardarOrden, recibirOrden } from '@/modulos/inventario/ordenes-escribir';
import { estudiosInsumos, guardarInsumos, insumosDe } from '@/modulos/inventario/estudios';
import { faltantesDia } from '@/modulos/inventario/consumo';

export const runtime = 'nodejs';
const SIN_CACHE = { headers: { 'Cache-Control': 'no-store, private' } };
type P = { accion: string };

/** Filtros de la URL (?vista ?q ?categoria ?area ?orden ?tipo ?desde ?hasta), validados contra las listas compartidas. */
function filtrosDe(sp: URLSearchParams): FiltrosInv {
  const g = (k: string) => (sp.get(k) ?? '').trim().slice(0, 100), v = g('vista'), o = g('orden'), t = g('tipo');
  return { ...FILTROS_INV0, almacen: Number(sp.get('almacen')) || 0, vista: VISTAS_INV.some((x) => x[0] === v) ? v as FiltrosInv['vista'] : 'todos', q: g('q'), categoria: g('categoria'), area: g('area'),
    orden: ORDENES_INV.some((x) => x[0] === o) ? o as FiltrosInv['orden'] : 'nombre', tipo: ['entrada', 'salida', 'ajuste', 'transferencia'].includes(t) ? t as FiltrosInv['tipo'] : '',
    desde: g('desde'), hasta: g('hasta') };
}
const autorDe = async (uid: number) => ({ uid, nombre: (await uno<{ n: string }>('SELECT coalesce(nullif(nombre, \'\'), usuario) AS n FROM seguridad.usuarios WHERE id = :id', { id: uid }))?.n ?? '' });

/** GET /api/inventario/:accion — lecturas; ver el inventario basta, exportar pide su permiso. */
export const GET = conAuth<P>('puede_ver_inventario', async (req, ctx, { accion }) => {
  const sp = new URL(req.url).searchParams, q = { uid: ctx.usuarioId, claims: ctx.claims }, f = filtrosDe(sp), page = Number(sp.get('page')) || 1;
  if (accion === 'csv') return csvInv(q, f, peticionDe(req));
  const r: Record<string, () => Promise<unknown>> = {
    opciones: () => opcionesInv(q), resumen: () => resumenInv(), listar: () => listarInv(f, page), vistas: () => vistasInv(f), movimientos: () => movimientosInv(f, page),
    articulo: () => articuloInv(Number(sp.get('id')) || 0), kardex: () => kardexInv(Number(sp.get('id')) || 0), buscar: () => buscarInv(sp.get('q') ?? ''),
    siguiente_codigo: async () => ({ codigo: await codigoSugerido(sp.get('categoria') ?? '') }),
    conteo: () => conteoInv({ categoria: sp.get('categoria') ?? '', area: sp.get('area') ?? '', ubicacion: sp.get('ubicacion') ?? '', almacen: f.almacen }),
    almacenes: () => almacenesInv(true), lotes: () => lotesInv(Number(sp.get('id')) || 0, f.almacen),
    excel: () => excelInv(q, f, peticionDe(req)),
    proveedores: () => proveedoresInv(sp.get('todos') === '1'),
    estudios_insumos: () => estudiosInsumos(sp.get('q') ?? ''), insumos: () => insumosDe(Number(sp.get('item')) || 0), faltantes: () => faltantesDia(sp.get('fecha') ?? ''),
    ordenes: () => ordenesInv({ estado: (sp.get('estado') ?? '').slice(0, 20), q: f.q, proveedor: Number(sp.get('proveedor')) || 0 }, page),
    orden: () => ordenInv(q, Number(sp.get('id')) || 0),
    orden_pdf: async () => ({ centro: (await pdfCtx(q, 0, 0)).centro, orden: await ordenInv(q, Number(sp.get('id')) || 0) }),
    comprobante: async () => {
      const d = await comprobanteInv((sp.get('numero') ?? '').slice(0, 30));
      if (!d) throw new HttpError(404, 'Comprobante no encontrado.', 'no_encontrado');
      return { centro: (await pdfCtx(q, 0, 0)).centro, doc: d };
    },
    reporte: () => reporteInv(q, sp.get('tipo') ?? '', { categoria: f.categoria, area: f.area, ubicacion: (sp.get('ubicacion') ?? '').slice(0, 100), q: f.q,
      desde: f.desde, hasta: f.hasta, ciego: sp.get('ciego') === '1', almacen: f.almacen }, peticionDe(req)),
  };
  if (!r[accion]) throw new HttpError(404, 'Acción no reconocida.', 'accion');
  return json(await r[accion](), SIN_CACHE);
});

/** POST /api/inventario/:accion — cada acción revisa su permiso (editar, mover, eliminar) y queda en la bitácora. */
export const POST = conAuth<P>('puede_ver_inventario', async (req, ctx, { accion }) => {
  const i = porAccion(esquemasInventario, accion, await leerObjeto(req, 2_000_000)), q = { uid: ctx.usuarioId, claims: ctx.claims }, p = peticionDe(req);
  const w: Record<string, () => Promise<unknown>> = {
    guardar_articulo: async () => guardarArticulo(q, i, p, await autorDe(q.uid)), estatus: () => estatusArticulo(q, i, p), eliminar: () => eliminarArticulos(q, i, p),
    registrar: async () => registrarDocumento(q, i, p, await autorDe(q.uid)), revertir: async () => revertirMovimiento(q, i, p, await autorDe(q.uid)),
    aplicar_conteo: async () => aplicarConteo(q, i, p, await autorDe(q.uid)), cargar_catalogo: () => cargarCatalogo(q, i, p), guardar_almacen: () => guardarAlmacen(q, i, p),
    guardar_proveedor: () => guardarProveedor(q, i, p), guardar_orden: async () => guardarOrden(q, i, p, await autorDe(q.uid)), estado_orden: () => estadoOrden(q, i, p),
    recibir_orden: async () => recibirOrden(q, i, p, await autorDe(q.uid)), guardar_insumos: () => guardarInsumos(q, i, p),
  };
  return json(await w[accion]!(), SIN_CACHE);
});
