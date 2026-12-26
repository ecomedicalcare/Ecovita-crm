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
/** Por ancho, como el resto de Ecognia: celular (menos de 768 px, o acostado), tablet (hasta 1279) y computadora. */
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
/** `misAvisos`: si quien configura tiene encendidos los suyos; apagados, tampoco ve el globito. `oculto`: lo ocultó solo para sí. */
export interface PanelGlobo { ajustes: AjustesGlobo; mensajes: MensajeGlobo[]; misAvisos: boolean; oculto: boolean }

/** Los turnos: uno de la clínica, uno pendiente y dos de la guía, y otra vez, para que ninguno acapare. */
const TURNOS: readonly DichoGlobo['de'][] = ['clinica', 'pendiente', 'guia', 'guia'];
/** Cuántos mensajes atrás se considera «recién dicho» lo del módulo abierto. */
const RECIEN = 8;

/**
 * El que toca ahora. En cada grupo sale el que hace más que no se dice (`ultima`: en qué vuelta se dijo cada uno), así todos
 * salen aunque la persona cambie mucho de pantalla. Lo del módulo abierto va delante si no se acaba de decir.
 */
export function proximoDicho(dichos: readonly DichoGlobo[], modulo: string | null, vuelta: number, ultima: ReadonlyMap<string, number>): DichoGlobo | null {
  const de = (d: DichoGlobo) => ultima.get(d.id) ?? -Infinity;
  const viejo = (l: readonly DichoGlobo[]) => l.reduce<DichoGlobo | null>((m, d) => (!m || de(d) < de(m) ? d : m), null);
  let repetido: DichoGlobo | null = null;
  for (let k = 0; k < TURNOS.length; k++) {
    const l = dichos.filter((d) => d.de === TURNOS[(vuelta + k) % TURNOS.length]);
    const d = viejo(l.filter((x) => modulo && x.modulo === modulo && vuelta - de(x) > RECIEN)) ?? viejo(l);
    if (d && de(d) !== vuelta - 1) return d;
    repetido ??= d;
  }
  return repetido;
}
