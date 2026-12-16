import {
  calcularAsistencia, finQuincena, nombreQuincena, sumarQuincenas, indiceDia, inicioTrimestre, jornadaDe, lunesDe, minLocal, sumarDias, avisoTope,
  type ConfigPonche, type DiaAsis, type DiaTurno, type ResumenAsis, type TipoMarca, type TipoTurno,
} from '@ecovita/shared';
import { sel, uno, type Cliente } from '@/lib/pg';
import { calendario } from '../nomina/ausencias-datos';
import { veConfig } from './horarios-leer';
import { ZONA, ahoraRD } from './comun';

/**
 * pon-4a (A1–A10): la asistencia de cada persona con turno entre dos fechas, lista para el cierre. Solo lee: las marcas
 * no se tocan nunca. Las marcas reemplazadas por una corrección aprobada no cuentan (cuenta la corrección).
 */
export interface CierreVigente { id: number; quincena: string; desde: string; hasta: string; cerrado_por: string | null; cerrado_en: string }
const COLS = `id::int, to_char(quincena, 'YYYY-MM-DD') AS quincena, to_char(desde, 'YYYY-MM-DD') AS desde, to_char(hasta, 'YYYY-MM-DD') AS hasta,
  (SELECT coalesce(nullif(u.nombre, ''), u.usuario) FROM seguridad.usuarios u WHERE u.id = cerrado_por) AS cerrado_por,
  to_char(cerrado_en AT TIME ZONE '${ZONA}', 'YYYY-MM-DD HH24:MI') AS cerrado_en`;

export const cierreDe = async (q: string, c?: Cliente) =>
  (await uno<CierreVigente>(`SELECT ${COLS} FROM nomina.asistencia_cierres WHERE quincena = :q::date AND estado = 'cerrada'`, { q }, c)) ?? null;
export const ultimoCierre = async (c?: Cliente) =>
  (await uno<CierreVigente>(`SELECT ${COLS} FROM nomina.asistencia_cierres WHERE estado = 'cerrada' ORDER BY hasta DESC LIMIT 1`, {}, c)) ?? null;

/** A9: el cierre empieza el día después del corte anterior (si fue de la quincena de antes) o el día 1 o 16. */
export async function rangoCierre(q: string, c?: Cliente): Promise<{ desde: string; hasta: string }> {
  const fin = finQuincena(q), ayer = sumarDias(ahoraRD().fecha, -1);
  // Solo sigue del corte de la quincena inmediatamente anterior; si esa no se cerró, se empieza el día 1 o 16
  const prev = await uno<{ hasta: string }>(`SELECT to_char(hasta, 'YYYY-MM-DD') AS hasta FROM nomina.asistencia_cierres
    WHERE estado = 'cerrada' AND quincena = :a::date`, { a: sumarQuincenas(q, -1) }, c);
  const sigue = prev && prev.hasta < q;
  return { desde: sigue ? sumarDias(prev.hasta, 1) : q, hasta: fin < ayer ? fin : ayer };
}

interface Asig { empleado_id: number; nombre: string; tipo: TipoTurno; dias: DiaTurno[]; inicio_ciclo: string; desde: string; hasta: string | null; salario: string | null }
export interface Persona { empleado_id: number; nombre: string; salario: number | null; r: ResumenAsis; ajustes: number; sin_revisar: number; trimestre_h: number }

/** Las reglas del ponche con su tipo (la consulta de Horarios). */
export const reglasPonche = async (c?: Cliente) => (await uno<ConfigPonche>(veConfig, {}, c))!;

export async function asistencia(desde: string, hasta: string, c?: Cliente): Promise<{ personas: Persona[]; config: ConfigPonche }> {
  const lunes = lunesDe(desde);
  const p = { l: lunes, h: hasta, d: desde, fin: sumarDias(hasta, 1) };
  // A10: solo quien tiene turno; los honorarios no generan extra ni faltas
  const [asig, config, cal] = await Promise.all([
    sel<Asig>(`SELECT a.empleado_id::int, e.nombres || ' ' || e.apellidos AS nombre, t.tipo, t.dias, to_char(a.inicio_ciclo, 'YYYY-MM-DD') AS inicio_ciclo,
        to_char(a.desde, 'YYYY-MM-DD') AS desde, to_char(a.hasta, 'YYYY-MM-DD') AS hasta,
        (SELECT s.monto::text FROM nomina.salarios s WHERE s.empleado_id = e.id AND s.deleted_at IS NULL AND s.vigente_desde <= :h::date
          ORDER BY s.vigente_desde DESC LIMIT 1) AS salario
      FROM nomina.empleado_turnos a JOIN nomina.turnos t ON t.id = a.turno_id JOIN nomina.empleados e ON e.id = a.empleado_id
      WHERE a.deleted_at IS NULL AND e.deleted_at IS NULL AND e.tipo <> 'honorarios' AND a.desde <= :h::date AND (a.hasta IS NULL OR a.hasta >= :l::date)
      ORDER BY nombre, a.desde`, p, c),
    reglasPonche(c), calendario(lunes, hasta, c),
  ]);
  const ids = [...new Set(asig.map((a) => a.empleado_id))];
  if (!ids.length) return { personas: [], config };
  const q = { ...p, ids };
  const [marcas, aus, ajustes, sinRev, trim] = await Promise.all([
    sel<{ empleado_id: number; tipo: TipoMarca; hora: string }>(`SELECT m.empleado_id::int, m.tipo, m.hora::text AS hora FROM nomina.marcas m
      WHERE m.empleado_id = ANY(:ids) AND m.hora >= (:l::date)::timestamp AT TIME ZONE '${ZONA}' AND m.hora < ((:fin::date) + 1)::timestamp AT TIME ZONE '${ZONA}'
        AND NOT EXISTS (SELECT 1 FROM nomina.marcas r WHERE r.reemplaza_id = m.id) ORDER BY m.hora`, q, c),
    // Días con ausencia aprobada (vacaciones, licencias, permisos de días). Un permiso por horas no quita el día.
    sel<{ empleado_id: number; desde: string; hasta: string }>(`SELECT empleado_id::int, desde::text AS desde, hasta::text AS hasta FROM nomina.ausencias
      WHERE deleted_at IS NULL AND estado = 'aprobada' AND horas IS NULL AND empleado_id = ANY(:ids) AND desde <= :h::date AND hasta >= :l::date`, q, c),
    sel<{ empleado_id: number; n: number }>(`SELECT empleado_id::int, count(*)::int AS n FROM nomina.ajustes_marca WHERE estado = 'pendiente'
      AND empleado_id = ANY(:ids) AND hora < ((:fin::date))::timestamp AT TIME ZONE '${ZONA}' GROUP BY empleado_id`, q, c),
    sel<{ empleado_id: number; n: number }>(`SELECT empleado_id::int, count(*)::int AS n FROM nomina.marcas WHERE fuera_linea AND revisada_en IS NULL
      AND empleado_id = ANY(:ids) AND hora >= (:l::date)::timestamp AT TIME ZONE '${ZONA}' AND hora < (:fin::date)::timestamp AT TIME ZONE '${ZONA}' GROUP BY empleado_id`, q, c),
    // A8: horas extra del trimestre ya propuestas o aprobadas (sin las rechazadas)
    sel<{ empleado_id: number; h: string }>(`SELECT n.empleado_id::int, sum(n.cantidad)::text AS h FROM nomina.novedades n JOIN nomina.conceptos k ON k.id = n.concepto_id
      WHERE n.deleted_at IS NULL AND n.estado <> 'rechazada' AND k.clave IN ('horas_extra_35', 'horas_extra_100') AND n.empleado_id = ANY(:ids)
        AND n.desde >= :t::date AND n.desde < :d::date GROUP BY n.empleado_id`, { ...q, t: inicioTrimestre(desde) }, c),
  ]);
  const fer = new Set(cal.feriados);
  const cuenta = (l: { empleado_id: number; n: number }[], id: number) => l.find((x) => x.empleado_id === id)?.n ?? 0;
  const personas = ids.map((id): Persona => {
    const suyas = asig.filter((a) => a.empleado_id === id);
    const dias: DiaAsis[] = [];
    for (let f = lunes; f <= hasta; f = sumarDias(f, 1)) {
      const a = suyas.find((x) => x.desde <= f && (!x.hasta || x.hasta >= f));
      dias.push({
        fecha: f, jornada: a ? jornadaDe(a.dias[indiceDia(a, a.inicio_ciclo, f)]!) : null, feriado: fer.has(f),
        ausencia: aus.some((x) => x.empleado_id === id && x.desde <= f && x.hasta >= f),
      });
    }
    const r = calcularAsistencia({
      dias, desde, hasta, reglas: config,
      marcas: marcas.filter((m) => m.empleado_id === id).map((m) => ({ tipo: m.tipo, min: minLocal(m.hora) })),
    });
    const s = suyas.at(-1)!.salario;
    return {
      empleado_id: id, nombre: suyas[0]!.nombre, salario: s == null ? null : Number(s), r,
      ajustes: cuenta(ajustes, id), sin_revisar: cuenta(sinRev, id), trimestre_h: Number(trim.find((x) => x.empleado_id === id)?.h ?? 0),
    };
  });
  return { personas, config };
}

/** A9: lo que impide cerrar (jornadas incompletas, correcciones pendientes, marcas sin internet sin revisar). */
export function frenos(personas: Persona[]): string[] {
  const out: string[] = [];
  for (const p of personas) {
    if (p.r.incompletas.length) out.push(`${p.nombre}: jornada sin terminar el ${p.r.incompletas.map((f) => f.slice(8, 10) + '/' + f.slice(5, 7)).join(', ')}.`);
    if (p.ajustes) out.push(`${p.nombre}: ${p.ajustes === 1 ? 'una corrección pendiente' : `${p.ajustes} correcciones pendientes`}.`);
    if (p.sin_revisar) out.push(`${p.nombre}: ${p.sin_revisar === 1 ? 'una marca sin internet' : `${p.sin_revisar} marcas sin internet`} sin revisar.`);
  }
  return out;
}

export const tope = (p: Persona, limite: number) => avisoTope(p.trimestre_h + (p.r.extra1_min + p.r.extra2_min) / 60, limite);

/** A9: calcular la quincena se frena mientras la asistencia de quien tiene turno no esté cerrada. */
export async function frenoAsistencia(q: string, c?: Cliente): Promise<string | null> {
  const r = await uno<{ n: number; cerrada: boolean }>(`SELECT count(DISTINCT a.empleado_id)::int AS n,
      EXISTS (SELECT 1 FROM nomina.asistencia_cierres WHERE quincena = :q::date AND estado = 'cerrada') AS cerrada
    FROM nomina.empleado_turnos a JOIN nomina.empleados e ON e.id = a.empleado_id
    WHERE a.deleted_at IS NULL AND e.deleted_at IS NULL AND e.estado = 'activo' AND e.tipo <> 'honorarios'
      AND a.desde <= :fin::date AND (a.hasta IS NULL OR a.hasta >= :q::date)`, { q, fin: finQuincena(q) }, c);
  if (!r || !r.n || r.cerrada) return null;
  return `Cierra primero la asistencia de la ${nombreQuincena(q)} en Nómina › Ponche › Cierre (${r.n} ${r.n === 1 ? 'persona tiene' : 'personas tienen'} turno).`;
}
