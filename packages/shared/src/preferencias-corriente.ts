/**
 * Corriente de fondo (Carlos, 25-nov-2026; la red neuronal es la primera y la predeterminada desde el 8-dic-2026): el estilo (la de siempre, líneas de datos, aurora o partículas) y su color en
 * degradado para claro y para oscuro. Sin color propio: en claro un neutro gris azulado que se nota sin cansar la vista;
 * en oscuro, el de la paleta. «Restablecer corriente» vuelve a esos predeterminados.
 */
export type EstiloCorriente = 'flujo' | 'lineas' | 'aurora' | 'particulas' | 'neuronal';
export interface CorrientePz { estilo: EstiloCorriente; claro: [string, string] | null; oscuro: [string, string] | null }
export const CORRIENTE_DEF: CorrientePz = { estilo: 'neuronal', claro: null, oscuro: null };
export const ESTILOS_CORRIENTE: [EstiloCorriente, string, string][] = [
  ['neuronal', 'Red neuronal Ecognia', 'Nodos que se conectan y pulsan, como una IA pensando'],
  ['flujo', 'Corriente suave', 'Luces que fluyen en bucle'],
  ['lineas', 'Líneas de datos', 'Trazos finos como viento o impulsos; muy ligero'],
  ['aurora', 'Aurora', 'Manchas de luz difusas que se mueven despacio'],
  ['particulas', 'Partículas', 'Miles de puntos que fluyen; gasta más batería'],
];
/** Neutro del modo claro (gris azulado). */
export const CORRIENTE_NEUTRA_CLARO: [string, string] = ['#64748b', '#94a3b8'];
const HEX = /^#[0-9a-f]{6}$/i;
const par = (v: unknown): [string, string] | null => (Array.isArray(v) && v.length === 2 && HEX.test(String(v[0])) && HEX.test(String(v[1])) ? [String(v[0]), String(v[1])] : null);
export function sanearCorriente(v: unknown): CorrientePz {
  const e = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const estilo = ESTILOS_CORRIENTE.some(([k]) => k === e.estilo) ? e.estilo as EstiloCorriente : 'neuronal';
  return { estilo, claro: par(e.claro), oscuro: par(e.oscuro) };
}
