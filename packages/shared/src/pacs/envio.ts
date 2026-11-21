/**
 * Envío del informe al paciente (enviar_informe / enviar_informe_lote del CRM, rehechos): todos los estudios firmados del
 * mismo día del paciente en un solo envío, con sus informes en PDF y sus collages a calidad nativa.
 */
export type CanalEnvioPacs = 'email' | 'whatsapp' | 'ambos';
export interface EstudioEnvioPacs { id: number; numero: string; modalidad: string; tipo: string; fecha: string; collages: { id: number; nombre: string; bytes: number }[]; entregado: string | null }
export interface DatosEnvioPacs {
  paciente: { id: number; nombre: string; apellido: string; email: string; telefono: string };
  /** Estudios con informe firmado del mismo día que el pedido (el pedido primero). */
  estudios: EstudioEnvioPacs[];
  asunto: string; cuerpo: string; whatsappApi: boolean; adjuntarCollages: boolean; maxMb: number;
}
export interface RespEnvioPacs { ok: boolean; msg: string; abrir: string | null; avisos: string[] }
export interface LoteEnvioPacs {
  omitidos: number; adjuntarCollages: boolean; whatsappApi: boolean;
  pacientes: { id: number; nombre: string; email: string; telefono: string; estudios: EstudioEnvioPacs[] }[];
}
