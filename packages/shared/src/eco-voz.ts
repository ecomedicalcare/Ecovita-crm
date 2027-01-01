import { z } from 'zod';
import { CLAVES_FRASE } from './eco-dichos.js';
import { PRONUNCIACION, type Pronunciacion } from './eco-habla.js';
import { SITIOS_DE_FABRICA, type SitiosEco } from './eco-globo.js';
import { ASPECTO_DE_FABRICA, esferaDe, type EsferaEco } from './eco-esfera.js';
import { CLAVES_RECORRIDO } from './eco.js';

/**
 * eco-9 (Carlos, 26-dic-2026) · El nombre, la personalidad y la voz de Eco. Tres voces: ElevenLabs (de pago, con tope), la
 * gratuita (Kokoro o Supertonic, corre en el equipo de cada quien) y la que ya trae el equipo. Si la elegida falla, sigue la próxima.
 */
export const MOTORES_VOZ = ['elevenlabs', 'gratis', 'equipo'] as const;
export type MotorVoz = (typeof MOTORES_VOZ)[number];

/**
 * Las voces gratuitas: Kokoro (Apache 2.0) y Supertonic 3 (OpenRAIL-M). `n` es su lugar en el archivo de voces del modelo. Los
 * modelos y las grabaciones los sirve Ecognia (tools/copiar-voz.mjs y tools/grabar-voz.mjs): nada sale a otro sitio.
 */
export const VOCES_GRATIS = [
  { id: 'ef_dora', nombre: 'Dora', genero: 'f', modelo: 'kokoro', n: 0 }, { id: 'em_alex', nombre: 'Alex', genero: 'm', modelo: 'kokoro', n: 1 }, { id: 'em_santa', nombre: 'Santa', genero: 'm', modelo: 'kokoro', n: 2 },
  { id: 'st_m1', nombre: 'Mujer 1', genero: 'f', modelo: 'supertonic', n: 0 }, { id: 'st_m2', nombre: 'Mujer 2', genero: 'f', modelo: 'supertonic', n: 1 }, { id: 'st_m3', nombre: 'Mujer 3', genero: 'f', modelo: 'supertonic', n: 2 },
  { id: 'st_m4', nombre: 'Mujer 4', genero: 'f', modelo: 'supertonic', n: 3 }, { id: 'st_m5', nombre: 'Mujer 5', genero: 'f', modelo: 'supertonic', n: 4 }, { id: 'st_h1', nombre: 'Hombre 1', genero: 'm', modelo: 'supertonic', n: 5 },
  { id: 'st_h2', nombre: 'Hombre 2', genero: 'm', modelo: 'supertonic', n: 6 }, { id: 'st_h3', nombre: 'Hombre 3', genero: 'm', modelo: 'supertonic', n: 7 }, { id: 'st_h4', nombre: 'Hombre 4', genero: 'm', modelo: 'supertonic', n: 8 },
  { id: 'st_h5', nombre: 'Hombre 5', genero: 'm', modelo: 'supertonic', n: 9 },
] as const;
export type VozGratis = (typeof VOCES_GRATIS)[number]['id'];
export type ModeloGratis = (typeof VOCES_GRATIS)[number]['modelo'];
export const MODELOS_GRATIS: Readonly<Record<ModeloGratis, string>> = { kokoro: 'Kokoro', supertonic: 'Supertonic 3' };
const IDS_GRATIS = VOCES_GRATIS.map((v) => v.id) as [VozGratis, ...VozGratis[]];

export const PERSONAJES = ['eco', 'aura', 'nova', 'atlas', 'vita', 'propia'] as const;
export type PersonajeEco = (typeof PERSONAJES)[number];
export interface DefPersonaje { nombre: string; tono: string; genero: 'f' | 'm'; gratis: VozGratis; velocidad: number }
/** Al elegir una personalidad se ponen su nombre, su voz y su ritmo; cada cosa se puede cambiar después. */
export const PERSONALIDADES: Readonly<Record<PersonajeEco, DefPersonaje>> = {
  eco: { nombre: 'Eco', tono: 'Serena', genero: 'm', gratis: 'em_alex', velocidad: 1 },
  aura: { nombre: 'Aura', tono: 'Cálida', genero: 'f', gratis: 'ef_dora', velocidad: 1 },
  nova: { nombre: 'Nova', tono: 'Enérgica', genero: 'f', gratis: 'st_m4', velocidad: 1.1 },
  atlas: { nombre: 'Atlas', tono: 'Grave', genero: 'm', gratis: 'st_h2', velocidad: 0.95 },
  vita: { nombre: 'Vita', tono: 'Amable', genero: 'f', gratis: 'st_m3', velocidad: 0.95 },
  propia: { nombre: '', tono: 'A tu manera', genero: 'f', gratis: 'ef_dora', velocidad: 1 },
};

export const ECO_VOZ = { nombre: 20, velocidad: { min: 0.8, max: 1.3 }, tope: { min: 0, max: 2_000_000, def: 30_000 }, texto: 600 } as const;
/** El micrófono (Carlos, 1-ene-2027): lo que entiende ElevenLabs, a US$0.20 la hora (elevenlabs.io/pricing/api). El audio va a 16 kHz, mono y 16 bits. */
export const ECO_OIDO = { modelo: 'scribe_v3', usdMinuto: 0.2 / 60, hz: 16_000, segundos: 30, tope: { max: 60_000, def: 300 } } as const;
export interface LoOido { texto: string }
/** Dólares por cada mil letras (elevenlabs.io/pricing/api, 26-dic-2026). El primero es el de fábrica: el más barato y rápido. */
export const MODELOS_ELEVEN = [
  { id: 'eleven_flash_v2_5', nombre: 'Flash v2.5', nota: 'Rápido y económico', usd: 0.04 },
  { id: 'eleven_v4_turbo', nombre: 'v4 Turbo', nota: 'Más expresivo, mismo precio', usd: 0.04 },
  { id: 'eleven_multilingual_v2', nombre: 'Multilingual v2', nota: 'Estable y natural', usd: 0.08 },
  { id: 'eleven_v4', nombre: 'v4', nota: 'El más expresivo', usd: 0.08 },
] as const;
type ModeloEleven = (typeof MODELOS_ELEVEN)[number]['id'];

const nombreEco = z.string().trim().min(2, 'Escribe un nombre de al menos 2 letras.').max(ECO_VOZ.nombre, `El nombre lleva como mucho ${ECO_VOZ.nombre} letras.`)
  .regex(/^\p{L}[\p{L} '’-]*$/u, 'Usa solo letras en el nombre.');
const pronunciacion = z.object({ escrito: z.string().trim().min(1, 'Escribe la palabra.').max(30), dicho: z.string().trim().min(1, 'Escribe cómo se dice.').max(60) });

export const ajustesVozSchema = z.object({
  personaje: z.enum(PERSONAJES),
  nombre: nombreEco,
  motor: z.enum(MOTORES_VOZ),
  gratis: z.enum(IDS_GRATIS),
  velocidad: z.number().min(ECO_VOZ.velocidad.min).max(ECO_VOZ.velocidad.max),
  /** La voz de ElevenLabs de cada personalidad. */
  eleven: z.partialRecord(z.enum(PERSONAJES), z.object({ id: z.string().regex(/^[A-Za-z0-9]{10,40}$/, 'Elige una voz de la lista.'), nombre: z.string().max(80) })),
  modelo: z.enum(MODELOS_ELEVEN.map((m) => m.id) as [ModeloEleven, ...ModeloEleven[]]),
  /** Letras al mes que puede leer ElevenLabs. */
  tope: z.number().int().min(ECO_VOZ.tope.min).max(ECO_VOZ.tope.max),
  /** Dejar que ElevenLabs lea los montos en pesos. */
  montos: z.boolean(),
  pronunciacion: z.array(pronunciacion).max(40),
  /** eco-13 · Se le puede hablar con el micrófono. */
  oido: z.boolean(),
  /** Quién convierte en texto lo que se dice: ElevenLabs (sin clave o si falla, el navegador) o siempre el navegador, sin costo. */
  oido_motor: z.enum(['elevenlabs', 'gratis']),
  /** Minutos al mes que puede oír ElevenLabs. */
  oido_tope: z.number().int().min(0).max(ECO_OIDO.tope.max),
});
export type AjustesVozEco = z.infer<typeof ajustesVozSchema>;
export const VOZ_DE_FABRICA: AjustesVozEco = {
  personaje: 'eco', nombre: 'Eco', motor: 'gratis', gratis: 'em_alex', velocidad: 1, eleven: {}, modelo: 'eleven_flash_v2_5', tope: ECO_VOZ.tope.def, montos: false,
  pronunciacion: PRONUNCIACION.map((p) => ({ ...p })), oido: true, oido_motor: 'elevenlabs', oido_tope: ECO_OIDO.tope.def,
};

/** Lo que guarda la pantalla: `clave` vacía = no cambiarla; `quitar_clave` la borra. */
export const guardarVozSchema = ajustesVozSchema.extend({ clave: z.string().trim().max(200).default(''), quitar_clave: z.boolean().default(false) });
export type GuardarVozEco = z.input<typeof guardarVozSchema>;

export interface VozEleven { id: string; nombre: string; genero: 'f' | 'm' | null; detalle: string }
export interface PanelVozEco {
  ajustes: AjustesVozEco;
  con_clave: boolean;
  /** Letras leídas por ElevenLabs este mes y lecturas que salieron del audio ya guardado. */
  uso: { letras: number; repetidas: number };
  /** Minutos que oyó ElevenLabs este mes y, si la última vez falló, el código de por qué. */
  oido: { minutos: number; falla: string | null };
}

/** Lo que cada pantalla necesita saber de Eco. Nada secreto: lo recibe cualquiera con sesión. */
export interface IdentidadEco { nombre: string; motor: MotorVoz; gratis: VozGratis; velocidad: number; pronunciacion: Pronunciacion[]; /** Cambia si ElevenLabs sonaría distinto: lo ya oído deja de servir. */ serie: string; /** eco-10 · Dónde vive su esfera en cada equipo. */ sitio: SitiosEco; /** eco-12 · Cómo se ve. */ esfera: EsferaEco; /** Esta persona la silenció. */ callada: boolean; /** La clínica deja que cada quien ajuste lo suyo. */ personal: boolean; /** eco-13 · Se le puede hablar con el micrófono. */ oido: boolean; /** Lo que dice lo entiende ElevenLabs; si no, el dictado del navegador. */ oido_nube: boolean }
export const IDENTIDAD_DE_FABRICA: IdentidadEco = { nombre: 'Eco', motor: 'gratis', gratis: 'em_alex', velocidad: 1, pronunciacion: VOZ_DE_FABRICA.pronunciacion, serie: '', sitio: SITIOS_DE_FABRICA, esfera: esferaDe(ASPECTO_DE_FABRICA.esfera, 'eco'), callada: false, personal: true, oido: true, oido_nube: false };

/**
 * Pone el nombre elegido donde los textos propios de Ecognia dicen «Eco». Solo para textos escritos por nosotros: en los datos
 * de la clínica «Eco» puede ser una ecografía o el nombre de alguien.
 */
export const conNombre = (texto: string, nombre: string): string => (nombre === 'Eco' ? texto : texto.replace(/(?<!\p{L})Eco(?!\p{L})/gu, () => nombre));

/** Lo que se le puede pedir a ElevenLabs: un paso de un recorrido, una frase de memoria (eco-15) o un texto que la propia API firmó. Nunca un texto libre. */
export const pedirVozSchema = z.union([
  z.object({ recorrido: z.enum(CLAVES_RECORRIDO), paso: z.union([z.number().int().min(0).max(60), z.enum(['intro', 'fin'])]) }),
  z.object({ frase: z.enum(CLAVES_FRASE) }),
  z.object({ texto: z.string().min(1).max(4000), firma: z.string().min(10).max(80) }),
]);
export type PedirVozEco = z.infer<typeof pedirVozSchema>;
/** La clave recién pegada sirve para ver las voces y probarlas antes de guardar; sin ella, vale la guardada. */
const clavePegada = z.string().trim().max(200).default('');
export const verVocesSchema = z.object({ clave: clavePegada });
export const probarVozSchema = z.object({ clave: clavePegada, voz: z.string().regex(/^[A-Za-z0-9]{10,40}$/, 'Elige una voz de la lista.'), modelo: ajustesVozSchema.shape.modelo, nombre: nombreEco });
export type ProbarVozEco = z.input<typeof probarVozSchema>;

/** La frase de «Probar voz»: una sola, para poder tenerla grabada con cada personalidad. */
export const fraseDePrueba = (nombre: string): string => `Hola, soy ${nombre}. Estoy aquí para ayudarte con la agenda, los pacientes y lo que necesites.`;
