import { z } from 'zod';
import { tienePermiso, type PermisoPedido } from './permisos.js';
import type { DiaClinica } from './dia-clinica.js';

/**
 * Avisos al celular (plan docs/plan-avisos-tiempo-real.md, aprobado por Carlos el 30-dic-2026 «con los ajustes»).
 * Cada tema pide su permiso: así el superadministrador otorga el privilegio persona por persona. Los cobros salen
 * agrupados cada hora por defecto (como Toast y Square, §8 del plan); las irregularidades, al momento.
 */
export const CANALES_AVISO = ['push', 'whatsapp', 'correo'] as const;
export type CanalAviso = (typeof CANALES_AVISO)[number];
export const FRECUENCIAS_AVISO = ['momento', 'hora', 'cierre'] as const;
export type FrecuenciaAviso = (typeof FRECUENCIAS_AVISO)[number];

export const NOMBRE_CANAL_AVISO: Record<CanalAviso, string> = { push: 'Notificación en el celular', whatsapp: 'WhatsApp', correo: 'Correo' };
export const NOMBRE_FRECUENCIA_AVISO: Record<FrecuenciaAviso, string> = { momento: 'Al momento', hora: 'Cada hora', cierre: 'En el cierre del día' };

export interface TemaAviso {
  clave: string;
  titulo: string;
  desc: string;
  icono: string;
  permiso: PermisoPedido;
  /** Frecuencia con la que nace la suscripción. */
  frecuencia: FrecuenciaAviso;
  /** Frecuencias que tienen sentido para el tema (una irregularidad no se guarda para el cierre). */
  frecuencias: readonly FrecuenciaAviso[];
}

export const TEMAS_AVISO: readonly TemaAviso[] = [
  { clave: 'cobros', titulo: 'Cobros y facturas', desc: 'Monto, método de pago, hora, paciente y quién cobró', icono: 'banknote',
    permiso: 'puede_avisos_cobros', frecuencia: 'hora', frecuencias: ['momento', 'hora', 'cierre'] },
  { clave: 'anulaciones', titulo: 'Anulaciones, notas de crédito y descuentos', desc: 'Facturas anuladas, notas de crédito, descuentos y precios cambiados', icono: 'undo-2',
    permiso: 'puede_avisos_anulaciones', frecuencia: 'momento', frecuencias: ['momento', 'hora', 'cierre'] },
  { clave: 'caja', titulo: 'Caja y cierre del día', desc: 'Turnos abiertos, diferencias al contar y el cierre del día', icono: 'wallet',
    permiso: 'puede_avisos_caja', frecuencia: 'cierre', frecuencias: ['momento', 'cierre'] },
  { clave: 'asistencia', titulo: 'Asistencia en vivo', desc: 'Quién llegó, a qué hora entró y a qué hora salió', icono: 'clock',
    permiso: 'puede_ver_asistencia_vivo', frecuencia: 'hora', frecuencias: ['momento', 'hora', 'cierre'] },
  { clave: 'ponche', titulo: 'Irregularidades del ponche', desc: 'Tardanzas, faltas, marcas corregidas a mano o fuera de horario', icono: 'alarm-clock',
    permiso: 'puede_avisos_ponche', frecuencia: 'momento', frecuencias: ['momento', 'hora'] },
  { clave: 'seguridad', titulo: 'Seguridad del sistema', desc: 'Permisos cambiados, borrados para siempre, exportaciones de listas completas y actividad fuera de lo normal', icono: 'shield-alert',
    permiso: 'puede_avisos_seguridad', frecuencia: 'momento', frecuencias: ['momento', 'hora'] },
];

export const temaAviso = (clave: string) => TEMAS_AVISO.find((t) => t.clave === clave);

/** Los temas que una persona puede recibir con sus permisos (nunca uno que su permiso no da). */
export const temasPermitidos = (permisos: readonly string[], rol: string | null | undefined) =>
  TEMAS_AVISO.filter((t) => tienePermiso(permisos, rol, t.permiso));
/** Canales que salen. WhatsApp (con el teléfono del perfil) solo lleva lo urgente y el cierre del día: cada mensaje se cobra. */
/** Canales que ya salen (push desde av-2). WhatsApp, con el teléfono verificado, en av-3. */
export const CANALES_LISTOS: readonly CanalAviso[] = ['correo', 'push', 'whatsapp'];

export interface SuscripcionAviso { tema: string; canal: CanalAviso; frecuencia: FrecuenciaAviso; activo: boolean }

export const suscripcionSchema = z.object({
  tema: z.string().refine((t) => !!temaAviso(t), 'Tema de aviso desconocido.'),
  canal: z.enum(CANALES_AVISO),
  frecuencia: z.enum(FRECUENCIAS_AVISO),
  activo: z.boolean(),
}).refine((s) => !temaAviso(s.tema) || temaAviso(s.tema)!.frecuencias.includes(s.frecuencia), { message: 'Esa frecuencia no aplica a este tema.', path: ['frecuencia'] });

export const guardarSuscripcionesSchema = z.object({ suscripciones: z.array(suscripcionSchema).max(TEMAS_AVISO.length * CANALES_AVISO.length) });

/** Perfil de aviso (como los de HubSpot): una combinación lista que el superadministrador asigna de un toque. */
export interface PerfilAviso { id: number; nombre: string; suscripciones: SuscripcionAviso[]; usuarios: number }

export const perfilAvisoSchema = z.object({
  id: z.number().int().positive().optional(),
  nombre: z.string().trim().min(2, 'Ponle un nombre de al menos 2 letras.').max(60),
  suscripciones: z.array(suscripcionSchema).max(TEMAS_AVISO.length * CANALES_AVISO.length),
});

export interface MisAvisos {
  temas: string[];
  suscripciones: SuscripcionAviso[];
  correo: string;
  telefono: string;
  listos: CanalAviso[];
}

export interface PersonaAvisos { id: number; nombre: string; rol: string; temas: string[]; suscripciones: SuscripcionAviso[]; perfil: string }
export interface EquipoAvisos { personas: PersonaAvisos[]; perfiles: PerfilAviso[]; enviados7d: number; fallidos7d: number }

/**
 * Las suscripciones que quedan después de cruzarlas con los permisos: lo que el permiso ya no da se descarta, y un
 * tema sin fila nace con su frecuencia por defecto, apagado.
 */
export function normalizarSuscripciones(pedidas: readonly SuscripcionAviso[], temas: readonly string[]): SuscripcionAviso[] {
  return pedidas.filter((s) => temas.includes(s.tema) && temaAviso(s.tema)?.frecuencias.includes(s.frecuencia));
}

/** Pantalla «En vivo» (av-2): cada bloque llega solo si el tema de la persona lo permite. Montos en pesos. */
export interface EnVivo {
  actualizado: string;
  temas: string[];
  cobros?: {
    total: number; cantidad: number;
    metodos: { metodo: string; total: number; cobros: number }[];
    ultimos: { id: number; hora: string; monto: number; moneda: string; metodo: string; cliente: string; cajero: string; documento: string }[];
    /** Cobrado en cada hora de hoy y en la misma hora del mismo día de la semana pasada. */
    horas: { h: number; hoy: number; antes: number }[];
    /** Lo cobrado el mismo día de la semana pasada hasta esta misma hora (comparación justa a media jornada). */
    antes_a_esta_hora: number;
    /** Citas de hoy ya atendidas que no se han cobrado. */
    por_cobrar: { citas: number; monto: number };
  };
  /** Cómo avanza el día (con el permiso de ver citas). */
  dia?: DiaClinica;
  excepciones?: { tipo: string; hora: string; monto: number; detalle: string; quien: string }[];
  caja?: { numero: string; usuario: string; estado: string; abierta: string; diferencia: number | null }[];
  asistencia?: { nombre: string; entrada: string; salida: string; dentro: boolean }[];
}

/** Ajustes de los avisos (Configuración › Notificaciones › Ajustes de los avisos). Horas en HH:MM de Santo Domingo. */
const HORA = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora no válida (HH:MM).');
export const ajustesAvisoSchema = z.object({
  cierre_hora: HORA,
  resumen_semanal: z.boolean(),
  umbral_efectivo: z.number().min(0).max(10_000_000),
  umbral_descuento: z.number().min(0).max(100),
  horario_desde: HORA,
  horario_hasta: HORA,
}).refine((a) => a.horario_desde < a.horario_hasta, { message: 'El horario debe empezar antes de terminar.', path: ['horario_hasta'] });
export type AjustesAviso = z.infer<typeof ajustesAvisoSchema>;
export const AJUSTES_AVISO_INICIALES: AjustesAviso = { cierre_hora: '20:00', resumen_semanal: true, umbral_efectivo: 20000, umbral_descuento: 10, horario_desde: '07:00', horario_hasta: '20:00' };
