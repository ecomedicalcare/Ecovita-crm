/**
 * Ronda 3 · Mensajes al momento: la pantalla deja una petición abierta y se le contesta en cuanto algo cambia. No lleva datos,
 * solo «hubo cambios»; lo demás se pide como siempre, con su permiso. Va en globalThis porque Next carga cada ruta por
 * separado. Con varios procesos puede no enterarse de un cambio: por eso la pantalla también se actualiza cada 30 segundos.
 */
interface Vivo { v: number; origen: string; esperan: Set<() => void> }
const casa = globalThis as typeof globalThis & { __chatVivo?: Vivo };
const vivo = (): Vivo => (casa.__chatVivo ??= { v: 0, origen: Date.now().toString(36), esperan: new Set() });
export const ESPERA_MS = 25_000;
const MAX_ABIERTAS = 200;

/** Algo cambió en una conversación. */
export function anunciar(): void {
  const x = vivo();
  x.v += 1;
  const l = [...x.esperan];
  x.esperan.clear();
  for (const f of l) f();
}
export const version = () => `${vivo().origen}.${vivo().v}`;

/** Espera hasta que haya algo nuevo desde `desde`. Sin `desde` (la primera vez) contesta enseguida. */
export async function novedades(desde: string, senal?: AbortSignal, ms = ESPERA_MS): Promise<{ v: string }> {
  const x = vivo();
  if (desde && desde === version() && !senal?.aborted && x.esperan.size < MAX_ABIERTAS)
    await new Promise<void>((ok) => {
      const fin = () => { clearTimeout(reloj); x.esperan.delete(fin); senal?.removeEventListener('abort', fin); ok(); };
      const reloj = setTimeout(fin, ms);
      x.esperan.add(fin);
      senal?.addEventListener('abort', fin);
    });
  return { v: version() };
}
