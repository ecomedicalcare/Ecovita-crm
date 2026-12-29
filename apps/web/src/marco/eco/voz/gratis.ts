import { huellaDicho, partirFrases, type VozGratis } from '@ecovita/shared';
import { sonar } from './audio';
import type { Encargo, Entrega } from './trabajador';

/**
 * eco-9 · La voz gratuita. Primero busca la frase entre las grabadas (los recorridos): suena al instante y también en el
 * celular. Lo que cambia cada día (cifras, respuestas) lo hace el propio equipo, frase por frase; si es lento o es un celular,
 * se deja para la voz que ya trae.
 */
const PRIMERA_MS = 4000, SIN_OTRA_MS = 60_000, LENTO = 1.6;
interface Indice { voces: string[]; dichos: string[] }
let indice: Promise<{ voces: Set<string>; dichos: Set<string> }> | null = null;
const grabadas = () => (indice ??= fetch('/dichos/indice.json').then((r) => { if (!r.ok) throw new Error('sin grabaciones'); return r.json() as Promise<Indice>; })
  .then((d) => ({ voces: new Set(d.voces), dichos: new Set(d.dichos) })).catch(() => { indice = null; return { voces: new Set<string>(), dichos: new Set<string>() }; }));

let obrero: Worker | null = null, siguiente = 0, listo = '', demora = 0;
const esperan = new Map<number, (e: Entrega) => void>();
const caida = () => { esperan.forEach((f, id) => f({ id, error: 'se detuvo' })); esperan.clear(); obrero?.terminate(); obrero = null; listo = ''; };
function encargar(voz: VozGratis, frase: string | null): Promise<Entrega> {
  if (!obrero) {
    obrero = new Worker(new URL('./trabajador.ts', import.meta.url), { type: 'module', name: 'voz-de-eco' });
    obrero.onmessage = ({ data }: MessageEvent<Entrega>) => { esperan.get(data.id)?.(data); esperan.delete(data.id); };
    obrero.onerror = caida;
  }
  const id = ++siguiente;
  return new Promise((r) => { esperan.set(id, r); obrero!.postMessage({ id, voz, frase } satisfies Encargo); });
}
/** Lo que ya no se va a oír no se hace. */
export function olvidar() {
  obrero?.postMessage({ olvidar: true } satisfies Encargo);
}

/** Una computadora con memoria: en un celular el modelo tarda y gasta batería. */
export const puedeEnVivo = () => typeof Worker !== 'undefined' && typeof WebAssembly !== 'undefined' && matchMedia('(pointer: fine)').matches
  && ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) >= 4 && (navigator.hardwareConcurrency || 4) >= 4;

/** eco-19 · Este equipo hace la voz elegida a buen paso: entonces se espera por ella y no se cambia a la del equipo. */
export const rinde = () => puedeEnVivo() && demora <= LENTO;

/** Deja el modelo listo por adelantado. Mientras baja, Eco habla con la voz del equipo. */
export async function calentar(voz: VozGratis) {
  if (!puedeEnVivo() || listo === voz || demora > LENTO) return;
  const r = await encargar(voz, null);
  if (!r.error) listo = voz;
}

interface Opciones { voz: VozGratis; velocidad: number; vigente: () => boolean; /** No hay otra voz después: vale la pena esperar. */ unica: boolean; /** Está haciendo la voz y todavía no suena. */ preparando?: (si: boolean) => void }
/** `texto` ya viene como se dice. Devuelve si lo leyó; `false` = que siga la próxima voz. */
export async function leerGratis(texto: string, { voz, velocidad, vigente, unica, preparando }: Opciones): Promise<boolean> {
  const g = await grabadas(), h = huellaDicho(texto);
  if (!vigente()) return true;
  if (g.voces.has(voz) && g.dichos.has(h) && (await sonar(`/dichos/${voz}/${h}.mp3`, velocidad))) return true;
  if (!vigente()) return true;
  if (!puedeEnVivo() || (demora > LENTO && !unica)) return false;
  if (listo !== voz && !unica) { void calentar(voz); return false; }

  const frases = partirFrases(texto), largo = Math.max(1, frases.join('').length), antes = (i: number) => frases.slice(0, i).join('').length / largo, hacer = (i: number) => (frases[i] ? encargar(voz, frases[i]) : null);
  const tope = new Promise<Entrega>((r) => setTimeout(() => r({ id: 0, error: 'tarda' }), unica ? SIN_OTRA_MS : PRIMERA_MS));
  preparando?.(true);
  let va = hacer(0);
  for (let i = 0; va; i++) {
    const sigue: Promise<Entrega> | null = hacer(i + 1), e: Entrega = await (i ? va : Promise.race([va, tope]));
    if (!i) preparando?.(false);
    if (!vigente()) return true;
    if (!e.wav) { olvidar(); return i > 0; }
    listo = voz;
    demora = e.ms! / 1000 / e.segundos!;
    if (!(await sonar(new Blob([e.wav], { type: 'audio/wav' }), velocidad, [antes(i), antes(i + 1)]))) { olvidar(); return i > 0; }
    if (!vigente()) return true;
    va = sigue;
  }
  return true;
}
