import { TIPOS_AUSENCIA, diasAusencia, type AusenciaFila, type CitaChoque, type ListaAusencias } from '@ecovita/shared';
import { HttpError } from '@/lib/http';
import { sel, uno } from '@/lib/pg';
import { exigir, hoyRD, type Quien } from './comun';
import { calendario, saldoEmpleado } from './ausencias-datos';

/**
 * Lecturas de nom-8v: la lista con filtros, quién está fuera en un mes (calendario), el saldo de vacaciones de un
 * empleado y las citas de un médico que chocan con su ausencia (D8: se avisa antes de aprobar). puede_ver_nomina (ruta).
 */
const POR_PAGINA = 25;
const QUIEN = (col: string) => `(SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = ${col})`;
const n = (v: string | null) => (v === null ? null : Number(v));
type Cruda = Omit<AusenciaFila, 'horas' | 'dias' | 'dias_pago' | 'subsidio_esperado' | 'subsidio_cobrado'> &
  { horas: string | null; dias: string; dias_pago: string; subsidio_esperado: string | null; subsidio_cobrado: string | null };

const SELECT = `SELECT a.id::int, a.empleado_id::int, e.nombres || ' ' || e.apellidos AS empleado, e.codigo, a.tipo,
    a.desde::text AS desde, a.hasta::text AS hasta, a.horas::text, a.dias::text, a.dias_pago::text, a.con_goce, a.hospitalizado, a.estado,
    a.motivo, a.nota_estado, a.subsidio_esperado::text, a.subsidio_cobrado::text, a.quincena_pago::text AS quincena_pago,
    ${QUIEN('a.registrado_por')} AS registrado_por, ${QUIEN('coalesce(a.anulado_por, a.revisado_por)')} AS revisado_por,
    e.medico_id IS NOT NULL AS medico, (coalesce(a.registrado_por = :uid, false) OR coalesce(e.usuario_id = :uid, false)) AS propia,
    coalesce(e.usuario_id = :uid, false) AS suya
  FROM nomina.ausencias a JOIN nomina.empleados e ON e.id = a.empleado_id`;
const fila = (f: Cruda): AusenciaFila => ({ ...f, horas: n(f.horas), dias: Number(f.dias), dias_pago: Number(f.dias_pago),
  subsidio_esperado: n(f.subsidio_esperado), subsidio_cobrado: n(f.subsidio_cobrado) });

export async function listarAusencias(q: Quien, s: URLSearchParams): Promise<ListaAusencias> {
  const estado = s.get('estado') ?? '', tipo = s.get('tipo') ?? '', emp = Number(s.get('empleado')) || 0;
  const mes = /^\d{4}-(?:0[1-9]|1[0-2])$/.test(s.get('mes') ?? '') ? `${s.get('mes')}-01` : '';
  const pag = Math.max(1, Number(s.get('p')) || 1);
  const w = ['a.deleted_at IS NULL'];
  if (['pendiente', 'aprobada', 'rechazada', 'anulada'].includes(estado)) w.push('a.estado = :estado');
  if ((TIPOS_AUSENCIA as readonly string[]).includes(tipo)) w.push('a.tipo = :tipo');
  if (emp) w.push('a.empleado_id = :emp');
  if (mes) w.push(`a.desde <= (:mes::date + interval '1 month - 1 day') AND a.hasta >= :mes::date`);
  const r = { estado, tipo, emp, mes, uid: q.uid, lim: POR_PAGINA, off: (pag - 1) * POR_PAGINA };
  const [filas, t, p] = await Promise.all([
    sel<Cruda>(`${SELECT} WHERE ${w.join(' AND ')} ORDER BY a.estado = 'pendiente' DESC, a.desde DESC, a.id DESC LIMIT :lim OFFSET :off`, r),
    uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.ausencias a WHERE ${w.join(' AND ')}`, r),
    uno<{ n: number }>(`SELECT count(*)::int AS n FROM nomina.ausencias WHERE deleted_at IS NULL AND estado = 'pendiente'`),
  ]);
  return { filas: filas.map(fila), total: t?.n ?? 0, porPagina: POR_PAGINA, pendientes: p?.n ?? 0 };
}

/** Quién está fuera cada día del mes (pendientes y aprobadas), con los feriados y si el sábado se trabaja. */
export async function mesAusencias(q: Quien, s: URLSearchParams) {
  const m = /^\d{4}-(?:0[1-9]|1[0-2])$/.test(s.get('mes') ?? '') ? s.get('mes')! : hoyRD().slice(0, 7);
  const desde = `${m}-01`;
  const hasta = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const [filas, cal] = await Promise.all([
    sel<Cruda>(`${SELECT} WHERE a.deleted_at IS NULL AND a.estado IN ('pendiente', 'aprobada') AND a.desde <= :h::date AND a.hasta >= :d::date
      ORDER BY a.desde, e.apellidos`, { d: desde, h: hasta, uid: q.uid }),
    calendario(desde, hasta),
  ]);
  return { mes: m, desde, hasta, ausencias: filas.map(fila), feriados: cal.feriados, sabado: cal.sabado };
}

/** Saldo por período (D2) y las ausencias del empleado, para el formulario y la ficha. */
export async function saldoAusencias(empleado: number) {
  if (!empleado) throw new HttpError(400, 'Falta el empleado.', 'empleado');
  const hoy = hoyRD();
  const [saldo, historial] = await Promise.all([
    saldoEmpleado(empleado, hoy),
    sel<Cruda>(`${SELECT} WHERE a.deleted_at IS NULL AND a.empleado_id = :e ORDER BY a.desde DESC LIMIT 50`, { e: empleado, uid: 0 }),
  ]);
  return { ...saldo, hoy, historial: historial.map(fila) };
}

/** Días laborables de un rango para el formulario (D3), con el calendario del centro. */
export async function contarDias(s: URLSearchParams) {
  const d = s.get('desde') ?? '', h = s.get('hasta') ?? d;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !/^\d{4}-\d{2}-\d{2}$/.test(h) || h < d) return { dias: 0 };
  return { dias: diasAusencia(d, h, await calendario(d, h)) };
}

/**
 * D8: citas vivas del médico en los días de la ausencia, para avisar con la lista antes de aprobar. Lleva nombres de
 * pacientes: solo quien aprueba (nom-9, SEG-2).
 */
export async function citasAusencia(q: Quien, id: number): Promise<CitaChoque[]> {
  exigir(q, 'puede_aprobar_nomina', 'Solo quien aprueba ausencias ve las citas que chocan.');
  const a = await uno<{ medico: number | null; desde: string; hasta: string; horas: string | null }>(`SELECT e.medico_id::int AS medico,
      a.desde::text AS desde, a.hasta::text AS hasta, a.horas::text FROM nomina.ausencias a JOIN nomina.empleados e ON e.id = a.empleado_id
    WHERE a.id = :id AND a.deleted_at IS NULL`, { id });
  if (!a) throw new HttpError(404, 'Esa ausencia ya no existe.', 'id');
  if (!a.medico || a.horas) return [];
  return sel<CitaChoque>(`SELECT c.id::int, to_char(c.fecha AT TIME ZONE 'America/Santo_Domingo', 'YYYY-MM-DD') AS fecha,
      to_char(c.fecha AT TIME ZONE 'America/Santo_Domingo', 'HH24:MI') AS hora,
      trim(coalesce(c.paciente_nombre, '') || ' ' || coalesce(c.paciente_apellido, '')) AS paciente
    FROM agenda.citas c WHERE c.medico_id = :m AND c.deleted_at IS NULL AND c.estado NOT IN ('cancelada', 'no_show', 'completada')
      AND (c.fecha AT TIME ZONE 'America/Santo_Domingo')::date BETWEEN :d::date AND :h::date ORDER BY c.fecha LIMIT 50`, { m: a.medico, d: a.desde, h: a.hasta });
}
