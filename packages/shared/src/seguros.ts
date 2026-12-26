/** Seguros (ARS) · fin-9a (docs/plan-seguros-ars.md). */
import { redondear2 } from './ventas.js';
export interface Ars {
  id: number; nombre: string; rnc: string; publica: boolean; telefono: string; correo: string; glosa_asume: 'clinica' | 'paciente'; notas: string; activa: boolean;
  /** Lo que la ARS debe (reclamos por reclamar o reclamados). */
  por_cobrar: number;
}
export interface SeguroPaciente { id: number; ars_id: number; ars: string; plan: string; afiliado: string; principal: boolean; vence: string | null }
export type EstadoReclamo = 'por_reclamar' | 'reclamado' | 'pagado' | 'glosado' | 'anulado';
export const ESTADO_RECLAMO: Record<EstadoReclamo, [string, 'info' | 'warn' | 'ok' | 'danger' | '']> = {
  por_reclamar: ['Por reclamar', 'info'], reclamado: ['Reclamado', 'warn'], pagado: ['Pagado', 'ok'], glosado: ['Glosado', 'danger'], anulado: ['Anulado', ''],
};
/** fin-9b: lo que cubre una ARS de un estudio (sin tipo = no tiene tarifa). */
export interface TarifaArs { item_id: number; nombre: string; precio: number; tipo: 'porcentaje' | 'monto' | null; valor: number | null; requiere_autorizacion: boolean;
  /** fin-9e: en un plan, la tarifa general que vale mientras el plan no tenga la suya. */ general?: { tipo: 'porcentaje' | 'monto'; valor: number; requiere_autorizacion: boolean } | null }
/** Cobertura de un estudio según su tarifa, sin pasar del precio. */
export const cubreTarifa = (precio: number, t: { tipo: 'porcentaje' | 'monto' | null; valor: number | null }) =>
  !t.tipo || t.valor == null ? 0 : Math.min(precio, redondear2(t.tipo === 'porcentaje' ? (precio * t.valor) / 100 : t.valor));
/** fin-9c: una reclamación por lote a la ARS (su factura con NCF y los reclamos que junta). */
/** fin-14c: `publicId` y `documentoPublicId` (UUID) van en las URL y la API. */
export interface LoteArs { id: number; publicId?: string; documentoPublicId?: string | null; numero: string; ars_id: number; ars: string; desde: string; hasta: string; reclamos: number; monto: number;
  estado: 'emitido' | 'enviado' | 'pagado' | 'anulado'; pagado: number; glosado: number; documento_id: number | null; factura: string; ncf: string; creado: string }
