import type { FallaBancoIa } from './ia-banco.js';

/**
 * ia-inf-4 (plan-informe-pacs §C2.5 y §C4, decisión E8).
 * - Casos parecidos: informes firmados de la clínica del mismo tipo de estudio, como ejemplo de estilo. Antes de salir
 *   del servidor se les quita el nombre, el apellido, la cédula, el pasaporte, los teléfonos y las fechas.
 * - Medición contra el banco: cada caso del banco pasa por el proveedor y se califica con calificarIa.
 */
const ESC = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Texto sin datos que identifiquen al paciente. `nombres`: nombre y apellido(s) del paciente del informe. */
export function anonimizarIa(texto: string, nombres: string[] = [], documentos: string[] = []): string {
  let t = texto;
  const palabras = [...new Set(nombres.flatMap((n) => n.split(/\s+/)).map((p) => p.trim()).filter((p) => p.length >= 3))];
  for (const p of palabras) t = t.replace(new RegExp(`(?<![\\p{L}])${ESC(p)}(?![\\p{L}])`, 'giu'), '[paciente]');
  for (const d of documentos.map((x) => x.trim()).filter((x) => x.length >= 5)) t = t.replace(new RegExp(ESC(d), 'gi'), '[documento]');
  return t
    .replace(/\b\d{3}-?\d{7}-?\d\b/g, '[documento]')
    .replace(/(?:\+?1[\s-]?)?\(?8[024]9\)?[\s-]?\d{3}[\s-]?\d{4}\b/g, '[teléfono]')
    .replace(/\b\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/g, '[fecha]');
}

/** Resultado de un caso del banco en una medición. */
export interface ResultadoCasoIa { id: string; tipo: string; clase: 'normal' | 'patologica'; ok: boolean; fallas: FallaBancoIa[]; error?: string }
export interface MedicionIaPacs {
  id: number; proveedor: string; modelo: string; estado: 'corriendo' | 'lista' | 'error';
  total: number; hechos: number; aprobados: number; tokens: number; creado: string; terminado: string | null; resultados: ResultadoCasoIa[];
}
