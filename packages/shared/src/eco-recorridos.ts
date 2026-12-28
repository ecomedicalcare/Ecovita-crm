import { z } from 'zod';
import { CLAVES_RECORRIDO, tieneRecorrido, type ClaveRecorrido } from './eco.js';
import { PUBLICOS_GLOBO, type PublicoGlobo } from './eco-globo.js';
import { PASOS_RECORRIDO } from './recorridos/index.js';

/**
 * eco-11 (Carlos, 26-dic-2026) · Quién terminó cada recorrido, cuáles son obligatorios para cada rol, y los textos y recorridos
 * que cada clínica cambia o apaga sin tocar el sistema.
 */
export const PARA_RECORRIDO = ['todos', ...PUBLICOS_GLOBO] as const;
export type ParaRecorrido = (typeof PARA_RECORRIDO)[number];
/** Tope de cada explicación: cabe en la tarjeta del celular y en la voz. */
export const TEXTO_RECORRIDO = 300;

const clave = z.enum(CLAVES_RECORRIDO);
/** Las explicaciones cambiadas: `intro` o el título del paso. Por título y no por lugar, para que no se corran si se agrega un paso. */
export type TextosRecorrido = Record<string, string>;
export const lugaresDe = (k: ClaveRecorrido): string[] => ['intro', ...PASOS_RECORRIDO[k].map((p) => p[1])];

export interface AjustesRecorridos {
  /** Eco se presenta una vez a cada persona y le ofrece conocer Ecognia. */
  bienvenida: boolean;
  /** El globito ofrece recorridos que la persona no ha visto. */
  sugerir: boolean;
  apagados: ClaveRecorrido[];
  obligatorios: Partial<Record<ClaveRecorrido, ParaRecorrido[]>>;
  textos: Partial<Record<ClaveRecorrido, TextosRecorrido>>;
}
export const RECORRIDOS_DE_FABRICA: AjustesRecorridos = { bienvenida: true, sugerir: true, apagados: [], obligatorios: {}, textos: {} };
export const generalRecorridosSchema = z.object({ bienvenida: z.boolean(), sugerir: z.boolean() });
export type GeneralRecorridos = z.infer<typeof generalRecorridosSchema>;
export const ajustarRecorridoSchema = z.object({
  clave,
  encendido: z.boolean(),
  obligatorio: z.array(z.enum(PARA_RECORRIDO)).max(PARA_RECORRIDO.length),
  textos: z.record(z.string().max(120), z.string().trim().max(TEXTO_RECORRIDO, `Cada explicación lleva como mucho ${TEXTO_RECORRIDO} letras.`)),
}).superRefine((a, c) => {
  const lugares = lugaresDe(a.clave);
  for (const k of Object.keys(a.textos)) if (!lugares.includes(k)) c.addIssue({ code: 'custom', path: ['textos', k], message: 'Ese paso ya no existe. Vuelve a abrir el recorrido.' });
});
export type AjustarRecorrido = z.infer<typeof ajustarRecorridoSchema>;

/** Lo guardado puede ser de una versión anterior: se queda solo lo que todavía existe. */
export function sanearRecorridos(x: unknown): AjustesRecorridos {
  const o = (x && typeof x === 'object' ? x : {}) as Partial<Record<keyof AjustesRecorridos, unknown>>, f = RECORRIDOS_DE_FABRICA;
  const si = (k: 'bienvenida' | 'sugerir') => (typeof o[k] === 'boolean' ? o[k] : f[k]);
  const pares = (v: unknown) => Object.entries(v && typeof v === 'object' ? v : {}).filter((p): p is [ClaveRecorrido, unknown] => tieneRecorrido(p[0]));
  const obligatorios: AjustesRecorridos['obligatorios'] = {}, textos: AjustesRecorridos['textos'] = {};
  for (const [k, v] of pares(o.obligatorios)) { const l = PARA_RECORRIDO.filter((p) => Array.isArray(v) && v.includes(p)); if (l.length) obligatorios[k] = l; }
  for (const [k, v] of pares(o.textos)) {
    const l = Object.entries(v && typeof v === 'object' ? v : {}).filter((t): t is [string, string] => typeof t[1] === 'string' && !!t[1].trim() && lugaresDe(k).includes(t[0]));
    if (l.length) textos[k] = Object.fromEntries(l);
  }
  return { bienvenida: si('bienvenida'), sugerir: si('sugerir'), apagados: CLAVES_RECORRIDO.filter((k) => Array.isArray(o.apagados) && o.apagados.includes(k)), obligatorios, textos };
}
export const leToca = (para: readonly ParaRecorrido[] | undefined, suyos: ReadonlySet<PublicoGlobo>) => !!para?.some((p) => p === 'todos' || suyos.has(p));

// ── Lo de cada persona ──
export interface MisRecorridos {
  hechos: ClaveRecorrido[];
  /** Los obligatorios que le faltan. */
  pendientes: ClaveRecorrido[];
  apagados: ClaveRecorrido[];
  textos: AjustesRecorridos['textos'];
}
const lugar = z.number().int().min(0).max(60);
/** Cuántas partes lleva vistas (o que terminó), si le sirvió, o lo que ya había terminado en este equipo antes de contarse aquí. */
export const anotarRecorridoSchema = z.union([
  z.object({ clave, paso: lugar, total: lugar.min(1), fin: z.boolean() }),
  z.object({ clave, sirvio: z.boolean() }),
  z.object({ de_equipo: z.array(z.string().max(40)).max(CLAVES_RECORRIDO.length) }),
]);
export type AnotarRecorrido = z.infer<typeof anotarRecorridoSchema>;

// ── Configuraciones › Inteligencia › Asistente IA › Recorridos (solo superadministrador) ──
export interface RecorridoDePersona {
  clave: ClaveRecorrido;
  estado: 'terminado' | 'a_medias' | 'sin_ver';
  obligatorio: boolean;
  fecha: string | null;
  /** Cuántas partes vio, de cuántas. */
  paso: number;
  total: number;
  sirvio: boolean | null;
  /** Lo había terminado en su equipo antes de que se contara aquí: la fecha es la del día en que se sumó. */
  de_equipo: boolean;
}
export interface PersonaRecorridos { id: number; nombre: string; publico: PublicoGlobo | null; ultima: string | null; recorridos: RecorridoDePersona[] }
/** eco-15 · A quién no le sirvió un recorrido: sale en la campanita del superadministrador hasta que abre la pestaña Recorridos. */
export interface AvisoRecorrido { id: string; nombre: string; recorrido: string; en: string }
export interface PanelRecorridos { ajustes: AjustesRecorridos; /** El globito está en «Nunca»: ahí no se recuerdan los obligatorios. */ sinGlobo: boolean; personas: PersonaRecorridos[] }

export function cuentaDe(p: Pick<PersonaRecorridos, 'recorridos'>) {
  const l = p.recorridos, hechos = l.filter((r) => r.estado === 'terminado').length, ob = l.filter((r) => r.obligatorio);
  return { tocan: l.length, hechos, pct: l.length ? Math.round((hechos / l.length) * 100) : 0, obligatorios: ob.length, faltan: ob.filter((r) => r.estado !== 'terminado').length,
    sirvio: l.filter((r) => r.sirvio === true).length, no_sirvio: l.filter((r) => r.sirvio === false).length };
}
