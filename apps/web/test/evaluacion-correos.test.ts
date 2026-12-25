import { describe, expect, it } from 'vitest';
import { correosOk, lapso } from '../src/modulos/evaluaciones/util';

describe('correosOk (BTN-008: no se envía con un correo inválido)', () => {
  it('acepta uno o varios correos bien escritos', () => {
    expect(correosOk('a@clinica.com', 1)).toBe(true);
    expect(correosOk(' a@x.com, b@y.do; c@z.com ', 10)).toBe(true);
  });
  it('rechaza vacío, mal escrito, uno malo entre buenos y más del máximo', () => {
    expect(correosOk('  ', 1)).toBe(false);
    expect(correosOk('noescorreo', 1)).toBe(false);
    expect(correosOk('a@x.com, malo', 10)).toBe(false);
    expect(correosOk('a@x.com, b@x.com', 1)).toBe(false);
  });
});

describe('lapso', () => {
  it('cuenta días de calendario', () => {
    expect(lapso('2026-12-25 01:00:00', '2026-12-25 23:00:00')).toBe('el mismo día');
    expect(lapso('2026-12-24 23:00:00', '2026-12-25 01:00:00')).toBe('1 día');
    expect(lapso('2026-01-10', '2026-04-10')).toBe('3 meses');
  });
});
