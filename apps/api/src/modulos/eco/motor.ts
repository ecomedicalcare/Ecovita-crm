import type { AccionEco, PermisoPedido } from '@ecovita/shared';
import type { Quien } from '../agenda/comun';
import type { Periodo } from './fechas';
import { sacarFecha } from './fechas';
import { RAICES_CONOCIDAS, canonica, normalizar, palabrasDe, parecidas, raiz } from './texto';

/**
 * eco-1 · El buscador de Eco. Compara las palabras de la pregunta con las frases de cada tema: pesa más la palabra que
 * sale en pocos temas («cierre») que la que sale en muchos («cita»), perdona errores de tecleo y, si dos temas quedan
 * parejos, no adivina: ofrece las opciones. Sin modelo de IA y sin gastar nada.
 */
export interface Tema {
  id: string;
  /** Clave del módulo en el menú; «general» = de todo el sistema. */
  modulo: string;
  titulo: string;
  /** Sin él (o sin alguno de la lista) se contesta «no tienes permiso», nunca el contenido. */
  /** Roles que pueden aunque no tengan el permiso (la misma excepción de su acción en la API). */
  roles?: readonly string[];
  permiso?: PermisoPedido | readonly PermisoPedido[];
  /** Lo que en su pantalla solo hace el superadministrador (usuarios, registrar empresas…). */
  soloSuper?: boolean;
  /** Da una cifra o un dato del centro: además del permiso del módulo pide este, de «Asistente IA» en Usuarios (Carlos, 25-dic-2026). */
  cifra?: PermisoCifra;
  frases: readonly string[];
  texto: string;
  pasos?: readonly string[];
  acciones?: readonly AccionEco[];
  relacionadas?: readonly string[];
  /** Consulta de solo lectura: contesta con una cifra del momento. */
  dato?: (q: Quien, p: Periodo | null, mias: boolean) => Promise<string>;
  /** La respuesta nombra a un paciente: se ve en la pantalla, pero nunca se lee en voz alta. */
  reservado?: boolean;
  /** Cuánto pesa frente a los demás (los «dónde está…» automáticos pesan menos que una explicación). */
  peso?: number;
  /** Solo cuenta si la persona escribió algo así: «recorrido» no compite con quien solo nombra el módulo. */
  exige?: RegExp;
  /** Palabras sueltas que llevan a él (las del menú). */
  sueltas?: readonly string[];
}
export type PermisoCifra = 'puede_eco_finanzas' | 'puede_eco_agenda';
export interface Punto { tema: Tema; puntos: number }
export interface Indice { temas: readonly Tema[]; frases: { tema: Tema; palabras: string[]; literal: string[]; peso: number }[]; pesoDe: (p: string) => number; vocabulario: Set<string> }

const PESO_FECHA = 0.6, PESO_DESCONOCIDA = 3.2, PESO_LITERAL = 0.15;
/** «Crear, registrar…» y «cuántos» acompañan a todo: por sí solas no dicen de qué se habla. */
const GENERICAS = new Set(['nuevo', 'cuanto'].map(raiz));
/** «¿Cómo hago una receta?» pide el paso a paso, no solo abrir el módulo. */
const PIDE_HACER = /\b(hacer|hago|haces|hacen)\b/, PESO_ABRIR = 0.9;
/** Las palabras tal como se dicen (con «sin», «por», «no»…): separa «facturas por cobrar» de «cobrar una factura». */
const RELLENO = new Set('el la los las un una unos unas de del al a me le se lo que como mi'.split(' '));
const literales = (t: string) => [...new Set(t.replace(/\b(hago|haces?|hacen|hacerle)\b/g, 'hacer').split(' ').filter((p) => p && !RELLENO.has(p)).map(raiz))];
const partes = (frase: string) => { const t = sacarFecha(normalizar(frase), '2026-01-07').texto; return { palabras: palabrasDe(t), literal: literales(t) }; };

/** Prepara la guía (una vez) con las frases enseñadas por el superadministrador: `extra` = [id del tema, frase]. */
export function indexar(temas: readonly Tema[], extra: readonly (readonly [string, string])[] = []): Indice {
  const porId = new Map(temas.map((t) => [t.id, t]));
  const frases = [
    ...temas.flatMap((tema) => tema.frases.map((f) => ({ tema, ...partes(f), peso: tema.peso ?? 1 }))),
    // Las palabras sueltas del menú orientan, pero pesan menos que un nombre o una explicación
    ...temas.flatMap((tema) => (tema.sueltas ?? []).map((f) => ({ tema, ...partes(f), peso: 0.72 }))),
    ...extra.flatMap(([id, f]) => { const tema = porId.get(id); return tema ? [{ tema, ...partes(f), peso: 1 }] : []; }),
  ].filter((f) => f.palabras.length > 0);
  const en = new Map<string, Set<string>>();
  for (const f of frases) for (const p of f.palabras) (en.get(p) ?? en.set(p, new Set()).get(p)!).add(f.tema.id);
  const pesoDe = (p: string) => (p === '#fecha' ? PESO_FECHA : GENERICAS.has(p) ? 1.2 : en.has(p) ? Math.log(1 + temas.length / en.get(p)!.size) : PESO_DESCONOCIDA);
  return { temas, frases, pesoDe, vocabulario: new Set(en.keys()) };
}

/** Corrige lo mal escrito contra las palabras de la guía; si hay dos candidatas, la deja como está. */
function corregir(p: string, ix: Indice): string {
  if (ix.vocabulario.has(p) || p.startsWith('#') || p.length < 5 || RAICES_CONOCIDAS.has(p)) return p;
  const c = new Set([...ix.vocabulario, ...RAICES_CONOCIDAS].filter((v) => v.length >= 5 && parecidas(p, v)).map((v) => canonica(raiz(v))));
  return c.size === 1 ? [...c][0]! : p;
}

export interface Lectura { hacer: boolean; palabras: string[]; literal: string[]; periodo: Periodo | null; /** Trae una fecha que no se pudo leer. */ dudosa: boolean; /** «Mis citas», «tengo». */ mias: boolean }
export function leer(texto: string, ix: Indice, hoy: string): Lectura {
  const norm = normalizar(texto), { texto: t, periodo, dudosa } = sacarFecha(norm, hoy);
  return { hacer: PIDE_HACER.test(norm), palabras: [...new Set(palabrasDe(t).map((p) => corregir(p, ix)))], literal: literales(t), periodo, dudosa, mias: /\b(mis?|mias?|tengo|me toca)\b/.test(norm) };
}

/** Temas de mayor a menor parecido (0 a 1). El módulo abierto desempata, sin pasar por encima de un parecido mejor. */
export function puntuar(l: Lectura, ix: Indice, modulo: string | null = null): Punto[] {
  const total = l.palabras.reduce((s, p) => s + ix.pesoDe(p), 0);
  if (!total) return [];
  const mejor = new Map<string, Punto>(), dicho = l.literal.join(' ');
  for (const f of ix.frases) {
    if (f.tema.exige && !f.tema.exige.test(dicho)) continue;
    const comun = f.palabras.filter((p) => l.palabras.includes(p)).reduce((s, p) => s + ix.pesoDe(p), 0);
    // Coincidir solo en la fecha no dice nada
    if (comun <= PESO_FECHA) continue;
    const largo = f.palabras.reduce((s, p) => s + ix.pesoDe(p), 0);
    const iguales = f.literal.filter((p) => l.literal.includes(p)).length / Math.max(1, (f.literal.length + l.literal.length) / 2);
    const puntos = ((1 - PESO_LITERAL) * ((2 * comun) / (total + largo)) + PESO_LITERAL * iguales) * f.peso * (l.hacer && f.tema.id.startsWith('modulo.') ? PESO_ABRIR : 1) + (modulo && f.tema.modulo === modulo ? 0.06 : 0);
    if (puntos > (mejor.get(f.tema.id)?.puntos ?? 0)) mejor.set(f.tema.id, { tema: f.tema, puntos });
  }
  return [...mejor.values()].sort((a, b) => b.puntos - a.puntos);
}

export type Decision = { tipo: 'respuesta'; tema: Tema } | { tipo: 'opciones'; temas: Tema[] } | { tipo: 'no_entendida' };
/** Contesta si el mejor se parece bastante y le saca ventaja al segundo; si no, pregunta cuál o dice que no lo sabe. `ir`: pidió abrir una pantalla, no hacer algo en ella. */
export function decidir(r: readonly Punto[], puede: (t: Tema) => boolean = () => true, ir = false): Decision {
  const [a, b] = r;
  if (!a || a.puntos < 0.42) return { tipo: 'no_entendida' };
  const ventaja = a.puntos - (b?.puntos ?? 0);
  if ((a.puntos >= 0.9 && ventaja > 0) || (a.puntos >= 0.62 && ventaja >= 0.04) || (a.puntos >= 0.5 && ventaja >= 0.14)) return { tipo: 'respuesta', tema: a.tema };
  // eco-17 · «Abrir X» y algo que se hace en X no son una duda: se contesta lo que se hace
  if (a.puntos >= 0.62 && b && a.tema.modulo === b.tema.modulo && (a.tema.id.startsWith('modulo.') || b.tema.id.startsWith('modulo.'))) {
    const [mod, hace] = a.tema.id.startsWith('modulo.') ? [a.tema, b.tema] : [b.tema, a.tema];
    return { tipo: 'respuesta', tema: (ir || !puede(hace)) && puede(mod) ? mod : hace };
  }
  const cerca = r.filter((x) => x.puntos >= Math.max(0.36, a.puntos * 0.72)).slice(0, 4);
  return { tipo: 'opciones', temas: cerca.map((x) => x.tema) };
}
