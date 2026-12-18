import { describe, expect, it } from 'vitest';
import { ALFABETO_CLAVE, claveVisible, esNumeroVisita, normalizarClave, numeroVisita, rutaPortal } from '../src/visitas';

describe('qr-2a · clave y número de visita', () => {
  it('la clave no lleva letras que se confundan', () => { for (const x of '01OIL') expect(ALFABETO_CLAVE).not.toContain(x); });
  it('normaliza lo que escribe el paciente', () => {
    expect(normalizarClave(' k7mp-4xq9 ')).toBe('K7MP4XQ9');
    expect(normalizarClave('K7MP4XQ')).toBeNull();
    expect(normalizarClave('K7MP4XQ0')).toBeNull();
    expect(claveVisible('K7MP4XQ9')).toBe('K7MP-4XQ9');
  });
  it('número de visita con su forma', () => {
    expect(numeroVisita(2026, 123)).toBe('V-2026-000123');
    expect(esNumeroVisita('v-2026-000123')).toBe(true);
    expect(esNumeroVisita('V-26-1')).toBe(false);
  });
  it('la clave va en el fragmento del enlace, no en la ruta', () => {
    expect(rutaPortal('V-2026-000123', 'K7MP4XQ9')).toBe('/portal/V-2026-000123#k=K7MP4XQ9');
    expect(rutaPortal('V-2026-000123')).toBe('/portal/V-2026-000123');
  });
});
