import { beforeEach, describe, expect, it } from 'vitest';

// Entorno mínimo de navegador para kit/tema.ts (vitest corre en node)
const guardado = new Map<string, string>();
let sistemaOscuro = false;
const atributos = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) },
  window: Object.assign(new EventTarget(), { matchMedia: () => ({ matches: sistemaOscuro, addEventListener() {} }), setInterval: () => 0 }),
  document: { documentElement: { setAttribute: (k: string, v: string) => void atributos.set(k, v), removeAttribute: (k: string) => void atributos.delete(k) }, querySelector: () => null },
  getComputedStyle: () => ({ getPropertyValue: () => '' }),
  CustomEvent: class extends Event { constructor(t: string, public detail?: unknown) { super(t); } },
});
const { aplicarTema, temaAutomatico } = await import('../src/kit/tema');
const a = (h: number) => new Date(2026, 11, 28, h, 0);

// Auditoría de interfaz MAR-001/002 (27-dic-2026): «Automático» quedaba oscuro al día siguiente y pasaba a claro de madrugada
describe('tema · regla automática', () => {
  beforeEach(() => { guardado.clear(); sistemaOscuro = false; });
  it('de 18:00 a 6:00 es oscuro, también de madrugada', () => {
    expect(temaAutomatico(a(18))).toBe('dark');
    expect(temaAutomatico(a(2))).toBe('dark');
    expect(temaAutomatico(a(5))).toBe('dark');
  });
  it('de día sigue al sistema', () => {
    expect(temaAutomatico(a(6))).toBe('light');
    expect(temaAutomatico(a(15))).toBe('light');
    sistemaOscuro = true;
    expect(temaAutomatico(a(15))).toBe('dark');
  });
  it('lo automático no se guarda; lo manual sí', () => {
    aplicarTema('dark');
    expect(guardado.has('user-theme-preference')).toBe(false);
    aplicarTema('dark', true);
    expect(guardado.get('user-theme-preference')).toBe('dark');
    expect(guardado.get('user-theme-manual')).toBe('true');
  });
});
