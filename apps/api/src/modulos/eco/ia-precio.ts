/**
 * eco-7 · Lo que cobra cada modelo, en dólares por millón de tokens [entrada, salida] (lista de Anthropic, 10-dic-2026; las de
 * OpenAI y Google, 1-ene-2027; gemini-2.5-flash ya no está en la suya y se cuenta como el flash de ahora). Un modelo que no está
 * aquí se cuenta con el precio más alto: el tope se puede llenar antes de tiempo, nunca después.
 */
const PRECIOS: Readonly<Record<string, readonly [number, number]>> = {
  'claude-fable-5-2': [8, 40], 'claude-opus-5-6': [4, 20], 'claude-opus-5-5': [4, 20], 'claude-opus-5': [5, 25], 'claude-opus-4-8': [5, 25],
  'claude-sonnet-5-6': [2, 10], 'claude-sonnet-5-5': [2, 10], 'claude-sonnet-5': [2, 10], 'claude-sonnet-4-6': [3, 15],
  'claude-haiku-5-5': [0.1, 0.5], 'claude-haiku-4-5': [1, 5],
  'gpt-6.1-terra': [1, 5], 'gpt-6-luna': [0.1, 0.5],
  'gemini-3.8-flash': [1.5, 7.5], 'gemini-3.5-flash-lite': [0.3, 2.5], 'gemini-2.5-pro': [2.5, 15], 'gemini-2.5-flash': [1.5, 7.5],
};
const MAS_ALTO = [10, 50] as const;
export const conocePrecio = (modelo: string) => Object.hasOwn(PRECIOS, modelo);

export function costoUsd(modelo: string, entrada: number, salida: number): number {
  const [e, s] = conocePrecio(modelo) ? PRECIOS[modelo]! : MAS_ALTO;
  return Math.ceil(entrada * e + salida * s) / 1_000_000;
}
/** Una pregunta corriente de una conversación: las reglas, lo hablado y una respuesta de media página. */
export const costoTipico = (modelo: string) => (conocePrecio(modelo) ? costoUsd(modelo, 7000, 900) : null);

/** eco-7b · Los que saben buscar en internet, y lo que cobran por cada búsqueda (listas de dic-2026; en Gemini, la más alta). */
export const BUSCAN: ReadonlySet<string> = new Set(['claude', 'gemini']);
export const costoBusqueda = (proveedor: string) => (proveedor === 'gemini' ? 0.035 : 0.01);
