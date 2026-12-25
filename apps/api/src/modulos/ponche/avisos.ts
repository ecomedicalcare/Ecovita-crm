import { armarJornadas, minDia, minLocal, sumarDias, type AvisoPonche, type TipoMarca } from '@ecovita/shared';
import { sel } from '@/lib/pg';
import { calendario } from '../nomina/ausencias-datos';
import { relojesCallados, relojesVivos } from './avisos-relojes';
import { ZONA, ahoraRD, asignaciones, jornadaEn } from './comun';

/**
 * pon-4b (A11, D13): avisos del ponche en la campana para quien gestiona el ponche. Se calculan al vuelo con las marcas
 * (no hace falta una tarea programada), y su id es por persona y día: así cada uno sale una sola vez y, leído, no vuelve.
 * - tardanza: 30 min después de la entrada esperada sin haber llegado, o si llegó 30 min tarde o más;
 * - falta: el turno terminó sin ninguna marca (sin feriado ni ausencia aprobada);
 * - jornada incompleta: la de ayer sigue sin cerrar 4 horas después del fin del turno.
 * - reloj callado (pon-3b, R7): un reloj en vivo lleva 2 horas sin hablar con gente de su sede en turno.
 * Sin correo ni WhatsApp por ahora.
 */
const MIN_TARDE = 30;
const HORAS_INCOMPLETA = 4;
const hhmm = (min: number) => { const x = ((min % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };

export async function avisosPonche(ahora = new Date()): Promise<AvisoPonche[]> {
  const { fecha: hoy } = ahoraRD(ahora);
  const ayer = sumarDias(hoy, -1);
  const yaMin = minLocal(ahora.toISOString());
  const [gente, asHoy, asAyer, marcas, aus, cal, relojes] = await Promise.all([
    sel<{ id: number; nombre: string }>(`SELECT id::int, nombres || ' ' || apellidos AS nombre FROM nomina.empleados
      WHERE deleted_at IS NULL AND estado = 'activo' AND tipo <> 'honorarios'`),
    asignaciones(hoy), asignaciones(ayer),
    sel<{ empleado_id: number; tipo: TipoMarca; hora: string }>(`SELECT m.empleado_id::int, m.tipo, m.hora::text AS hora FROM nomina.marcas m
      WHERE m.hora >= (:d::date)::timestamp AT TIME ZONE '${ZONA}' AND NOT EXISTS (SELECT 1 FROM nomina.marcas r WHERE r.reemplaza_id = m.id)
      ORDER BY m.hora`, { d: sumarDias(ayer, -1) }),
    sel<{ empleado_id: number; desde: string; hasta: string }>(`SELECT empleado_id::int, desde::text AS desde, hasta::text AS hasta FROM nomina.ausencias
      WHERE deleted_at IS NULL AND estado = 'aprobada' AND horas IS NULL AND desde <= :h::date AND hasta >= :a::date`, { a: ayer, h: hoy }),
    calendario(ayer, hoy), relojesVivos(),
  ]);
  const fer = new Set(cal.feriados);
  const out: AvisoPonche[] = [];
  const activas = new Set<number | null>();
  for (const g of gente) {
    const js = armarJornadas(marcas.filter((m) => m.empleado_id === g.id).map((m) => ({ tipo: m.tipo, min: minLocal(m.hora) })));
    for (const [f, lista] of [[ayer, asAyer], [hoy, asHoy]] as const) {
      const j = jornadaEn(lista.find((a) => a.empleado_id === g.id), f);
      if (!j?.trabaja || !j.entrada || fer.has(f) || aus.some((x) => x.empleado_id === g.id && x.desde <= f && x.hasta >= f)) continue;
      const ini = minDia(f) + Number(j.entrada.slice(0, 2)) * 60 + Number(j.entrada.slice(3, 5));
      const fin = ini + j.minutos + j.almuerzo_min;
      if (yaMin >= ini && yaMin < fin) activas.add(lista.find((a) => a.empleado_id === g.id)!.sucursal_id);
      const delDia = js.filter((x) => x.fecha === f);
      const base = { empleado_id: g.id, nombre: g.nombre, fecha: f, entrada: j.entrada };
      if (!delDia.length) {
        if (yaMin >= fin) out.push({ ...base, id: `ponche_falta_${g.id}_${f}`, tipo: 'falta', llego: null, minutos: 0 });
        else if (f === hoy && yaMin >= ini + MIN_TARDE) out.push({ ...base, id: `ponche_${g.id}_${f}`, tipo: 'tarde', llego: null, minutos: yaMin - ini });
        continue;
      }
      const llego = delDia[0]!.entrada;
      if (f === hoy && llego - ini >= MIN_TARDE) out.push({ ...base, id: `ponche_${g.id}_${f}`, tipo: 'tarde', llego: hhmm(llego), minutos: llego - ini });
      if (f === ayer && delDia.some((x) => !x.completa) && yaMin >= fin + HORAS_INCOMPLETA * 60)
        out.push({ ...base, id: `ponche_inc_${g.id}_${f}`, tipo: 'incompleta', llego: hhmm(llego), minutos: 0 });
    }
  }
  return [...relojesCallados(relojes, activas, ahora, hoy), ...out];
}
