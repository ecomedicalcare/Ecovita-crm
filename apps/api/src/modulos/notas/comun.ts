import { DIAS_BORRADOR_VIEJO, tienePermiso, type AccessClaims, type EstadoNota, type EvolNota, type FiltrosNotas, type NotaFila, type OrigenNota, type PermisoPedido } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import type { Peticion } from '../acceso/registro';
import { registrarLog } from '../perfil/registro';

/**
 * Piezas comunes de Notas de evolución. Las notas son un sub-recurso de Evaluación médica:
 * mismos permisos (puede_ver/crear/eliminar_evaluaciones). Desde notas-1 una nota puede nacer también de una Consulta de
 * Historia clínica (docs/plan-flujo-clinico.md, F1). Todo con parámetros (el CRM armaba el SQL con texto escapado).
 */
export interface Quien { uid: number; claims: AccessClaims }
export const puede = (q: Quien, p: PermisoPedido) => tienePermiso(q.claims.permisos, q.claims.rol, p);
export const exigir = (ok: boolean, msg = 'No tienes permiso para esta acción.') => { if (!ok) throw new HttpError(403, msg, 'sin_permiso'); };
/** «Hoy» en Santo Domingo, no el del servidor (después de las 8 p. m. ya era mañana). */
export const HOY = `(now() AT TIME ZONE 'America/Santo_Domingo')::date`;
/** Marca del último guardado (la misma idea que en Evaluación médica). */
export const VERSION = `coalesce(to_char(n.actualizado_en AT TIME ZONE 'UTC', 'YYYYMMDDHH24MISSUS'), '')`;
/** fcu-4: la nota de un control es la consulta misma; se corrige o se descarta desde ella. */
export const CONTROL = 'Esta nota es un control del Consultorio: se corrige desde su consulta.';
export const err = (msg: string, st = 400, codigo = 'validacion') => new HttpError(st, msg, codigo);
export const log = (q: Quien, accion: string, desc: string, p: Peticion, ref?: number) => registrarLog(q.uid, accion, 'notas_evolucion', desc, p, { referencia: ref });
export const s = (v: unknown) => (v == null ? '' : String(v));
export const nn = (v: unknown) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const sinTildes = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const fecha = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(s(v)) && !Number.isNaN(Date.parse(s(v))) ? s(v) : '');

/** Filtros de la URL, validados. */
export function filtrosDe(sp: URLSearchParams | Record<string, unknown>): FiltrosNotas {
  const g = (k: string) => (sp instanceof URLSearchParams ? sp.get(k) : (sp[k] as string | null | undefined)) ?? '';
  const est = s(g('estado')), ev = s(g('evol')), or = s(g('orden')), og = s(g('origen'));
  return {
    q: s(g('q')).trim().slice(0, 120), estado: ['borrador', 'finalizado', 'anulado'].includes(est) ? (est as EstadoNota) : '',
    evol: ['mejora', 'estable', 'empeora'].includes(ev) ? (ev as EvolNota) : '', medico: Math.max(0, Math.trunc(Number(g('medico'))) || 0),
    desde: fecha(g('desde')), hasta: fecha(g('hasta')), adj: ['1', 'true'].includes(s(g('adj'))),
    orden: (['fecha_asc', 'paciente_asc', 'codigo_asc'].includes(or) ? or : 'fecha_desc') as FiltrosNotas['orden'],
    origen: og === 'evaluacion' || og === 'consulta' ? (og as OrigenNota) : '',
  };
}

export const DESDE = `FROM clinico.notas_evolucion n JOIN clinico.pacientes p ON p.id = n.paciente_id
  LEFT JOIN clinico.evaluaciones e ON e.id = n.evaluacion_id LEFT JOIN clinico.medicos mf ON mf.id = n.medico_firma_id
  LEFT JOIN clinico.especialidades esp ON esp.id = mf.especialidad_id`;
/** Estudios de la nota: adjuntos viejos del CRM + los de su evaluación (R43). */
export const ESTUDIOS = `((SELECT count(*) FROM clinico.notas_evolucion_adjuntos a WHERE a.nota_id = n.id AND a.deleted_at IS NULL)
  + (SELECT count(*) FROM clinico.evaluacion_archivos ea WHERE ea.evaluacion_id = n.evaluacion_id AND ea.deleted_at IS NULL))`;

/** WHERE del listado (neFiltrosWhere). `sinEstado`/`sinEvol` para los contadores de las fichas. */
export function where(f: FiltrosNotas, o: { sinEstado?: boolean; sinEvol?: boolean } = {}) {
  const w = ['n.deleted_at IS NULL'], p: Record<string, unknown> = {};
  if (f.q) {
    w.push(`(sistema.sin_tildes(p.nombre || ' ' || coalesce(p.apellido, '')) LIKE :q OR sistema.sin_tildes(coalesce(p.apellido, '') || ' ' || p.nombre) LIKE :q
      OR p.cedula ILIKE :qd OR p.pasaporte ILIKE :qd OR n.codigo ILIKE :qd OR e.codigo ILIKE :qd
      OR sistema.sin_tildes(coalesce(mf.nombre, '') || ' ' || coalesce(mf.apellido, '')) LIKE :q)`);
    p.q = `%${sinTildes(f.q)}%`; p.qd = `%${f.q}%`;
  }
  if (f.estado && !o.sinEstado) { w.push('n.estado = :estado'); p.estado = f.estado; }
  if (f.evol && !o.sinEvol) { w.push('n.estado_evolucion = :evol'); p.evol = f.evol; }
  if (f.medico) { w.push('n.medico_firma_id = :med'); p.med = f.medico; }
  if (f.desde) { w.push('n.fecha_nota >= :desde::date'); p.desde = f.desde; }
  if (f.hasta) { w.push('n.fecha_nota <= :hasta::date'); p.hasta = f.hasta; }
  if (f.origen) { w.push('n.origen = :origen'); p.origen = f.origen; }
  if (f.adj) w.push(`${ESTUDIOS} > 0`);
  return { where: w.join(' AND '), p };
}
export const ORDEN: Record<FiltrosNotas['orden'], string> = {
  fecha_desc: 'n.fecha_nota DESC, n.hora_nota DESC NULLS LAST, n.id DESC', fecha_asc: 'n.fecha_nota ASC, n.id ASC',
  paciente_asc: 'p.apellido ASC, p.nombre ASC, n.fecha_nota DESC', codigo_asc: 'n.codigo ASC',
};

/** Columnas de la fila (neSelectListado). */
export const COLS = `n.id::int, n.codigo, n.origen, n.evaluacion_id::int, n.consulta_id::int, n.fecha_nota::text AS fecha, to_char(n.hora_nota, 'HH24:MI') AS hora,
  n.estado, n.estado_evolucion, to_char(n.firmado_en AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD HH24:MI') AS firmado,
  n.analisis, n.subjetivo, coalesce(n.motivo_anulacion, '') AS motivo, n.ta_sistolica, n.ta_diastolica, n.fc, n.spo2, n.temperatura,
  coalesce(e.codigo, CASE WHEN n.consulta_id IS NOT NULL THEN 'CONS-' || n.consulta_id END, '') AS origen_codigo,
  p.id::int AS pid, p.nombre AS pn, coalesce(p.apellido, '') AS pa, coalesce(nullif(p.cedula, ''), p.pasaporte, '') AS pdoc, coalesce(p.sexo, '') AS ps,
  p.fecha_nacimiento::text AS pfn, nullif(trim(coalesce(mf.nombre, '') || ' ' || coalesce(mf.apellido, '')), '') AS mn, coalesce(mf.sexo, '') AS ms,
  coalesce(esp.nombre, '') AS mesp, coalesce(mf.cmd, '') AS mcmd,
  coalesce((SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = n.medico_usuario_id), '') AS redacto,
  ${ESTUDIOS}::int AS estudios, (SELECT count(*)::int FROM clinico.notas_evolucion_adendas ad WHERE ad.nota_id = n.id AND ad.deleted_at IS NULL) AS adendas,
  (n.estado = 'borrador' AND n.fecha_nota < ${HOY} - ${DIAS_BORRADOR_VIEJO}) AS viejo, n.legacy_id::int AS legacy_id, n.de_control`;

/** Edad a una fecha (neEdadTexto): «35 años», «8 meses», «12 días». */
export function edadTexto(fnac: string | null, ref: string | null): string {
  if (!fnac || !/^\d{4}-\d{2}-\d{2}/.test(fnac)) return '';
  const a = new Date(`${fnac.slice(0, 10)}T12:00:00`), b = ref ? new Date(`${ref.slice(0, 10)}T12:00:00`) : new Date();
  let anos = b.getFullYear() - a.getFullYear(), meses = b.getMonth() - a.getMonth();
  if (b.getDate() < a.getDate()) meses--;
  if (meses < 0) { anos--; meses += 12; }
  if (anos >= 1) return `${anos} año${anos === 1 ? '' : 's'}`;
  if (meses >= 1) return `${meses} mes${meses === 1 ? '' : 'es'}`;
  const d = Math.max(0, Math.round((b.getTime() - a.getTime()) / 86_400_000));
  return `${d} día${d === 1 ? '' : 's'}`;
}
/** Texto plano corto (neTextoPlano). */
export const plano = (h: unknown, max = 0) => {
  const t = s(h).replace(/<br\s*\/?>|<\/(p|li|h\d)>/gi, ' ').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
  return max && t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

export function aFila(r: Record<string, unknown>): NotaFila {
  const ts = nn(r.ta_sistolica), td = nn(r.ta_diastolica);
  return {
    id: Number(r.id), codigo: s(r.codigo), origen: s(r.origen) === 'consulta' ? 'consulta' : 'evaluacion', evaluacion_id: nn(r.evaluacion_id), consulta_id: nn(r.consulta_id),
    origen_codigo: s(r.origen_codigo), fecha: s(r.fecha), hora: (r.hora as string) ?? null, estado: (s(r.estado) || 'borrador') as EstadoNota,
    evolucion: (['mejora', 'estable', 'empeora'].includes(s(r.estado_evolucion)) ? s(r.estado_evolucion) : null) as EvolNota | null, firmado_en: (r.firmado as string) ?? null,
    paciente: { id: Number(r.pid), nombre: `${s(r.pn)} ${s(r.pa)}`.trim(), edad: edadTexto((r.pfn as string) ?? null, s(r.fecha)), sexo: s(r.ps), documento: s(r.pdoc) },
    medico: r.mn ? { nombre: s(r.mn), sexo: s(r.ms), especialidad: s(r.mesp), cmd: s(r.mcmd) } : null, redacto: s(r.redacto),
    vitales: { ta: ts != null && td != null ? `${ts}/${td}` : '', ta_s: ts, ta_d: td, fc: nn(r.fc), spo2: nn(r.spo2), temperatura: nn(r.temperatura) },
    estudios: Number(r.estudios) || 0, extracto: plano(s(r.analisis) || s(r.subjetivo), 240), motivo_anulacion: s(r.motivo), adendas: Number(r.adendas) || 0, viejo: !!r.viejo, legacy_id: nn(r.legacy_id), de_control: r.de_control === true,
  };
}
