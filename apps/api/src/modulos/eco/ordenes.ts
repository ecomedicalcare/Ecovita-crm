import { separar, sacarCuando, type Cuando } from './cuando';
import { leerOrdenMemoria, type OrdenMemoria } from './ordenes-memoria';
import { cuandoCita, leerOrdenCita, type OrdenCita } from './ordenes-citas';
import { VACIAS } from './palabras';
import { normalizar } from './texto';

/**
 * eco-6 · ¿Es una orden o una pregunta? «Recuérdame llamar al laboratorio» se hace; «¿cómo creo una tarea?» se explica.
 * Solo cuenta como orden lo dicho en imperativo; ante la duda, sigue el camino de las preguntas.
 */
export type Orden =
  | ({ que: 'tarea_crear' } & Cuando)
  | ({ que: 'tarea_hecha' | 'tarea_mover' } & Cuando)
  /** `este` = «confírmala»: la cita de la que se venía hablando. */
  | ({ que: 'cita_confirmar' | 'cita_llegada'; proxima: boolean; este?: boolean } & Cuando)
  | OrdenCita
  | OrdenMemoria;

const CORTESIA = /^(?:(?:hola|oye|eco|por favor|porfa|ahora|entonces|bueno|mejor|ok|okey|dale|pues|y|me puedes|puedes|podrias|quiero que|quiero|necesito que|necesito) )*/;
const TAREA = '(?:tarea|recordatorio|pendiente)s?';
const CREAR = new RegExp(`^(?:recuerdame|acuerdame|hazme acordar|hazme acuerdo|(?:apunta|anota)(?:me)?(?= que )|(?:crea|agrega|anade|pon|haz|genera|apunta|anota)(?:me)? (?:un |una |otra |otro )?(?:nuev[oa] )?${TAREA}|nueva tarea)\\b(?: nuev[oa]\\b)?`);
const PIDE_RECORDAR = /^(?:.* )?(?:me puedes|puedes|podrias) recordarme\b/;
const HECHA = [
  /^(?:marca|pon|da|deja)(?:me)? (?:como |por )?(?:hecha|completada|lista|terminada) (?:la |mi )?(?:tarea )?/,
  /^(?:completa|termina|cierra|finaliza)(?:me)? (?:la |mi )?tarea /,
  /^ya (?:hice|termine|complete) (?:la |mi )?tarea /,
];
const HECHA_FINAL = /^(?:marca|pon|da|deja)(?:me)? (?:la |mi )?tarea (.+) (?:como|por) (?:hecha|completada|lista|terminada)$/;
const MOVER = /^(?:mueve|pasa|cambia|pospon|aplaza|reprograma)(?:me)? (?:la |mi )?tarea /;
const CONFIRMAR = /^confirma(?:me)? (?:la |mi )?(proxima |siguiente )?cita\b/;
const LLEGADA = /^(?:(?:marca|registra|anota|pon)(?:me)? (?:la )?llegada|(?:ya )?llego (?:el |la |mi )?(?:paciente|cita))\b/;
/** «Recuérdame cuántas citas hay» es una pregunta. */
const INTERROGA = /^(?:como|donde|cuant[oa]s?|cual(?:es)?|quien(?:es)?|cuando|por que|si )\b/;
const SOBRA = new Set(['de', 'del', 'la', 'el', 'las', 'los', 'a', 'al', 'con', 'para', 'paciente', 'cita', 'proxima', 'siguiente', 'que', 'tarea', 'mi', 'es', 'su']);
const INFINITIVO = /[aei]r(?:me|lo|la|le|se|los|las|les)?$/;

/** Quita del texto original las primeras palabras que ya se leyeron. */
const saltar = (t: string, cuantas: number) => { const p = separar(t); return cuantas >= p.length ? '' : t.slice(p[cuantas]!.ini); };
const palabras = (t: string) => (t.trim() ? t.trim().split(' ').length : 0);

/** El título como lo escribió: sin el «que» de enlace y con la primera letra en mayúscula. */
function titulo(t: string): string {
  let s = t.replace(/^[\s:,;.–—-]+/, '');
  const p = separar(s);
  if (p.length > 1 && (p[0]!.n === 'que' || p[0]!.n === 'de' || (p[0]!.n === 'para' && INFINITIVO.test(p[1]!.n)))) s = s.slice(p[1]!.ini);
  s = s.replace(/[\s:,;.–—-]+$/, '').trim();
  return (s.charAt(0).toLocaleUpperCase('es') + s.slice(1)).slice(0, 200);
}

/** Las palabras que sirven para encontrar la tarea o la cita. */
export const claves = (t: string) => [...new Set(normalizar(t).split(' ').filter((p) => p.length > 1 && !SOBRA.has(p) && !VACIAS.has(p)))];

export function leerOrden(texto: string, ahora: string): Orden | null {
  const mem = leerOrdenMemoria(texto, ahora);
  if (mem) return 'tarea' in mem ? leerOrden(mem.tarea, ahora) : mem;
  const t0 = texto.replace(/[¿?¡]/g, ' '), norm0 = separar(t0).map((p) => p.n).join(' ');
  if (/^(?:como|donde|que|cual|cuando|cuanto|quien|se puede)\b/.test(norm0)) return null;
  const cortes = CORTESIA.exec(norm0)![0], recordar = PIDE_RECORDAR.exec(norm0);
  const t = saltar(t0, palabras(cortes)), s = norm0.slice(cortes.length);

  const crea = recordar ? recordar[0].length : CREAR.exec(s)?.[0];
  if (crea !== undefined) {
    const resto = recordar ? saltar(t0, palabras(recordar[0])) : saltar(t, palabras(crea as string)), n = normalizar(resto);
    if (INTERROGA.test(n) || /^\s*qué\s/i.test(resto)) return null;
    const c = sacarCuando(resto, ahora);
    // «Crea una tarea», sin decir cuál: mejor la guía, que enseña las dos maneras
    if (!c.resto && !c.fecha && !c.hora && !c.vaga) return null;
    return { que: 'tarea_crear', ...c, resto: titulo(c.resto) };
  }
  const fin = HECHA_FINAL.exec(s);
  if (fin) return { que: 'tarea_hecha', resto: fin[1]!, fecha: null, hora: null, sinTurno: false, vaga: false };
  for (const re of HECHA) { const h = re.exec(`${s} `); if (h) return { que: 'tarea_hecha', resto: s.slice(h[0].length), fecha: null, hora: null, sinTurno: false, vaga: false }; }
  const mueve = MOVER.exec(s);
  if (mueve) return { que: 'tarea_mover', ...sacarCuando(saltar(t, palabras(mueve[0])), ahora) };
  if (/^(?:confirmala|confirmarla)$/.test(s)) return { que: 'cita_confirmar', proxima: false, este: true, resto: '', fecha: null, hora: null, sinTurno: false, vaga: false };
  const conf = CONFIRMAR.exec(s), lleg = conf ? null : LLEGADA.exec(s), cita = conf ?? lleg;
  // «Confirma la cita de las 10»: aquí «de las 10» es la hora
  if (cita) return { que: conf ? 'cita_confirmar' : 'cita_llegada', proxima: !!conf?.[1], ...cuandoCita(saltar(t, palabras(cita[0])), ahora) };
  return leerOrdenCita(s, t, /(?:puedes|podrias|quiero|necesito) $/.test(cortes), ahora);
}
