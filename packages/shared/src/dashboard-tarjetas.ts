/**
 * Tarjetas otorgadas del panel (con-6 · docs/plan-consultorio.md §4.1, D6 de Carlos). Tres capas, en este orden:
 * 1. permisos (`puede_*`): qué datos existen para el usuario;
 * 2. tarjetas otorgadas: las que el superadmin marcó en el usuario o, si no marcó ninguna, las de su perfil (Paneles por
 *    rol); sin marcar nada, todas las del perfil, como siempre;
 * 3. «Mi panel»: el usuario ordena y oculta lo que se le otorgó. Nunca agrega.
 */
import { z } from 'zod';
import { PERFILES_DASH, PERMISOS_BLOQUE_DASH, type ModuloDashId, type PerfilDash, type SeccionDash } from './dashboard.js';
import { PERMISOS_TARJETA_MEDICO, TARJETAS_MEDICO } from './dashboard-medico.js';
import { PERMISOS_TARJETA_RECEPCION, TARJETAS_RECEPCION } from './dashboard-recepcion.js';
import type { PermisoPedido } from './permisos.js';

/** Una tarjeta es una sección del panel o un módulo de «Tus módulos» (esa sección sale si hay al menos uno). */
export type TarjetaPanel = Exclude<SeccionDash, 'modulos'> | ModuloDashId;
export interface TarjetaDef { id: TarjetaPanel; nombre: string; icono: string; permisos: PermisoPedido[]; /** Además de uno de los anteriores. */ ademas?: PermisoPedido }
export interface GrupoTarjetas { titulo: string; tarjetas: TarjetaDef[] }

const B = PERMISOS_BLOQUE_DASH, AGENDA_O_DINERO = [...B.agenda, ...B.finanzas];
const mod = (id: ModuloDashId, nombre: string, icono: string): TarjetaDef => ({ id, nombre, icono, permisos: B[id] });
const CENTRO: GrupoTarjetas[] = [
  { titulo: 'El centro', tarjetas: [
    { id: 'pulso', nombre: 'Pulso (indicadores)', icono: 'activity', permisos: AGENDA_O_DINERO },
    { id: 'principal', nombre: 'Gráfica principal y Hoy', icono: 'chart-column', permisos: AGENDA_O_DINERO },
    { id: 'calor', nombre: 'Mapa de calor', icono: 'calendar-days', permisos: B.agenda, ademas: 'puede_ver_graficos' },
    { id: 'explora', nombre: 'Explorar', icono: 'coins', permisos: AGENDA_O_DINERO },
    { id: 'ecf', nombre: 'Facturación electrónica (e-CF)', icono: 'receipt', permisos: B.ecf },
  ] },
  { titulo: 'Módulos clínicos', tarjetas: [
    mod('pacientes', 'Pacientes', 'users'), mod('medicos', 'Médicos', 'stethoscope'), mod('historia', 'Historia clínica', 'heart-pulse'),
    mod('evaluacion', 'Evaluación médica', 'clipboard-list'), mod('notas', 'Notas de evolución', 'file-pen-line'), mod('pacs', 'PACS', 'monitor'),
    mod('recetas', 'Recetas e indicaciones', 'pill'), mod('certificados', 'Certificados', 'badge-check'), mod('documentos', 'Documentos médico-legales', 'scroll-text'),
  ] },
  { titulo: 'Módulos administrativos', tarjetas: [
    mod('ventas', 'Ventas y facturación', 'receipt'), mod('ars', 'ARS · seguros', 'shield-check'), mod('compras', 'Compras', 'shopping-cart'),
    mod('contabilidad', 'Contabilidad', 'calculator'), mod('inventario', 'Inventario médico', 'warehouse'), mod('items', 'Ítems (catálogo)', 'package'),
    mod('empresas', 'Empresas', 'building-2'), mod('tareas', 'Tareas', 'list-checks'),
  ] },
];
const MEDICO: GrupoTarjetas[] = [{ titulo: 'Mi consulta', tarjetas: TARJETAS_MEDICO.map(([id, nombre, icono]) => ({ id, nombre, icono, permisos: PERMISOS_TARJETA_MEDICO[id] })) }];
const RECEPCION: GrupoTarjetas[] = [{ titulo: 'Recepción', tarjetas: TARJETAS_RECEPCION.map(([id, nombre, icono]) => ({ id, nombre, icono, permisos: PERMISOS_TARJETA_RECEPCION[id] })) }];

/** Las tarjetas que existen en cada perfil: el médico y Recepción tienen las suyas y los demás comparten las del centro. */
export const gruposTarjetas = (p: PerfilDash): GrupoTarjetas[] => (p === 'medico' ? MEDICO : p === 'recepcion' ? RECEPCION : CENTRO);
export const tarjetasDe = (p: PerfilDash): TarjetaDef[] => gruposTarjetas(p).flatMap((g) => g.tarjetas);

/** El primer permiso que le falta para esa tarjeta, o null si puede verla (capa 1). */
export const faltaPermiso = (t: TarjetaDef, tiene: (p: PermisoPedido) => boolean): PermisoPedido | null =>
  !t.permisos.some(tiene) ? t.permisos[0]! : t.ademas && !tiene(t.ademas) ? t.ademas : null;

/** Las que existen en ese perfil, sin repetir y en su orden; null si no queda ninguna (= hereda). */
export function sanearOtorgadas(p: PerfilDash, x: unknown): TarjetaPanel[] | null {
  if (!Array.isArray(x)) return null;
  const r = tarjetasDe(p).map((t) => t.id).filter((id) => x.includes(id));
  return r.length ? r : null;
}
/** Capa 2: las del usuario pisan las del perfil; sin ninguna de las dos, todas. Lo marcado para otro perfil no cuenta. */
export const otorgadasDe = (p: PerfilDash, usuario: unknown, perfil: unknown): TarjetaPanel[] =>
  sanearOtorgadas(p, usuario) ?? sanearOtorgadas(p, perfil) ?? tarjetasDe(p).map((t) => t.id);

/** La sección se enseña si está otorgada; «Tus módulos», si hay algún módulo otorgado. */
export const seccionOtorgada = (s: SeccionDash, otorgadas: readonly TarjetaPanel[]): boolean =>
  s === 'modulos' ? otorgadas.some((t) => t in PERMISOS_BLOQUE_DASH && t !== 'ecf') : otorgadas.includes(s);

/** Configuración de «Paneles por rol»: null = todas las del perfil. */
export type PanelesPorRol = Record<PerfilDash, TarjetaPanel[] | null>;
const PERFILES = Object.keys(PERFILES_DASH) as [PerfilDash, ...PerfilDash[]];
const lista = z.array(z.string().max(40)).max(60).min(1, 'Elige al menos una tarjeta.').nullable();
export const panelRolSchema = z.object({ perfil: z.enum(PERFILES), otorgadas: lista });
export const panelUsuarioSchema = z.union([
  z.object({ restablecer: z.literal(true) }),
  z.object({ vista: z.enum(PERFILES).nullable(), personalizar: z.boolean(), otorgadas: lista }),
]);
export type PanelUsuarioEntrada = z.infer<typeof panelUsuarioSchema>;
