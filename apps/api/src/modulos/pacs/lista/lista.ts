import type { FilaPacs, PaginaPacs } from '@ecovita/shared';
import { tituloEstudioPacs } from '@ecovita/shared';
import { num, sel } from '@/lib/pg';
import { nombreMed, s, vigenciaMeses } from '../comun';
import { DESDE, URGENTE_ACTIVO, filtros, type FiltrosCrudos } from './filtros';
import { filas } from './filas';
import { ponerCobro } from '../../clinico/cobroListas';

/**
 * get_lista del CRM: «Por estudio» (una fila por estudio, urgentes activos primero) y «Por paciente» (una fila por
 * paciente con su estudio principal = el más reciente que cumple los filtros, la cinta de su historial y el anterior de
 * la misma modalidad). 10 por página, como el CRM.
 */
const POR = 10;
type R = Record<string, unknown>;

const pagina = (total: number, pedida: unknown) => {
  const pages = Math.max(1, Math.ceil(total / POR)), page = Math.min(pages, Math.max(1, Number(pedida) || 1));
  return { pages, page, off: (page - 1) * POR };
};

export async function lista(f: FiltrosCrudos): Promise<PaginaPacs> {
  const meses = await vigenciaMeses();
  const { where, p } = filtros(f, meses);
  if (s(f.vista) === 'estudio') {
    const total = await num(`SELECT count(*) ${DESDE} WHERE ${where}`, p);
    const { pages, page, off } = pagina(total, f.page);
    const items = await ponerCobro(await filas(meses, where, p, `${URGENTE_ACTIVO} DESC, pe.fecha_solicitud DESC, pe.id DESC`, `LIMIT ${POR} OFFSET ${off}`), 'pacs'); // fin-13g
    return { vista: 'estudio', items, total, total_estudios: total, page, pages, per: POR, desde_n: total ? off + 1 : 0, hasta_n: Math.min(total, off + POR) };
  }
  return porPaciente(f, meses, where, p);
}

async function porPaciente(f: FiltrosCrudos, meses: number, where: string, p: Record<string, unknown>): Promise<PaginaPacs> {
  const t = (await sel<{ pac: number; est: number }>(`SELECT count(DISTINCT pe.paciente_id)::int AS pac, count(*)::int AS est ${DESDE} WHERE ${where}`, p))[0];
  const total = t?.pac ?? 0, totalEst = t?.est ?? 0;
  const { pages, page, off } = pagina(total, f.page);
  // Página de pacientes (urgentes activos primero, luego el estudio más reciente) y su estudio principal
  const pacs = await sel<{ pid: number; n: number; principal: number }>(`SELECT pe.paciente_id::int AS pid, count(*)::int AS n,
      (array_agg(pe.id ORDER BY ${URGENTE_ACTIVO} DESC, pe.fecha_solicitud DESC, pe.id DESC))[1]::int AS principal
    ${DESDE} WHERE ${where} GROUP BY pe.paciente_id
    ORDER BY bool_or(${URGENTE_ACTIVO}) DESC, max(pe.fecha_solicitud) DESC, pe.paciente_id DESC LIMIT ${POR} OFFSET ${off}`, p);
  if (!pacs.length) return { vista: 'paciente', items: [], total, total_estudios: totalEst, page, pages, per: POR, desde_n: 0, hasta_n: 0 };
  const principales = await ponerCobro(await filas(meses, 'pe.id = ANY(:ids)', { ids: pacs.map((x) => x.principal) }, 'pe.id'), 'pacs'); // fin-13g
  const porId = new Map(principales.map((r) => [r.id, r]));
  // Cinta del historial: todos los estudios activos de estos pacientes (sin filtros)
  const hist = await sel<R>(`SELECT pe.id::int, pe.paciente_id::int AS pid, pe.modalidad, pe.tipo_estudio, pe.estado, to_char(pe.fecha_solicitud, 'YYYY-MM-DD') AS f,
      ${nombreMed('mi')} AS med, mi.sexo AS msx
    FROM pacs.estudios pe LEFT JOIN clinico.medicos mi ON mi.id = pe.medico_interpreta_id
    WHERE pe.deleted_at IS NULL AND pe.paciente_id = ANY(:pids) ORDER BY pe.paciente_id, pe.fecha_solicitud DESC, pe.id DESC`, { pids: pacs.map((x) => x.pid) });
  const items: FilaPacs[] = [];
  for (const x of pacs) {
    const r = porId.get(x.principal);
    if (!r) continue;
    const h = hist.filter((e) => Number(e.pid) === x.pid);
    const i = h.findIndex((e) => Number(e.id) === r.id);
    const ant = h.slice(i + 1).find((e) => s(e.modalidad) === r.modalidad);
    items.push({
      ...r,
      hist: { total: h.length, desde: h.length ? s(h[h.length - 1]!.f) : null, coinciden: x.n,
        puntos: h.slice(0, 6).reverse().map((e) => ({ id: Number(e.id), m: s(e.modalidad) as FilaPacs['modalidad'], e: s(e.estado) as FilaPacs['estado'], f: s(e.f) })) },
      anterior: ant ? { id: Number(ant.id), tipo: tituloEstudioPacs(s(ant.tipo_estudio)), fecha: s(ant.f), medico: (ant.med as string) ?? null, medico_sexo: (ant.msx as string) ?? null } : null,
    });
  }
  return { vista: 'paciente', items, total, total_estudios: totalEst, page, pages, per: POR, desde_n: off + 1, hasta_n: Math.min(total, off + POR) };
}
