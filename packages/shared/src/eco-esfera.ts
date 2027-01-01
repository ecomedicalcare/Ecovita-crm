import { z } from 'zod';
import { EQUIPOS_ECO, PUBLICOS_GLOBO, SITIOS_ECO, type EquipoEco, type PublicoGlobo, type SitioEco, type SitiosEco } from './eco-globo.js';
import type { PersonajeEco } from './eco-voz.js';

/**
 * eco-12 (Carlos, 26-dic-2026) · Cómo se ve la esfera de Eco, cuándo saluda y lo que cada persona cambia para sí misma. Aquí solo
 * van los nombres de los colores: sus tonos están en apps/web/src/estilos/tokens-eco-esfera.css, probados en claro y en oscuro.
 */
export const COLORES_ESFERA = ['ecognia', 'cielo', 'esmeralda', 'ambar', 'coral', 'rosa', 'violeta', 'plata'] as const;
export type ColorEsfera = (typeof COLORES_ESFERA)[number];
export const NOMBRE_COLOR: Readonly<Record<ColorEsfera, string>> = { ecognia: 'Ecognia', cielo: 'Cielo', esmeralda: 'Esmeralda', ambar: 'Ámbar', coral: 'Coral', rosa: 'Rosa', violeta: 'Violeta', plata: 'Plata' };
const DE_PERSONAJE: Readonly<Record<PersonajeEco, ColorEsfera>> = { eco: 'ecognia', aura: 'rosa', nova: 'ambar', atlas: 'cielo', vita: 'esmeralda', propia: 'violeta' };

export const ESTILOS_ESFERA = ['red', 'ondas', 'anillos'] as const;
export type EstiloEsfera = (typeof ESTILOS_ESFERA)[number];
export const TAMANOS_ESFERA = ['chica', 'mediana', 'grande'] as const;
export type TamanoEsfera = (typeof TAMANOS_ESFERA)[number];
export const ECO_ESFERA = { brillo: { min: 0.5, max: 1.5 }, movimiento: { min: 0, max: 2 } } as const;

const esferaSchema = z.object({
  /** `personalidad` = el de la elegida en «Voz y nombre». */
  color: z.enum(['personalidad', ...COLORES_ESFERA]),
  estilo: z.enum(ESTILOS_ESFERA),
  tamano: z.enum(TAMANOS_ESFERA),
  brillo: z.number().min(ECO_ESFERA.brillo.min).max(ECO_ESFERA.brillo.max),
  /** 0 = quieta, 1 = la de fábrica. El equipo que pide menos movimiento manda siempre. */
  movimiento: z.number().min(ECO_ESFERA.movimiento.min).max(ECO_ESFERA.movimiento.max),
});
export type AjustesEsfera = z.infer<typeof esferaSchema>;
/** La que recibe cada pantalla, con el color ya resuelto. */
export type EsferaEco = Omit<AjustesEsfera, 'color'> & { color: ColorEsfera };
export const esferaDe = (a: AjustesEsfera, p: PersonajeEco): EsferaEco => ({ ...a, color: a.color === 'personalidad' ? DE_PERSONAJE[p] : a.color });

const hora = (min: number, max: number) => z.number().int().min(min).max(max);
const saludoSchema = z.object({
  /** «Así va tu día», al entrar. */
  dia: z.boolean(),
  /** Entre qué horas de RD: desde las 8 (8) hasta las 12 (12), sin incluirla; 24 = medianoche. */
  desde: hora(0, 23),
  hasta: hora(1, 24),
  /** «Antes de terminar el día», si queda algo por atender. */
  cierre: z.boolean(),
  hora_cierre: hora(12, 22),
  /** 0 = domingo. */
  dias: z.array(hora(0, 6)).max(7).transform((d) => [...new Set(d)].sort()),
  /** Vacío = a todos. */
  publico: z.array(z.enum(PUBLICOS_GLOBO)).max(PUBLICOS_GLOBO.length),
}).superRefine((s, c) => {
  if (s.dia && s.hasta <= s.desde) c.addIssue({ code: 'custom', path: ['hasta'], message: 'Termina antes de empezar. Revisa las horas.' });
  if ((s.dia || s.cierre) && !s.dias.length) c.addIssue({ code: 'custom', path: ['dias'], message: 'Marca al menos un día.' });
});
export type AjustesSaludo = z.infer<typeof saludoSchema>;

export const ajustesAspectoSchema = z.object({ esfera: esferaSchema, saludo: saludoSchema, /** Cada quien puede cambiar lo suyo. */ personal: z.boolean() });
export type AjustesAspecto = z.infer<typeof ajustesAspectoSchema>;
export const ASPECTO_DE_FABRICA: AjustesAspecto = {
  esfera: { color: 'personalidad', estilo: 'red', tamano: 'mediana', brillo: 1, movimiento: 1 },
  saludo: { dia: true, desde: 0, hasta: 24, cierre: true, hora_cierre: 17, dias: [0, 1, 2, 3, 4, 5, 6], publico: [] },
  personal: true,
};
/** Lo que ve quien lo configura; la personalidad dice qué color toma si no se elige uno. */
export interface PanelAspecto { ajustes: AjustesAspecto; personaje: PersonajeEco }
/** Lo guardado, o lo de fábrica en la parte que venga dañada. */
export function sanearAspecto(x: unknown): AjustesAspecto {
  const g = (x && typeof x === 'object' ? x : {}) as Record<string, object | undefined>, F = ASPECTO_DE_FABRICA;
  const e = esferaSchema.safeParse({ ...F.esfera, ...g.esfera }), s = saludoSchema.safeParse({ ...F.saludo, ...g.saludo });
  return { esfera: e.success ? e.data : F.esfera, saludo: s.success ? s.data : F.saludo, personal: typeof g.personal === 'boolean' ? g.personal : F.personal };
}

/** Hoy, a esta hora, ¿qué le toca oír a esta persona? `fecha` y `h` son de RD. */
export function saludoToca(s: AjustesSaludo, fecha: string, h: number, suyos: ReadonlySet<PublicoGlobo>): { dia: boolean; cierre: boolean } {
  const si = s.dias.includes(new Date(`${fecha}T12:00:00Z`).getUTCDay()) && (!s.publico.length || s.publico.some((p) => suyos.has(p)));
  return { dia: si && s.dia && h >= s.desde && h < s.hasta, cierre: si && s.cierre && h >= s.hora_cierre };
}

/** Lo que cada persona cambia para sí misma. Un equipo que no está en `sitio` sigue a la clínica. */
export const personalEcoSchema = z.object({ sin_voz: z.boolean(), sin_globo: z.boolean(), sitio: z.partialRecord(z.enum(EQUIPOS_ECO), z.enum(SITIOS_ECO)) });
export type PersonalEco = { sin_voz: boolean; sin_globo: boolean; sitio: Partial<Record<EquipoEco, SitioEco>> };
export const PERSONAL_DE_FABRICA: PersonalEco = { sin_voz: false, sin_globo: false, sitio: {} };
/** `clinica`: dónde la puso la clínica; `globo`: si la clínica lo tiene encendido. */
export interface MiEco { permitido: boolean; mio: PersonalEco; clinica: SitiosEco; globo: boolean }
