/**
 * Ponche pon-2a · marcar (aprobado por Carlos el 15-dic-2026, docs/propuesta-ponche.md D4, D6, D8, D9, D12).
 * Puro: esquemas de la marca y de la corrección, distancia a la sede (geocerca), qué marca sigue y el estado del día.
 * - La jornada va entrada → (salida a almuerzo → vuelta) → salida; una guardia cruza la medianoche, así que la jornada
 *   abierta se busca en las marcas de las últimas 26 horas, no en el día del calendario.
 */
import { z } from 'zod';
import type { Jornada } from './nomina-ponche.js';

export const TIPOS_MARCA = ['entrada', 'almuerzo', 'regreso', 'salida'] as const;
export type TipoMarca = (typeof TIPOS_MARCA)[number];
export const NOMBRE_MARCA: Record<TipoMarca, string> = { entrada: 'Entrada', almuerzo: 'Salida a almuerzo', regreso: 'Vuelta del almuerzo', salida: 'Salida' };
export const ORIGEN_MARCA = { movil: 'Teléfono', kiosco: 'Kiosco', reloj: 'Reloj', ajuste: 'Corrección' } as const;
/** D6: una marca hecha sin internet se acepta hasta 72 horas después. D8: la repetida en 2 minutos se descarta. */
export const HORAS_FUERA_LINEA = 72;
export const MINUTOS_REPETIDA = 2;
/** Por encima de esta imprecisión del GPS no se puede saber si la persona está en la sede. */
export const PRECISION_MAXIMA_M = 100;

export const marcarSchema = z.object({
  tipo: z.enum(TIPOS_MARCA, { message: 'Elige qué vas a marcar.' }),
  lat: z.number({ message: 'Falta tu ubicación: activa el GPS y dale permiso al navegador.' }).min(-90).max(90),
  lng: z.number({ message: 'Falta tu ubicación.' }).min(-180).max(180),
  precision_m: z.number().min(0).max(100_000),
  dispositivo: z.string().regex(/^[A-Za-z0-9_-]{32,128}$/, 'Este teléfono no tiene su llave del ponche.'),
  nombre_dispositivo: z.string().trim().max(120).nullable().default(null),
  /** Foto opcional (D3), JPEG en base64, ya reducida en el teléfono. */
  foto: z.string().regex(/^[A-Za-z0-9+/=]+$/, 'La foto no se pudo leer: tómala de nuevo.').max(700_000, 'La foto pesa demasiado: tómala de nuevo con menos luz o más lejos.').nullable().default(null),
  fuera_linea: z.boolean().default(false),
  hora_equipo: z.string().datetime({ offset: true }).nullable().default(null),
}).refine((m) => !m.fuera_linea || m.hora_equipo, { path: ['hora_equipo'], message: 'Falta la hora en que se marcó sin internet.' });
export type MarcarEntrada = z.infer<typeof marcarSchema>;

export const ajusteSchema = z.object({
  tipo: z.enum(TIPOS_MARCA, { message: 'Elige qué marca falta o está mal.' }),
  /** Fecha y hora local de Santo Domingo (YYYY-MM-DDTHH:MM). */
  hora: z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Escribe la fecha y la hora.'),
  motivo: z.string().trim().min(5, 'Explica qué pasó (al menos 5 letras).').max(300, 'El motivo es de hasta 300 letras.'),
  marca_id: z.number().int().positive().nullable().default(null),
});
export type AjusteEntrada = z.infer<typeof ajusteSchema>;
export const revisarAjusteSchema = z.object({
  id: z.number().int().positive(),
  aprobar: z.boolean(),
  nota: z.string().trim().max(300).nullable().default(null),
}).refine((r) => r.aprobar || (r.nota && r.nota.length >= 3), { path: ['nota'], message: 'Escribe por qué se rechaza.' });

/** Distancia en metros entre dos puntos (fórmula del haverseno). */
export function distanciaM(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6_371_000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)));
}

/**
 * BTN-001 (16-dic-2026): la última marca abre la jornada solo mientras dure su turno más 4 horas (16 h si no tiene turno).
 * Pasado eso, quien olvidó la salida puede marcar la entrada del día; la jornada anterior queda incompleta y se corrige
 * con «Pedir una corrección». La usan el teléfono, el kiosco y el reloj.
 */
export function ultimaVigente(o: { ultima: TipoMarca | null; haceMin: number | null; jornada: Jornada | null }): TipoMarca | null {
  const total = o.jornada?.trabaja ? o.jornada.minutos + o.jornada.almuerzo_min : 0;
  return o.ultima && o.haceMin != null && o.haceMin <= (total ? total + 240 : 960) ? o.ultima : null;
}

/** Qué se puede marcar después de la última marca de la jornada abierta (null: no hay jornada abierta). */
export function permitidas(ultima: TipoMarca | null): TipoMarca[] {
  if (!ultima || ultima === 'salida') return ['entrada'];
  if (ultima === 'entrada') return ['almuerzo', 'salida'];
  if (ultima === 'almuerzo') return ['regreso'];
  return ['salida'];
}

export type EstadoDia = 'descanso' | 'por_llegar' | 'tarde' | 'ausente' | 'presente' | 'almuerzo' | 'salio' | 'sin_turno';
export const NOMBRE_ESTADO_DIA: Record<EstadoDia, string> = {
  descanso: 'Descansa', por_llegar: 'Por llegar', tarde: 'Tarde', ausente: 'No ha llegado', presente: 'Trabajando',
  almuerzo: 'En almuerzo', salio: 'Salió', sin_turno: 'Sin turno',
};

/**
 * Estado de una persona hoy (Ponche › Hoy). `entradaMin` es la entrada esperada en minutos desde la medianoche;
 * `ahoraMin`, la hora actual igual; `llegoMin`, la hora de su primera entrada. Tarde = llegó (o no) pasada la tolerancia.
 */
export function estadoDia(o: { jornada: Jornada | null; ultima: TipoMarca | null; llegoMin: number | null; ahoraMin: number; tolerancia: number }): { estado: EstadoDia; tarde_min: number } {
  const { jornada: j, ultima, llegoMin, ahoraMin, tolerancia } = o;
  const esperada = j?.trabaja && j.entrada ? Number(j.entrada.slice(0, 2)) * 60 + Number(j.entrada.slice(3, 5)) : null;
  const tarde = esperada == null ? 0 : Math.max(0, (llegoMin ?? ahoraMin) - esperada - tolerancia);
  if (ultima === 'almuerzo') return { estado: 'almuerzo', tarde_min: llegoMin != null ? tarde : 0 };
  if (ultima === 'salida') return { estado: 'salio', tarde_min: llegoMin != null ? tarde : 0 };
  if (ultima === 'entrada' || ultima === 'regreso') return { estado: tarde > 0 ? 'tarde' : 'presente', tarde_min: tarde };
  if (!j) return { estado: 'sin_turno', tarde_min: 0 };
  if (!j.trabaja) return { estado: 'descanso', tarde_min: 0 };
  return tarde > 0 ? { estado: 'ausente', tarde_min: tarde } : { estado: 'por_llegar', tarde_min: 0 };
}

/** Una marca en las listas. */
export interface MarcaFila {
  id: number; empleado_id: number; nombre: string; tipo: TipoMarca; hora: string; origen: keyof typeof ORIGEN_MARCA;
  sede: string | null; distancia_m: number | null; precision_m: number | null; foto: boolean; fuera_linea: boolean; revisada: boolean;
  reemplaza_id: number | null; motivo: string | null;
}
export interface AjusteFila {
  id: number; empleado_id: number; nombre: string; tipo: TipoMarca; hora: string; motivo: string; estado: 'pendiente' | 'aprobado' | 'rechazado';
  pedido_en: string; marca_hora: string | null; nota: string | null; suyo: boolean;
}
export interface DispositivoFila { id: number; empleado_id: number; nombre: string; equipo: string | null; creado_en: string }
export interface HoyFila {
  empleado_id: number; nombre: string; turno: string | null; entrada: string | null; salida: string | null; estado: EstadoDia; tarde_min: number;
  /** BTN-009: médico sin turno, que sigue su horario de la Agenda */
  medico: boolean;
  marcas: { tipo: TipoMarca; hora: string }[];
}
export interface DatosHoy {
  fecha: string; personas: HoyFila[]; ajustes: AjusteFila[]; dispositivos: DispositivoFila[]; sin_revisar: number; editar: boolean;
  /** pon-4a (A8): quién llega al 80 % o al tope de horas extra del trimestre */
  topes: { nombre: string; horas: number; aviso: 'cerca' | 'pasado' }[];
}
export interface ListaMarcas {
  filas: MarcaFila[]; total: number; pagina: number; por_pagina: number;
  /** hon-4c2 (CON-001): ver la foto y dar por buena una marca es de quien gestiona el ponche */
  editar: boolean;
}

/** Lo que ve el empleado en «Ponchar». */
export interface MiPonche {
  empleado: { id: number; nombre: string } | null;
  sede: { nombre: string; lat: number | null; lng: number | null; radio_m: number } | null;
  turno: string | null; hoy: Jornada | null;
  permitidas: TipoMarca[]; marcas: { id: number; tipo: TipoMarca; hora: string; origen: keyof typeof ORIGEN_MARCA }[];
  dispositivo: 'aprobado' | 'pendiente' | 'nuevo' | 'rechazado';
  ajustes: AjusteFila[];
  /** pon-2b: si ya tiene PIN para el kiosco */
  pin: boolean;
  /** hon-4c2b (BTN-007): su sede (o ninguna, si no tiene asignada) tiene ubicación: sin ella no se marca */
  sin_ubicacion: boolean;
}
