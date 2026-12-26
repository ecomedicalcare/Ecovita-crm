import { sumarDias } from '../agenda/comun';

/** eco-1 · El día o el período que trae la pregunta («mañana», «el viernes», «este mes», «25/12»). */
export interface Periodo { desde: string; hasta: string; /** Cómo decirlo: «mañana», «este mes», «el viernes 26/12». */ dicho: string }

const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const NOMBRES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const RE_MES = `(${MESES.join('|')}|setiembre)`;
const nMes = (m: string) => (m === 'setiembre' ? 9 : MESES.indexOf(m) + 1);
const dow = (f: string) => new Date(`${f}T00:00:00Z`).getUTCDay();
const corta = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`;
export const decirDia = (f: string) => `${NOMBRES[dow(f)]} ${corta(f)}`;
const finMes = (ini: string) => new Date(Date.UTC(Number(ini.slice(0, 4)), Number(ini.slice(5, 7)), 0)).toISOString().slice(0, 10);

const fecha = (a: number, m: number, d: number) => { const f = `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`, x = new Date(`${f}T00:00:00Z`); return !Number.isNaN(x.getTime()) && x.toISOString().slice(0, 10) === f ? f : null; };
/** Sin año, el más cercano a hoy: en diciembre, «el 3 de enero» es el que viene y «noviembre» el que pasó. */
function cercana(hoy: string, m: number, d: number, anio?: string): string | null {
  if (anio) return fecha(Number(anio), m, d);
  const a = Number(hoy.slice(0, 4)), lejos = (f: string) => Math.abs(Date.parse(f) - Date.parse(hoy));
  return [a - 1, a, a + 1].map((x) => fecha(x, m, d)).filter((f): f is string => !!f).sort((x, y) => lejos(x) - lejos(y))[0] ?? null;
}
/** Trozos que hablan de una fecha que Eco no sabe leer: con ellos no se contesta «hoy», se pregunta el día. */
const SENAL = new RegExp(`\\b(${RE_MES}|trimestre|semestre|quincena|navidad|feriado|ano|anos|meses|semanas|dias|fecha|lunes|martes|miercoles|jueves|viernes|sabado|domingo|\\d{1,4})\\b`);

/** Recibe el texto ya normalizado; devuelve el período y el texto con ese trozo cambiado por «#fecha». */
export function sacarFecha(t: string, hoy: string): { texto: string; periodo: Periodo | null; dudosa: boolean } {
  // «por la mañana» y «de la mañana» son una hora, no el día siguiente
  const s = ` ${t.replace(/\b(?:por|de|en) la manana\b/g, ' ').replace(/\b(?:a |desde |hasta |de )?las? \d{1,2}(?: \d{2})?(?: ?[ap] ?m)?\b/g, ' ').replace(/\b\d{1,2}(?: \d{2})? ?[ap] ?m\b/g, ' ').replace(/\b\d+ (?:minutos?|horas?)\b/g, ' ')} `;
  const con = (re: RegExp, desde: string, hasta: string, dicho: string) => ({ texto: s.replace(re, ' #fecha ').replace(/\s+/g, ' ').trim(), periodo: { desde, hasta, dicho }, dudosa: false });
  const lunes = sumarDias(hoy, -((dow(hoy) + 6) % 7)), mes = `${hoy.slice(0, 8)}01`;
  const mesAnt = `${sumarDias(mes, -1).slice(0, 8)}01`;
  const mesQue = `${sumarDias(finMes(mes), 1).slice(0, 8)}01`, anio = Number(hoy.slice(0, 4)), sab = sumarDias(lunes, 5);
  // Rangos: «del 1 al 5 de enero», «del 28 al 30»
  const r = new RegExp(`\\b(?:del|desde el|entre el) (\\d{1,2}) (?:al|hasta el|y el) (\\d{1,2})(?: de ${RE_MES})?(?: (?:de |del )?(\\d{4}))?\\b`).exec(s);
  if (r) {
    const m = r[3] ? nMes(r[3]) : Number(hoy.slice(5, 7)), a = r[3] ? cercana(hoy, m, Number(r[1]), r[4]) : fecha(anio, m, Number(r[1])), b = a && fecha(Number(a.slice(0, 4)), m, Number(r[2]));
    return a && b && a <= b ? con(new RegExp(`\\b${r[0]}\\b`), a, b, `del ${corta(a)} al ${corta(b)}`) : { texto: t, periodo: null, dudosa: true };
  }
  // «28 de diciembre», «1 de enero de 2027»
  const dm = new RegExp(`\\b(?:el |dia )*(\\d{1,2}|primero) (?:de )?${RE_MES}(?: (?:de |del )?(\\d{4}))?\\b`).exec(s);
  if (dm) {
    const f = cercana(hoy, nMes(dm[2]!), dm[1] === 'primero' ? 1 : Number(dm[1]), dm[3]);
    return f ? con(new RegExp(dm[0]), f, f, `el ${decirDia(f)}`) : { texto: t, periodo: null, dudosa: true };
  }
  // «en enero», «diciembre de 2025»
  const sm = new RegExp(`\\b(?:en |el mes de |mes de )?${RE_MES}(?: (?:de |del )?(\\d{4}))?\\b`).exec(s);
  if (sm) { const f = cercana(hoy, nMes(sm[1]!), 1, sm[2])!; return con(new RegExp(sm[0]), f, finMes(f), `${sm[1]} de ${f.slice(0, 4)}`); }
  const trim = `${hoy.slice(0, 5)}${String(Math.floor((Number(hoy.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`, trimAnt = `${sumarDias(`${sumarDias(`${sumarDias(trim, -1).slice(0, 8)}01`, -1).slice(0, 8)}01`, -1).slice(0, 8)}01`;
  const ult = /\b(?:en )?(?:los )?ultimos (\d{1,3}) dias\b/.exec(s), dias = Number(ult?.[1] ?? 0);
  if (ult && dias > 0) return con(new RegExp(ult[0]), sumarDias(hoy, 1 - dias), hoy, `en los últimos ${dias} días`);
  const fijos: [RegExp, string, string, string][] = [
    [/\b(?:el )?trimestre pasado\b/, trimAnt, sumarDias(trim, -1), 'el trimestre pasado'],
    [/\b(?:en )?este trimestre\b/, trim, finMes(sumarDias(trim, 62)), 'este trimestre'],
    [/\b(?:la )?(?:semana que viene|proxima semana|semana proxima)\b/, sumarDias(lunes, 7), sumarDias(lunes, 13), 'la semana que viene'],
    [/\b(?:la )?semana pasada\b/, sumarDias(lunes, -7), sumarDias(lunes, -1), 'la semana pasada'],
    [/\b(?:en )?esta semana\b/, lunes, sumarDias(lunes, 6), 'esta semana'],
    [/\b(?:el )?mes pasado\b/, mesAnt, finMes(mesAnt), 'el mes pasado'],
    [/\b(?:el )?(?:mes que viene|proximo mes|mes proximo)\b/, mesQue, finMes(mesQue), 'el mes que viene'],
    [/\b(?:el )?ano pasado\b/, `${anio - 1}-01-01`, `${anio - 1}-12-31`, 'el año pasado'],
    [/\b(?:en )?este ano\b/, `${anio}-01-01`, `${anio}-12-31`, 'este año'],
    [/\b(?:el |este )?fin de semana\b/, sab, sumarDias(sab, 1), 'el fin de semana'],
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
    const f = cercana(hoy, Number(m[2]), Number(m[1]), m[3]);
    return f ? con(new RegExp(`\\b${m[0]}\\b`), f, f, `el ${decirDia(f)}`) : { texto: t, periodo: null, dudosa: true };
  }
  // «el día 28», «el 28»: de este mes
  const dia = /\b(?:el dia|dia|el) (\d{1,2})\b/.exec(s), del = dia && fecha(anio, Number(hoy.slice(5, 7)), Number(dia[1]));
  if (dia && del) return con(new RegExp(`\\b${dia[0]}\\b`), del, del, `el ${decirDia(del)}`);
  const d = /\b(?:el |este |proximo )*(domingo|lunes|martes|miercoles|jueves|viernes|sabado)( pasado)?\b/.exec(s);
  if (d) {
    let dif = DIAS.indexOf(d[1]!) - dow(hoy);
    if (d[2]) { if (dif >= 0) dif -= 7; } else if (dif <= 0) dif += 7;
    const f = sumarDias(hoy, dif);
    return con(new RegExp(d[0]), f, f, `el ${decirDia(f)}`);
  }
  return { texto: t, periodo: null, dudosa: SENAL.test(s) };
}
