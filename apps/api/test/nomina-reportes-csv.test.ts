/** nom-9 · SEG-1: el CSV de los reportes no deja pasar fórmulas de Excel. Datos ficticios. */
import { describe, expect, it, vi } from 'vitest';

vi.mock('../src/modulos/acceso/registro', () => ({}));
vi.mock('../src/modulos/nomina/reportes', () => ({ verReporte: vi.fn() }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));

const { csvReporte } = await import('../src/modulos/nomina/reportes-exportar');

describe('nom-9: CSV de los reportes', () => {
  it('escapa = + - @ al inicio de cada texto', () => {
    const fila = { nombre: '=HYPERLINK("http://x.invalid","Ver")', tipo: '+1', descripcion: '@SUMA(1)', numero: '-2', vence: '2027-01-10', dias: 26, estado: 'por_vencer' };
    const [, linea] = csvReporte({ tipo: 'vencimientos', vencimientos: [fila] } as never);
    expect(linea).toContain(`"'=HYPERLINK(""http://x.invalid"",""Ver"")"`);
    expect(linea).toContain(`"'+1"`);
    expect(linea).toContain(`"'@SUMA(1)"`);
    expect(linea).toContain(`"'-2"`);
  });
});
