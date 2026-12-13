import { IDENTIDAD_DEF, PAPELES_LOGO, type IdentidadDocs } from '@ecovita/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// logo-3: la identidad llega con el marco; aquí se cambia a mano para probar cada caso sin la caché real.
let ident: IdentidadDocs = IDENTIDAD_DEF;
vi.mock('../src/lib/consulta', () => ({ leerConsulta: () => ({ clinica: { identidad: ident } }) }));
const { filaLogo, imgLogo, partesMembrete } = await import('../src/lib/logoDoc');

const mm = (html: string, prop: string) => Number(new RegExp(`${prop}:([\\d.]+)mm`).exec(html)?.[1]);

describe('logo-3: el logo en los impresos', () => {
  beforeEach(() => { ident = { ...IDENTIDAD_DEF, grupos: { ...IDENTIDAD_DEF.grupos } }; });

  it('respeta el tope de ancho y alto de cada papel', () => {
    ident = { ...ident, ancho: 60, alto: 40 };
    for (const [papel, [, , ancho, alto]] of Object.entries(PAPELES_LOGO)) {
      const img = imgLogo('x.png', 'clinicos', papel as keyof typeof PAPELES_LOGO);
      expect(mm(img, 'width')).toBeLessThanOrEqual(ancho);
      expect(mm(img, 'max-height')).toBeLessThanOrEqual(alto);
    }
  });

  it('no sale si su grupo está apagado o no hay logo', () => {
    ident.grupos.facturas = false;
    expect(imgLogo('x.png', 'facturas', 'carta')).toBe('');
    expect(imgLogo(null, 'clinicos', 'carta')).toBe('');
    expect(partesMembrete('')).toEqual({ arriba: '', izq: '', der: '' });
    expect(filaLogo('')).toBe('');
  });

  it('blanco y negro solo en los tickets térmicos y solo si está pedido', () => {
    expect(imgLogo('x.png', 'tickets', 't58')).toContain('grayscale(1)');
    expect(imgLogo('x.png', 'clinicos', 'carta')).not.toContain('grayscale');
    ident.bn = false;
    expect(imgLogo('x.png', 'tickets', 't80')).not.toContain('grayscale');
  });

  it('la posición elige la celda del membrete y la alineación del ticket', () => {
    const img = imgLogo('x.png', 'clinicos', 'carta');
    expect(partesMembrete(img).izq).toContain('<td');
    ident.alinear = 'derecha';
    expect(partesMembrete(img)).toMatchObject({ izq: '', arriba: '' });
    expect(filaLogo(img)).toContain('text-align:right');
    ident.alinear = 'centro';
    expect(partesMembrete(img).arriba).toContain('text-align:center');
  });

  it('escapa la ruta del logo', () => {
    expect(imgLogo('a"><script>', 'clinicos', 'carta')).not.toContain('"><script>');
  });
});
