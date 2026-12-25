import { sumarDias } from '../agenda/comun';

/** eco-1 · El día o el período que trae la pregunta («mañana», «el viernes», «este mes», «25/12»). */
export interface Periodo { desde: string; hasta: string; /** Cómo decirlo: «mañana», «este mes», «el viernes 26/12». */ dicho: string }

const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const NOMBRES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const dow = (f: string) => new Date(`${f}T00:00:00Z`).getUTCDay();
const corta = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
export const decirDia = (f: string) => `${NOMBRES[dow(f)]} ${corta(f)}`;
const finMes = (ini: string) => new Date(Date.UTC(Number(ini.slice(0, 4)), Number(ini.slice(5, 7)), 0)).toISOString().slice(0, 10);

/** Recibe el texto ya normalizado; devuelve el período y el texto con ese trozo cambiado por «#fecha». */
export function sacarFecha(t: string, hoy: string): { texto: string; periodo: Periodo | null } {
  // «por la mañana» y «de la mañana» son una hora, no el día siguiente
  const s = ` ${t.replace(/\b(?:por|de|en) la manana\b/g, ' ')} `;
  const con = (re: RegExp, desde: string, hasta: string, dicho: string) => ({ texto: s.replace(re, ' #fecha ').replace(/\s+/g, ' ').trim(), periodo: { desde, hasta, dicho } });
  const lunes = sumarDias(hoy, -((dow(hoy) + 6) % 7)), mes = `${hoy.slice(0, 8)}01`;
  const mesAnt = `${sumarDias(mes, -1).slice(0, 8)}01`;
  const fijos: [RegExp, string, string, string][] = [
    [/\b(?:la )?(?:semana que viene|proxima semana|semana proxima)\b/, sumarDias(lunes, 7), sumarDias(lunes, 13), 'la semana que viene'],
    [/\b(?:la )?semana pasada\b/, sumarDias(lunes, -7), sumarDias(lunes, -1), 'la semana pasada'],
    [/\b(?:en )?esta semana\b/, lunes, sumarDias(lunes, 6), 'esta semana'],
    [/\b(?:el )?mes pasado\b/, mesAnt, finMes(mesAnt), 'el mes pasado'],
    [/\b(?:en )?este mes\b/, mes, finMes(mes), 'este mes'],
    [/\bpasado manana\b/, sumarDias(hoy, 2), sumarDias(hoy, 2), 'pasado mañana'],
    [/\bmanana\b/, sumarDias(hoy, 1), sumarDias(hoy, 1), 'mañana'],
    [/\b(?:anteayer|antier|antes de ayer)\b/, sumarDias(hoy, -2), sumarDias(hoy, -2), 'anteayer'],
    [/\bayer\b/, sumarDias(hoy, -1), sumarDias(hoy, -1), 'ayer'],
    [/\b(?:hoy|el dia de hoy|ahora mismo)\b/, hoy, hoy, 'hoy'],
  ];
  for (const [re, d, h, dicho] of fijos) if (re.test(s)) return con(re, d, h, dicho);
  const m = /\b(\d{1,2}) (\d{1,2})(?: (\d{4}))?\b/.exec(s);
  if (m) {
    const f = `${m[3] ?? hoy.slice(0, 4)}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`;
    if (!Number.isNaN(Date.parse(`${f}T00:00:00Z`)) && new Date(`${f}T00:00:00Z`).toISOString().slice(0, 10) === f) return con(new RegExp(`\\b${m[0]}\\b`), f, f, `el ${decirDia(f)}`);
  }
  const d = /\b(?:el |este |proximo )*(domingo|lunes|martes|miercoles|jueves|viernes|sabado)( pasado)?\b/.exec(s);
  if (d) {
    let dif = DIAS.indexOf(d[1]!) - dow(hoy);
    if (d[2]) { if (dif >= 0) dif -= 7; } else if (dif <= 0) dif += 7;
    const f = sumarDias(hoy, dif);
    return con(new RegExp(d[0]), f, f, `el ${decirDia(f)}`);
  }
  return { texto: t, periodo: null };
}
