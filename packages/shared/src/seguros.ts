/** Seguros (ARS) · fin-9a (docs/plan-seguros-ars.md). */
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
