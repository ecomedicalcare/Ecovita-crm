import { sel, uno } from '@/lib/pg';
import { hoyRd, sumarDias, type Quien } from '../agenda/comun';
import { medicoDeUsuario } from '../medicos/vinculo';
import { primerHueco } from '../agenda/disponibilidad';
import { decirDia, type Periodo } from './fechas';

/**
 * eco-1 · Las cifras que Eco dice al momento. Solo lectura, y cada una detrás del permiso de su tema (lo revisa
 * responder.ts antes de llamarla). Nada de dinero todavía: eso es eco-2.
 */
const n = (v: unknown) => Number(v ?? 0);
const cuantas = (c: number, uno1: string, varios: string) => `**${c.toLocaleString('es-DO')}** ${c === 1 ? uno1 : varios}`;
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const hora12 = (hm: string) => { const [h, m] = hm.split(':').map(Number) as [number, number]; return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`; };
const hoyPeriodo = (): Periodo => ({ desde: hoyRd(), hasta: hoyRd(), dicho: 'hoy' });

/** «¿Cuántas citas tengo?»: si quien pregunta es médico, solo las suyas; si no, se dice que son de toda la clínica. */
async function soloMias(q: Quien, mias: boolean): Promise<{ w: string; m: number; dice: string }> {
  const med = mias ? await medicoDeUsuario(q.uid) : null;
  return med ? { w: ' AND (c.medico_id = :m OR EXISTS (SELECT 1 FROM agenda.cita_estudios x WHERE x.cita_id = c.id AND x.medico_id = :m AND x.deleted_at IS NULL))', m: med.id, dice: ' contigo' }
    : { w: '', m: 0, dice: mias ? ' en toda la clínica' : '' };
}

/** «¿Cuántas citas hay mañana?»: el total del período y cómo va cada estado. */
export async function citasDe(q: Quien, p: Periodo | null, mias = false): Promise<string> {
  const { desde, hasta, dicho } = p ?? hoyPeriodo(), f = await soloMias(q, mias);
  const filas = await sel<{ estado: string; n: number }>(
    `SELECT estado, count(*) AS n FROM agenda.citas c WHERE c.deleted_at IS NULL AND c.fecha >= :d::date AND c.fecha < :h::date + 1${f.w} GROUP BY estado`, { d: desde, h: hasta, m: f.m });
  const de = (e: string) => n(filas.find((x) => x.estado === e)?.n), total = filas.reduce((s, x) => s + n(x.n), 0);
  if (!total) return `No hay citas${f.dice} ${dicho === 'hoy' ? 'para hoy' : `para ${dicho}`}.`;
  const partes = ([['pendiente', 'pendiente', 'pendientes'], ['confirmada', 'confirmada', 'confirmadas'], ['completada', 'completada', 'completadas'],
    ['cancelada', 'cancelada', 'canceladas'], ['no_show', 'no se presentó', 'no se presentaron']] as const)
    .flatMap(([e, s, v]) => (de(e) ? [`${de(e)} ${de(e) === 1 ? s : v}`] : []));
  return `${mayuscula(dicho)}: ${cuantas(total, 'cita', 'citas')}${f.dice} (${partes.join(', ')}).`;
}

/** «¿Quién sigue?»: primero quien ya llegó y espera, por orden de llegada; después, la próxima cita por venir. */
export async function proximaCita(q: Quien, p: Periodo | null, mias = false): Promise<string> {
  const hoy = hoyRd(), f = await soloMias(q, mias);
  if (p && p.hasta < hoy) return `Eso ya pasó: ${p.dicho} no quedan citas por atender.`;
  const c = await uno<{ nombre: string; dia: string; hora: string; estudio: string | null; llego: boolean }>(
    `SELECT c.nombre, to_char(c.fecha, 'YYYY-MM-DD') AS dia, to_char(c.fecha, 'HH24:MI') AS hora, c.estudio, (c.fecha::date = :hoy::date AND c.hora_llegada IS NOT NULL) AS llego FROM agenda.citas c
      WHERE c.deleted_at IS NULL AND c.estado IN ('pendiente','confirmada') AND c.hora_inicio_atencion IS NULL AND c.fecha >= :d::date AND (:h::date IS NULL OR c.fecha < :h::date + 1)${f.w}
      ORDER BY llego DESC, CASE WHEN c.fecha::date = :hoy::date THEN c.hora_llegada END NULLS LAST, (c.fecha::date = :hoy::date AND c.fecha < now() - interval '30 minutes'), c.fecha, c.id LIMIT 1`,
    { hoy, d: p && p.desde > hoy ? p.desde : hoy, h: p?.hasta ?? null, m: f.m });
  if (!c) return `No hay más citas por atender${f.dice}${p ? ` ${p.dicho === 'hoy' ? 'hoy' : `para ${p.dicho}`}` : ''}.`;
  const cuando = c.dia === hoy ? 'hoy' : c.dia === sumarDias(hoy, 1) ? 'mañana' : `el ${decirDia(c.dia)}`;
  return `Sigue **${c.nombre}**, ${cuando} a las ${hora12(c.hora)}${c.estudio ? `, para ${c.estudio}` : ''}.${c.llego ? ' Ya llegó y está esperando.' : ''}`;
}

/** «¿Cuándo hay espacio?»: con los horarios, feriados y citas de verdad (el mismo cálculo de «Nueva cita»). */
export async function huecoLibre(_q: Quien, p: Periodo | null): Promise<string> {
  const hoy = hoyRd(), pedido = p && p.desde >= hoy ? p : null;
  const r = await primerHueco(pedido?.desde ?? hoy, 30, null, null);
  if (!r.encontrado || !r.primero) return 'No encontré espacio libre en los próximos 45 días. Revisa el horario de la clínica en Configuración.';
  const a = r.primero, otras = r.opciones ?? [];
  const dia = (f: string) => (f === hoy ? 'hoy' : f === sumarDias(hoy, 1) ? 'mañana' : `el ${decirDia(f)}`);
  const no = pedido && a.fecha > pedido.hasta ? `Para ${pedido.dicho} no queda espacio. ` : '';
  const mas = otras.length ? ` También ${otras.map((o) => `${dia(o.fecha)} a las ${hora12(o.hora)}`).join(' y ')}.` : '';
  return `${no}El primer espacio libre de 30 minutos es **${dia(a.fecha)} a las ${hora12(a.hora)}**.${mas}`;
}

export async function totalPacientes(): Promise<string> {
  const r = await uno<{ n: number }>('SELECT count(*) AS n FROM clinico.pacientes WHERE activo AND deleted_at IS NULL');
  return `Hay ${cuantas(n(r?.n), 'paciente activo', 'pacientes activos')}.`;
}

export async function pacientesNuevos(_q: Quien, p: Periodo | null): Promise<string> {
  const hoy = hoyRd(), { desde, hasta, dicho } = p ?? { desde: `${hoy.slice(0, 8)}01`, hasta: hoy, dicho: 'este mes' };
  const r = await uno<{ n: number }>(`SELECT count(*) AS n FROM clinico.pacientes WHERE deleted_at IS NULL
      AND creado_en >= :d::date AND creado_en < :h::date + 1`, { d: desde, h: hasta });
  return n(r?.n) ? `${mayuscula(dicho)}: ${cuantas(n(r?.n), 'paciente nuevo', 'pacientes nuevos')}.` : `No hay pacientes nuevos ${dicho}.`;
}
