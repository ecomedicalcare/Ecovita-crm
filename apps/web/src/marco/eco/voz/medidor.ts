/**
 * eco-14 (Carlos, 27-dic-2026) · Qué suena ahora mismo, para que la esfera se mueva con la voz de Eco. Lee una copia del audio en
 * el segundo por el que va: la voz sale por su camino de siempre y, si no se puede medir, igual se oye.
 */
export const BANDAS = 36;
/** De 140 a 4,500 Hz, donde está la voz. */
const TROZO = 1024, GRAVE = 140, AGUDO = 32;
export interface Pista { datos: Float32Array; hz: number; /** Para que todas las voces muevan igual. */ fuerza: number }
/** `inventado`: hay frase pero no sonido que medir (Eco escribe, o habla el propio equipo). */
type Fuente = 'inventado' | 'silencio' | { pista: Pista; el: HTMLAudioElement };

let fuente: Fuente = 'inventado', enTurno = false, vuelta = 0;

/** Va a hablar: hasta que suene, la esfera espera callada. */
export const esperarVoz = () => { vuelta++; enTurno = true; fuente = 'silencio'; };
export const soltarVoz = () => { vuelta++; enTurno = false; fuente = 'inventado'; };
/** La voz del equipo no deja medir su sonido. */
export const hablaEquipo = () => { vuelta++; fuente = 'inventado'; };
/** Entre una frase y la próxima hay silencio. */
export const acabaSonido = () => { vuelta++; fuente = enTurno ? 'silencio' : 'inventado'; };

export const pista = (datos: Float32Array, hz: number): Pista => {
  let pico = 0;
  for (const x of datos) pico = Math.max(pico, Math.abs(x));
  return { datos, hz, fuerza: pico ? Math.min(6, 0.6 / pico) : 0 };
};
export async function seguirSonido(el: HTMLAudioElement, que: Blob | string) {
  const id = ++vuelta;
  fuente = 'silencio';
  try {
    const b = typeof que === 'string' ? await fetch(que).then((r) => r.arrayBuffer()) : await que.arrayBuffer();
    if (id !== vuelta) return;
    const a = await new OfflineAudioContext(1, 1, 24_000).decodeAudioData(b);
    if (id === vuelta) fuente = { pista: pista(a.getChannelData(0), a.sampleRate), el };
  } catch { if (id === vuelta) fuente = 'inventado'; }
}

/** Llena `b` con la fuerza de cada banda en el segundo `s` y devuelve qué tan fuerte se habla (0 a 1). */
export function medirPista({ datos, hz, fuerza }: Pista, s: number, b: Float32Array): number {
  const desde = Math.floor(s * hz) - TROZO / 2;
  let suma = 0;
  for (let i = 0; i < TROZO; i++) suma += (datos[desde + i] ?? 0) ** 2;
  const nivel = Math.min(1, Math.sqrt(suma / TROZO) * 5.5 * fuerza);
  if (nivel < 0.03) { b.fill(0); return 0; }
  for (let n = 0; n < b.length; n++) {
    // Goertzel: cuánto hay de un solo tono, sin sacar el espectro entero
    const k = 2 * Math.cos((2 * Math.PI * GRAVE * AGUDO ** (n / (b.length - 1))) / hz);
    let p = 0, q = 0;
    for (let i = 0; i < TROZO; i++) { const r = (datos[desde + i] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / TROZO)) + k * p - q; q = p; p = r; }
    b[n] = Math.min(1, ((Math.sqrt(Math.max(0, p * p + q * q - k * p * q)) / TROZO) * (1 + n * 0.22) * 22 * fuerza) ** 0.62);
  }
  return nivel;
}
/** Un habla de mentira: sílabas de distinto largo y fuerza, con sus pausas. */
export function inventar(s: number, b: Float32Array): number {
  const nivel = Math.sin(s * 0.9) < -0.82 ? 0 : 0.25 + 0.6 * Math.abs(Math.sin(s * 9.3) * Math.sin(s * 3.1 + 1));
  for (let n = 0; n < b.length; n++) b[n] = nivel * (0.45 + 0.35 * Math.sin(n * 0.7 + s * 5) + 0.3 * Math.sin(n * 1.9 - s * 8)) * (1 - n / (b.length * 2));
  return nivel;
}
export function medirVoz(s: number, b: Float32Array): number {
  if (fuente === 'inventado') return inventar(s, b);
  if (fuente !== 'silencio' && !fuente.el.paused && !fuente.el.ended) return medirPista(fuente.pista, fuente.el.currentTime, b);
  b.fill(0);
  return 0;
}
