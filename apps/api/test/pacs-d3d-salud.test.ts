/** pacs-d3d · los avisos del puente en la lista de PACS. */
import { describe, expect, it } from 'vitest';
import { alertasPuente } from '@ecovita/shared';

const ahora = Date.parse('2026-12-23T14:00:00Z');
const p = (min: number | null, cola = 0, err: string | null = null) => ({ nombre: 'Clínica', cola, ultimo_error: err,
  ultima_conexion: min === null ? null : new Date(ahora - min * 60_000).toISOString() });

describe('alertasPuente', () => {
  it('sin latido en 10 minutos avisa; con latido reciente no', () => {
    expect(alertasPuente([p(3)], 0, ahora)).toEqual([]);
    expect(alertasPuente([p(25)], 0, ahora)[0]).toMatchObject({ tipo: 'sin_senal', titulo: expect.stringContaining('25 min') });
    expect(alertasPuente([p(180)], 0, ahora)[0]?.titulo).toContain('3 h');
  });
  it('un puente que nunca se conectó no avisa (todavía no se instala)', () => {
    expect(alertasPuente([p(null)], 0, ahora)).toEqual([]);
  });
  it('cola con error es «atascado» y la bandeja dice cuántas imágenes', () => {
    const a = alertasPuente([p(1, 4, 'HTTP 500')], 2, ahora);
    expect(a.map((x) => x.tipo)).toEqual(['atascado', 'bandeja']);
    expect(a[1]?.titulo).toBe('Hay 2 imágenes del equipo sin asignar');
  });
});
