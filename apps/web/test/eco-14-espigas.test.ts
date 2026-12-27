/** eco-14 · La esfera se mueve con lo que de verdad suena: el silencio la deja quieta y cada tono levanta sus propias puntas. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BANDAS, acabaSonido, esperarVoz, inventar, medirPista, medirVoz, pista, seguirSonido, soltarVoz } from '../src/marco/eco/voz/medidor';

const HZ = 24_000, tono = (f: number, a = 0.5) => Float32Array.from({ length: HZ }, (_, i) => a * Math.sin((2 * Math.PI * f * i) / HZ));
const b = new Float32Array(BANDAS), mayor = () => b.indexOf(Math.max(...b));
beforeEach(() => { soltarVoz(); b.fill(0); });

describe('medir la voz', () => {
  it('sin sonido no hay puntas', () => { expect(medirPista(pista(new Float32Array(HZ), HZ), 0.5, b)).toBe(0); expect(Math.max(...b)).toBe(0); });
  it('un tono agudo levanta puntas más arriba que uno grave', () => {
    medirPista(pista(tono(200), HZ), 0.5, b); const grave = mayor();
    medirPista(pista(tono(2000), HZ), 0.5, b); expect(mayor()).toBeGreaterThan(grave + 10);
  });
  it('una voz bajita mueve igual que una fuerte', () => expect(medirPista(pista(tono(300, 0.12), HZ), 0.5, b)).toBeCloseTo(medirPista(pista(tono(300, 0.6), HZ), 0.5, b), 2));
  it('después del final no queda nada', () => expect(medirPista(pista(tono(300), HZ), 5, b)).toBe(0));
  it('lo inventado siempre va de 0 a 1', () => { for (let s = 0; s < 30; s += 0.05) { const n = inventar(s, b); expect(n >= 0 && n <= 1).toBe(true); expect(Math.max(...b)).toBeLessThanOrEqual(1.1); } });
});

describe('qué se mide', () => {
  const el = { paused: false, ended: false, currentTime: 0.5 } as HTMLAudioElement;
  const audio = (mal = false) => vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = () => (mal ? Promise.reject(new Error('no')) : Promise.resolve({ getChannelData: () => tono(300), sampleRate: HZ })); });
  it('mientras escribe se inventa; mientras prepara la voz, calla', () => { expect(medirVoz(0.2, b)).toBeGreaterThan(0); esperarVoz(); expect(medirVoz(0.2, b)).toBe(0); });
  it('sigue el audio, y entre frase y frase calla', async () => {
    audio(); esperarVoz(); await seguirSonido(el, new Blob(['x']));
    expect(medirVoz(0, b)).toBeGreaterThan(0.5);
    acabaSonido(); expect(medirVoz(0.2, b)).toBe(0);
  });
  it('si no se puede medir, se inventa', async () => { audio(true); esperarVoz(); await seguirSonido(el, new Blob(['x'])); expect(medirVoz(0.2, b)).toBeGreaterThan(0); });
  it('si la persona la calla mientras se prepara, no revive', async () => { audio(); esperarVoz(); const p = seguirSonido({ ...el, currentTime: 9 }, new Blob(['x'])); soltarVoz(); await p; expect(medirVoz(0.2, b)).toBeGreaterThan(0); });
});
