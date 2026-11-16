import { sel } from '@/lib/pg';
import { ahoraRd, sumarDias } from '../comun';

/**
 * ¿La clínica está cerrada ahora? (agEstadoAhora de includes/agenda-horario-helpers.php): día apagado, feriado, pausa
 * o fuera de hora → cuándo abre («mañana 7:00 a. m.»). Abierta → null.
 */
type Horario = { d: number; activo: boolean; i: string; f: string; pi: string | null; pf: string | null };
const DIAS = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const diaIso = (f: string) => ((new Date(`${f}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
export const horaTxt = (hm: string) => {
  const [h, m] = hm.split(':').map(Number);
  return `${(h! % 12) || 12}:${String(m).padStart(2, '0')} ${h! < 12 ? 'a. m.' : 'p. m.'}`;
};

export async function cerradoAhora(): Promise<{ abre: string | null } | null> {
  const hor = new Map((await sel<Horario>(`SELECT dia_semana AS d, activo, to_char(hora_inicio,'HH24:MI') AS i, to_char(hora_fin,'HH24:MI') AS f,
      to_char(pausa_inicio,'HH24:MI') AS pi, to_char(pausa_fin,'HH24:MI') AS pf FROM sistema.horarios_atencion WHERE deleted_at IS NULL ORDER BY id DESC`)).map((h) => [Number(h.d), h]));
  if (!hor.size) return null;
  const ahora = ahoraRd(), hoy = ahora.slice(0, 10), hm = ahora.slice(11, 16);
  const fer = new Map((await sel<{ f: string; c: string | null }>(`SELECT fecha::text AS f, to_char(hora_cierre,'HH24:MI') AS c FROM sistema.dias_festivos
      WHERE activo AND deleted_at IS NULL AND fecha BETWEEN :d AND :h`, { d: hoy, h: sumarDias(hoy, 15) })).map((x) => [x.f, x.c]));
  const tramos = (fecha: string): [string, string][] => {
    const h = hor.get(diaIso(fecha));
    if (!h || !h.activo || !h.i || !h.f) return [];
    let fin = h.f;
    if (fer.has(fecha)) { const c = fer.get(fecha); if (!c) return []; if (c < fin) fin = c; }
    const ini = h.i;
    if (ini >= fin) return [];
    if (!h.pi || !h.pf || h.pi >= h.pf || h.pf <= ini || h.pi >= fin) return [[ini, fin]];
    return ([[ini, h.pi > ini ? h.pi : ini], [h.pf < fin ? h.pf : fin, fin]] as [string, string][]).filter(([a, b]) => a < b);
  };
  if (tramos(hoy).some(([a, b]) => hm >= a && hm < b)) return null;
  for (let d = 0; d <= 14; d++) {
    const f = sumarDias(hoy, d);
    for (const [a] of tramos(f)) {
      if (d === 0 && a <= hm) continue;
      const cuando = d === 0 ? 'hoy' : d === 1 ? 'mañana' : `el ${DIAS[diaIso(f)]}${d >= 7 ? ` ${Number(f.slice(8))}` : ''}`;
      return { abre: `${cuando} ${horaTxt(a)}` };
    }
  }
  return { abre: null };
}
