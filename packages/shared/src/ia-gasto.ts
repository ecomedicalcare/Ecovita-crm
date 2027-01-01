/**
 * Plan de mejoras de la IA, ronda 1 · Cada módulo que usa la IA de pago tiene su tope al mes, en dólares. El de Eco se cambia
 * en su panel (eco_ia_tope_mes); los demás, en Configuración › Inteligencia › IA y APIs.
 */
export type ModuloIa = 'eco' | 'pacs' | 'gasto' | 'eval' | 'chat' | 'recepcion';
export interface DefModuloIa { k: ModuloIa; t: string; /** Clave del tope en la configuración. */ tope: string; def: number; /** Qué recibe la IA, dicho para la clínica. */ recibe: string }
export const TOPE_IA = { min: 1, max: 500 } as const;
export const MODULOS_IA: readonly DefModuloIa[] = [
  { k: 'pacs', t: 'Informe de PACS', tope: 'ia_tope_pacs', def: 30, recibe: 'Lo que el médico escribió, con nombres, cédulas, teléfonos y fechas tapados' },
  { k: 'eco', t: 'Asistente IA', tope: 'eco_ia_tope_mes', def: 10, recibe: 'Lo que la persona escribe, con nombres, cédulas y teléfonos tapados' },
  { k: 'chat', t: 'Conversaciones', tope: 'ia_tope_chat', def: 10, recibe: 'Los mensajes de la conversación, con nombres, cédulas, teléfonos y correos tapados' },
  { k: 'recepcion', t: 'Recepcionista', tope: 'ia_tope_recepcion', def: 5, recibe: 'La frase que las reglas no entendieron, con nombres, cédulas, teléfonos y correos tapados, y la lista de servicios' },
  { k: 'gasto', t: 'Gasto Express', tope: 'ia_tope_gasto', def: 10, recibe: 'La foto o el texto del comprobante, completo' },
  { k: 'eval', t: 'Evaluación médica', tope: 'ia_tope_eval', def: 10, recibe: 'El estudio adjunto completo, con los datos que traiga impresos' },
];
/** Con qué parte del tope se avisa por correo y en la pantalla. */
export const AVISO_TOPE_IA = 0.8;
export interface GastoModuloIa { k: ModuloIa; tope: number; gastado: number; usos: number; tapados: number }
/** `correo`: hay a quién avisar cuando un módulo llega al 80 %. */
export interface GastoIa { correo: boolean; modulos: GastoModuloIa[]; personas: { nombre: string; gastado: number; usos: number }[] }
