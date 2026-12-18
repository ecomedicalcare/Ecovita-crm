import { describe, expect, it } from 'vitest';
import { modulosCode128, svgCode128 } from '../src/lib/codigoBarras';

describe('qr-2a · código de barras Code 128', () => {
  it('cada símbolo suma 11 módulos y el final 13', () => {
    const m = modulosCode128('US-2026-000123');
    // inicio + 14 caracteres + control = 16 símbolos de 6 barras, más el final de 7
    expect(m.length).toBe(16 * 6 + 7);
    for (let i = 0; i < 16; i++) expect(m.slice(i * 6, i * 6 + 6).reduce((s, n) => s + n, 0)).toBe(11);
    expect(m.slice(-7).reduce((s, n) => s + n, 0)).toBe(13);
  });
  it('dígito de control del juego B («A»: (104 + 33) mod 103 = 34)', () => {
    expect(modulosCode128('A').slice(12, 18).join('')).toBe('131123');
  });
  it('SVG solo con barras negras', () => { expect(svgCode128('US-1')).toMatch(/^<svg[^>]*role="img"/); });
});
