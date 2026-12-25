import { FILTROS_RS0, calcularReporte, limpiarUmbralesRs, paraEmpresa, tienePermiso, type UmbralesRs, type AccessClaims, type DatosRs, type FilaRs, type FiltrosRs } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';
import { cfg, cfgBool, cfgTexto } from '../acceso/config';
import { comoDataUri } from '../docmed/archivo';
import { evaluacionesRs } from './consulta';
import { medicosRs } from './emision';
import { conSeguimiento } from './seguimiento';
import { retenidasRs } from './cobro';

/**
 * Reporte de salud (reporte-salud-1): filtros, resumen, listado paginado y datos del PDF. Caché corta por filtros (O5,
 * 60 s) que se vacía al firmar, reabrir o borrar una evaluación. El listado se pagina en el servidor (O2) y la descarga
 * del PDF queda en la bitácora con sus filtros (P12).
 */
export interface Quien { uid: number; claims: AccessClaims }
export interface EmpresaRs { id: number; nombre: string; plantilla: number | null }
interface Calculo { t: number; datos: DatosRs; filas: FilaRs[]; empresa: EmpresaRs | null }
const CACHE = new Map<string, Calculo>();
const TTL = 60_000, POR = 25;

/** Umbrales y pesos configurables (M2), con los de fábrica si no se guardaron. */
export async function umbralesRs(): Promise<UmbralesRs> {
  // tipo «json» en sistema.configuracion: cfg() ya lo devuelve como objeto (cfgTexto lo volvía «[object Object]»)
  const v = await cfg('rs_umbrales', {});
  try { return limpiarUmbralesRs(typeof v === 'string' ? JSON.parse(v) : v); } catch { return limpiarUmbralesRs({}); }
}

/** Se llama al firmar, reabrir o borrar evaluaciones: el reporte se recalcula en la próxima consulta. */
export const invalidarReporteSalud = () => CACHE.clear();

const fecha = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : '');
const ent = (v: string | null, max: number) => { const x = Math.trunc(Number(v)); return Number.isFinite(x) && x > 0 ? Math.min(x, max) : 0; };

/** Filtros de la URL (?empresa= ?desde= ?hasta= ?sexo= ?edad_desde= ?edad_hasta= ?estado= ?todas=1), validados. */
export function filtrosDe(sp: URLSearchParams): FiltrosRs {
  const est = sp.get('estado');
  return {
    ...FILTROS_RS0, empresa: ent(sp.get('empresa'), 2 ** 31 - 1), desde: fecha(sp.get('desde')), hasta: fecha(sp.get('hasta')),
    sexo: sp.get('sexo') === 'M' || sp.get('sexo') === 'F' ? (sp.get('sexo') as 'M' | 'F') : '',
    edad_desde: ent(sp.get('edad_desde'), 120), edad_hasta: ent(sp.get('edad_hasta'), 120),
    estado: est === 'borrador' || est === 'todos' ? est : 'finalizado', todas: sp.get('todas') === '1',
    modo: sp.get('modo') === 'empresa' ? 'empresa' : 'interno',
  };
}

export async function calcular(f: FiltrosRs): Promise<Calculo> {
  const k = JSON.stringify(f), c = CACHE.get(k);
  if (c && Date.now() - c.t < TTL) return c;
  const empresa = f.empresa ? await uno<{ id: number; nombre: string; plantilla: number | null }>(`SELECT id::int, coalesce(nullif(nombre_comercial, ''), nombre) AS nombre,
      cantidad_empleados AS plantilla FROM ocupacional.empresas WHERE id = :id`, { id: f.empresa }) ?? null : null;
  const u = await umbralesRs();
  const r0 = calcularReporte(await evaluacionesRs(f), empresa?.plantilla ? Number(empresa.plantilla) : null, u);
  const r = f.modo === 'empresa' ? paraEmpresa(r0, u.minimo) : r0;
  const nuevo = { t: Date.now(), ...r, empresa: empresa ? { ...empresa, plantilla: empresa.plantilla == null ? null : Number(empresa.plantilla) } : null };
  if (CACHE.size > 60) CACHE.delete(CACHE.keys().next().value!);
  CACHE.set(k, nuevo);
  return nuevo;
}

export async function opcionesRs(q: Quien) {
  const empresas = await sel<{ id: number; nombre: string }>(`SELECT id::int, coalesce(nullif(nombre_comercial, ''), nombre) AS nombre FROM ocupacional.empresas
    WHERE deleted_at IS NULL ORDER BY 2`);
  const p = (x: Parameters<typeof tienePermiso>[2]) => tienePermiso(q.claims.permisos, q.claims.rol, x);
  return { empresas, medicos: await medicosRs(), umbrales: await umbralesRs(), perm: { pdf: p('puede_descargar_reporte_salud'), empresas: p('puede_ver_empresas'), evaluaciones: p('puede_ver_evaluaciones'),
    umbrales: p('puede_cfg_evaluaciones'), correo: p('puede_ver_empresas') && p('puede_descargar_reporte_salud'),
    tareas: p('puede_ver_tareas'), citas: p('puede_crear_citas'), atender: p('puede_ver_evaluaciones'), comparar: p('puede_ver_empresas') } };
}

export async function datosRs(f: FiltrosRs) {
  const c = await calcular(f);
  // M11: en el modo interno, cada prioritario con su seguimiento (atendido, tarea); la empresa nunca lo ve
  const datos = f.modo === 'empresa' ? c.datos : { ...c.datos, prioritarios: await conSeguimiento(c.datos.prioritarios) };
  return { datos, empresa: c.empresa };
}

/** Listado paginado con búsqueda (paciente, empresa o diagnóstico) y filtro por clasificación o «pendientes». */
export async function listaRs(f: FiltrosRs, sp: URLSearchParams) {
  const c = await calcular(f);
  const q = (sp.get('q') ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const clas = sp.get('clas') ?? '';
  const sin = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const items = c.filas.filter((x) => (!clas || (clas === 'pendientes' ? x.pendientes.length > 0 : x.clasificacion === clas))
    && (!q || sin(`${x.nombre} ${x.apellido} ${x.empresa ?? ''} ${x.diagnostico} ${x.codigo}`).includes(q)));
  const total = items.length, pages = Math.max(1, Math.ceil(total / POR)), page = Math.min(Math.max(1, ent(sp.get('page'), 10_000) || 1), pages);
  return { items: items.slice((page - 1) * POR, page * POR), total, page, pages, desde_n: total ? (page - 1) * POR + 1 : 0, hasta_n: Math.min(total, page * POR) };
}

/** Datos completos para el PDF (con el listado entero); solo quien puede descargarlo. Queda en la bitácora con los filtros. */
/** `em`: un reporte emitido (código, QR, médico y recomendaciones guardadas); sin él, el PDF de trabajo. */
export async function pdfRs(q: Quien, f: FiltrosRs, p: Peticion, em?: { recomendaciones: string[]; emision: unknown }) {
  if (!tienePermiso(q.claims.permisos, q.claims.rol, 'puede_descargar_reporte_salud')) throw new HttpError(403, 'No tienes permiso para descargar el reporte de salud.', 'sin_permiso');
  const c = await calcular(f);
  const filtro = [c.empresa?.nombre ?? 'Todas las empresas', f.desde || f.hasta ? `${f.desde || '…'} – ${f.hasta || 'hoy'}` : 'todo el período',
    f.sexo && `sexo ${f.sexo}`, (f.edad_desde || f.edad_hasta) && `edad ${f.edad_desde || '…'}–${f.edad_hasta || '…'}`, `estado ${f.estado}`, f.todas && 'todas las evaluaciones', f.modo === 'empresa' && 'para la empresa'].filter(Boolean).join(' · ');
  await registrarLog(q.uid, 'descargar_pdf', 'reporte_salud', `PDF del Reporte de salud${em ? ` emitido` : ''} (${c.datos.total} evaluado(s)) · ${filtro}`, p, { referencia: f.empresa || undefined, estricto: true });
  const logoP = await cfgTexto('clinic_logo_path', '');
  const centro = {
    nombre: await cfgTexto('clinic_name', 'Ecognia'), rnc: await cfgTexto('clinic_rnc', ''), telefono: await cfgTexto('clinic_phone', ''),
    direccion: await cfgTexto('clinic_address', ''), email: await cfgTexto('clinic_email', ''),
    logo: (await cfgBool('clinic_logo_mostrar', true)) ? await comoDataUri(logoP || 'images/logoadmin.png').catch(() => null) : null,
  };
  const u = await umbralesRs();
  // fin-13d: el emitido «Para la empresa» con evaluaciones retenidas por el cobro sale como vista previa (sin firma, sello ni QR)
  const ret = em && f.modo === 'empresa' ? (await retenidasRs(f)).length : 0;
  const emision = ret ? sinFirma(em!.emision) : em?.emision ?? null;
  return { datos: c.datos, filas: c.filas, empresa: c.empresa, centro, filtro, pesos: u.pesos, recomendaciones: em?.recomendaciones ?? null, emision,
    retenido: ret ? `Vista previa: ${ret} evaluación(es) del reporte tienen la entrega retenida hasta que se pague la factura.` : null };
}

function sinFirma(e: unknown) {
  const x = (e ?? {}) as { token?: string; medico?: Record<string, unknown> | null };
  return { ...x, token: '', medico: x.medico ? { ...x.medico, firma: null, sello: null } : null };
}

/** Excel del listado (M9): las filas del filtro (en modo empresa, anonimizadas); la exportación queda en la bitácora. */
export async function excelRs(q: Quien, f: FiltrosRs, p: Peticion) {
  if (!tienePermiso(q.claims.permisos, q.claims.rol, 'puede_descargar_reporte_salud')) throw new HttpError(403, 'No tienes permiso para exportar el reporte de salud.', 'sin_permiso');
  const c = await calcular(f);
  await registrarLog(q.uid, 'exportar_excel', 'reporte_salud', `Excel del Reporte de salud: ${c.filas.length} fila(s) · ${f.modo} · empresa ${c.empresa?.nombre ?? 'todas'}`, p, { referencia: f.empresa || undefined, estricto: true });
  const filtro = [c.empresa?.nombre ?? 'Todas las empresas', f.desde || f.hasta ? `${f.desde || '…'} – ${f.hasta || 'hoy'}` : 'todo el período', f.modo === 'empresa' ? 'para la empresa' : 'interno'].join(' · ');
  return { filas: c.filas, empresa: c.empresa, centro: await cfgTexto('clinic_name', 'Ecognia'), filtro };
}
