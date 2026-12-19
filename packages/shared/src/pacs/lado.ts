/**
 * pacs-m1 · PAC-7 (F2, invariante I10; Carlos, 19-dic-2026): el lado del estudio (derecho, izquierdo o bilateral; vacío =
 * no aplica) se ve en la lista, el estudio, el collage y el informe. Al firmar, si el texto del informe solo nombra el
 * otro lado, se avisa antes (seguridad del paciente: un informe del lado equivocado).
 */
export const LADOS_PACS = ['derecho', 'izquierdo', 'bilateral'] as const;
export type LadoPacs = (typeof LADOS_PACS)[number];
export const LADO_PACS: Record<LadoPacs, { l: string; corto: string }> = {
  derecho: { l: 'Derecho', corto: 'Der.' },
  izquierdo: { l: 'Izquierdo', corto: 'Izq.' },
  bilateral: { l: 'Bilateral', corto: 'Bilat.' },
};
export const esLadoPacs = (v: unknown): v is LadoPacs => typeof v === 'string' && (LADOS_PACS as readonly string[]).includes(v);

const sinTildes = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const nombra = (t: string, raiz: 'derech' | 'izquierd') => new RegExp(`\\b${raiz}[oa]s?\\b`).test(t);

/**
 * Devuelve el aviso si el texto del informe contradice el lado del estudio, o null si cuadra o no se puede saber.
 * Derecho o izquierdo: avisa si el texto nombra solo el otro lado. Bilateral: avisa si el texto nombra un solo lado.
 */
export function ladoDiscrepa(lado: LadoPacs | null | undefined, texto: string): string | null {
  if (!lado) return null;
  const t = sinTildes(texto.replace(/<[^>]*>/g, ' '));
  const der = nombra(t, 'derech'), izq = nombra(t, 'izquierd');
  if (lado === 'derecho' && izq && !der) return 'El estudio es del lado DERECHO, pero el informe solo menciona el lado izquierdo.';
  if (lado === 'izquierdo' && der && !izq) return 'El estudio es del lado IZQUIERDO, pero el informe solo menciona el lado derecho.';
  if (lado === 'bilateral' && der !== izq) return `El estudio es BILATERAL, pero el informe solo menciona el lado ${der ? 'derecho' : 'izquierdo'}.`;
  return null;
}
