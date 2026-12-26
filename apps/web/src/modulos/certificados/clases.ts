/**
 * Clases y colores que se repiten en Certificados (Parte B, Documentos clínicos, 26-dic-2026). Reemplazan las hojas
 * viejas certificados.css y apostilla.css; lo que no tiene clase directa está en estilos/tokens-certificados.css.
 */
import type { CSSProperties } from 'react';
import type { Tono } from '@/components/ecognia/tonos';

/** Pone un color en --k para pintar con bg-k, text-k y border-k. */
export const conK = (c: string) => ({ ['--k' as string]: c }) as CSSProperties;

/** Tono de la insignia según el tono del estado del certificado. */
export const TONO: Record<'ok' | 'warn' | 'danger', Tono> = { ok: 'ok', warn: 'aviso', danger: 'peligro' };

/** Color de la franja de cada fila según su estado. */
export const COLOR_ESTADO: Record<string, string> = { borrador: '#d97706', activo: '#10b981', por_vencer: '#f59e0b', vencido: '#ef4444', anulado: '#94a3b8' };

/** Color de las iniciales del paciente según el sexo. */
export const SEXO = { F: '#db2777', M: '#2563eb' } as Record<string, string> & { M: string };

/** Vigencias del pulso: clave, nombre, color y el estado que filtra. */
export const VIGENCIAS = [['vigente', 'Vigentes', '#059669', 'activo'], ['por_vencer', 'Por vencer', '#d97706', 'por_vencer'],
  ['vencido', 'Vencidos', '#dc2626', 'vencido'], ['anulado', 'Anulados', '#94a3b8', 'anulado']] as const;

/** Texto chico y gris debajo de un dato. */
export const SUB = 'text-xs text-muted-foreground';

/** Iniciales del paciente en un círculo de su color. */
export const INICIALES = 'grid size-8 flex-none place-items-center rounded-full bg-k text-xs font-bold text-white';

/** Bloque (tarjeta) del detalle con su título. */
export const CAJA = 'flex min-w-0 flex-col gap-4 p-4 sm:p-6';
export const CAJA_TIT = 'm-0 flex items-center gap-2 text-sm font-bold [&>svg]:size-4 [&>svg]:text-primary [&>small]:ml-auto [&>small]:text-xs [&>small]:font-semibold [&>small]:text-muted-foreground';

/** Rótulo en mayúsculas pequeñas. */
export const ROTULO = 'text-xs font-bold tracking-wider text-muted-foreground uppercase';

/** Zonas del texto del certificado (automática, editable y pie) en la guía y la vista previa de plantillas. */
export const ZONA = { auto: '#2563eb', editable: '#d97706', pie: '#64748b' } as const;

/** Color de cada hito de la actividad: envío por correo, por WhatsApp, envío fallido y edición. */
export const HITO_COLOR = { correo: '#0284c7', whatsapp: '#16a34a', error: '#dc2626', edicion: '#7c3aed' } as const;
