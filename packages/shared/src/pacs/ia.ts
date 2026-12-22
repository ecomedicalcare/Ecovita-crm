import type { TextosInforme } from './informe.js';
import type { ProveedorIa } from '../ia-proveedores.js';
import type { FuenteIaPacs } from './ia-biblioteca.js';

/** Asistente de IA del informe: sugerir un borrador de las 4 secciones y chat guardado por estudio. */
export interface UsoIaPacs { usadas: number; limite: number; restantes: number; reinicio: string }
export interface EstadoIaPacs extends UsoIaPacs { activa: boolean; configurada: boolean; proveedor: ProveedorIa; modelo: string }
export interface SugerenciaIaPacs { textos: TextosInforme; uso: UsoIaPacs; proveedor: string; fuentes?: FuenteIaPacs[] }
export interface MensajeIaPacs { rol: 'user' | 'assistant'; contenido: string; creado: string }
export interface RespChatIaPacs { respuesta: string; uso: UsoIaPacs; proveedor: string }

/** ia-inf-2: modos del panel del asistente. */
export type ModoIaPacs = 'redactar' | 'hallazgo' | 'revisar';
export const MODOS_IA: { k: ModoIaPacs; t: string; icono: string; ayuda: string; ejemplo: string }[] = [
  { k: 'redactar', t: 'Redactar', icono: 'wand-sparkles', ayuda: 'Qué estudio y cómo salió', ejemplo: 'Ecografía de tiroides normal' },
  { k: 'hallazgo', t: 'Con hallazgo', icono: 'scan-eye', ayuda: 'El hallazgo con sus medidas y su lado', ejemplo: 'Nódulo sólido hipoecoico de 1,2 cm en el lóbulo derecho, más alto que ancho' },
  { k: 'revisar', t: 'Revisar', icono: 'list-checks', ayuda: 'Revisa lo que ya escribiste', ejemplo: '' },
];
export const TIPOS_OBS_IA = { lado: 'Lado', medida: 'Medidas', seguimiento: 'Seguimiento', contradiccion: 'Contradicción', ortografia: 'Ortografía', otro: 'Otro' } as const;
export type TipoObsIa = keyof typeof TIPOS_OBS_IA;
/** Una observación de «Revisar»: dónde, qué y, si se puede, el cambio exacto (buscar → reemplazar). */
export interface ObservacionIaPacs { tipo: TipoObsIa; seccion: keyof TextosInforme; texto: string; buscar: string; reemplazar: string }
export interface RevisionIaPacs { observaciones: ObservacionIaPacs[]; uso: UsoIaPacs; proveedor: string }
