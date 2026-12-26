import { z } from 'zod';
import { CLAVES_RECORRIDO, type ClaveRecorrido } from './eco.js';

/**
 * eco-10 (Carlos, 26-dic-2026) · El globito de Eco: mensajes cortos junto a su esfera, y dónde vive la esfera en cada equipo.
 * Los mensajes salen de lo que cada persona puede ver; la clínica agrega los suyos, con fechas y para quién.
 */
export const MODOS_GLOBO = ['emergente', 'siempre', 'apagado'] as const;
export type ModoGlobo = (typeof MODOS_GLOBO)[number];
export const SITIOS_ECO = ['abajo', 'cabecera', 'ambos', 'oculto'] as const;
export type SitioEco = (typeof SITIOS_ECO)[number];
/** Por ancho, como el resto de Ecognia: celular (menos de 768 px), tablet (hasta 1279) y computadora. */
export const EQUIPOS_ECO = ['computadora', 'tablet', 'celular'] as const;
export type EquipoEco = (typeof EQUIPOS_ECO)[number];
export type SitiosEco = Record<EquipoEco, SitioEco>;
export const SITIOS_DE_FABRICA: SitiosEco = { computadora: 'abajo', tablet: 'abajo', celular: 'abajo' };
export const ECO_GLOBO = { cada: { min: 5, max: 300, def: 12 }, texto: 140, mensajes: 50 } as const;

const sitio = z.enum(SITIOS_ECO);
export const ajustesGloboSchema = z.object({
  modo: z.enum(MODOS_GLOBO),
  /** Segundos entre un mensaje y el próximo. */
  cada: z.number().int().min(ECO_GLOBO.cada.min).max(ECO_GLOBO.cada.max),
  sitio: z.object({ computadora: sitio, tablet: sitio, celular: sitio }),
  /** Preguntas que Eco sabe contestar y recorridos por ver. */
  guia: z.boolean(),
  /** Lo que a cada quien le queda por atender (solo cuentas, sin dinero). */
  pendientes: z.boolean(),
});
export type AjustesGlobo = z.infer<typeof ajustesGloboSchema>;
export const GLOBO_DE_FABRICA: AjustesGlobo = { modo: 'emergente', cada: ECO_GLOBO.cada.def, sitio: SITIOS_DE_FABRICA, guia: true, pendientes: true };

/** A quién se le enseña un mensaje: el panel que tiene cada persona en Usuarios. Vacío = a todos. */
export const PUBLICOS_GLOBO = ['administracion', 'medico', 'recepcion', 'enfermeria', 'contabilidad'] as const;
export type PublicoGlobo = (typeof PUBLICOS_GLOBO)[number];
export const NOMBRE_PUBLICO: Readonly<Record<PublicoGlobo, string>> = { administracion: 'Administración', medico: 'Médicos', recepcion: 'Recepción', enfermeria: 'Enfermería', contabilidad: 'Contabilidad' };

/** Lo que pasa al tocar el mensaje. */
export type AccionGlobo = { tipo: 'nada' } | { tipo: 'eco' } | { tipo: 'pregunta'; texto: string } | { tipo: 'recorrido'; clave: ClaveRecorrido };
export const TOQUES_GLOBO = ['nada', 'eco', 'pregunta', 'recorrido'] as const;
export type ToqueGlobo = (typeof TOQUES_GLOBO)[number];

const fecha = z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Escribe una fecha válida.').refine((v) => !v || !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Escribe una fecha válida.');
export const mensajeGloboSchema = z.object({
  id: z.number().int().min(0),
  texto: z.string().trim().min(3, 'Escribe el mensaje.').max(ECO_GLOBO.texto, `El mensaje lleva como mucho ${ECO_GLOBO.texto} letras.`),
  toque: z.enum(TOQUES_GLOBO),
  /** La pregunta que se le hace a Eco o la clave del recorrido, según `toque`. */
  valor: z.string().trim().max(200).default(''),
  publico: z.array(z.enum(PUBLICOS_GLOBO)).max(PUBLICOS_GLOBO.length),
  desde: fecha,
  hasta: fecha,
  activo: z.boolean(),
}).superRefine((m, c) => {
  if (m.toque === 'pregunta' && m.valor.length < 3) c.addIssue({ code: 'custom', path: ['valor'], message: 'Escribe la pregunta.' });
  if (m.toque === 'recorrido' && !(CLAVES_RECORRIDO as readonly string[]).includes(m.valor)) c.addIssue({ code: 'custom', path: ['valor'], message: 'Elige un recorrido.' });
  if (m.desde && m.hasta && m.hasta < m.desde) c.addIssue({ code: 'custom', path: ['hasta'], message: 'Termina antes de empezar. Revisa las fechas.' });
});
export type MensajeGlobo = z.infer<typeof mensajeGloboSchema>;
export type EstadoMensaje = 'sale' | 'programado' | 'terminado' | 'apagado';
export const estadoMensaje = (m: Pick<MensajeGlobo, 'activo' | 'desde' | 'hasta'>, hoy: string): EstadoMensaje =>
  !m.activo ? 'apagado' : m.hasta && m.hasta < hoy ? 'terminado' : m.desde && m.desde > hoy ? 'programado' : 'sale';

/** Lo que baja a cada pantalla. `modulo` = el del menú al que pertenece: el de la pantalla abierta sale primero. */
export interface DichoGlobo { id: string; de: 'clinica' | 'pendiente' | 'guia'; texto: string; modulo: string | null; accion: AccionGlobo }
export interface GloboEco { modo: ModoGlobo; cada: number; dichos: DichoGlobo[] }
export interface PanelGlobo { ajustes: AjustesGlobo; mensajes: MensajeGlobo[] }

/** Los turna para que ninguno acapare: uno de la clínica, uno pendiente y dos de la guía, y otra vez. Lo del módulo abierto va delante. */
export function turnar(dichos: readonly DichoGlobo[], modulo: string | null): DichoGlobo[] {
  const cola = (de: DichoGlobo['de']) => { const l = dichos.filter((d) => d.de === de); return [...l.filter((d) => modulo && d.modulo === modulo), ...l.filter((d) => !modulo || d.modulo !== modulo)]; };
  const c = cola('clinica'), p = cola('pendiente'), g = cola('guia'), r: DichoGlobo[] = [];
  const vueltas = Math.max(c.length, p.length, Math.ceil(g.length / 2));
  for (let i = 0; i < vueltas; i++) {
    // Lo de la clínica y lo pendiente vuelven a salir mientras quede guía por decir
    if (c.length) r.push(c[i % c.length]!);
    if (i < p.length) r.push(p[i]!);
    r.push(...g.slice(i * 2, i * 2 + 2));
  }
  return r;
}

/** El que toca ahora: el primero de la cola, desde `i`, que no se acaba de decir. Devuelve su lugar, o -1 si no hay ninguno. */
export function proximoDicho(cola: readonly DichoGlobo[], i: number, recientes: readonly string[]): number {
  if (!cola.length) return -1;
  const cuantos = Math.min(3, new Set(cola.map((d) => d.id)).size - 1), frescos = cuantos ? recientes.slice(-cuantos) : [];
  for (let k = 0; k < cola.length; k++) { const j = (i + k) % cola.length; if (!frescos.includes(cola[j]!.id)) return j; }
  return i % cola.length;
}
