/** og-1 · Vista previa del enlace: las etiquetas salen en cada página pública, escapadas y sin datos del paciente (P0). */
import { describe, expect, it, vi } from 'vitest';

const INDEX = '<!doctype html><html><head><meta charset="UTF-8" />\n    <title>Ecognia</title></head><body></body></html>';
vi.mock('node:fs/promises', () => ({ readFile: vi.fn(async () => INDEX) }));
vi.mock('../src/lib/env', () => ({ env: () => ({ APP_URL: 'https://clinica.example/' }) }));
const CFG: Record<string, string> = { clinic_nombre_com: 'Clínica "Sol" <Norte>', clinic_phone: '809-555-0100', clinic_address: 'Calle 1, Santiago' };
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async (k: string, d: string) => CFG[k] ?? d) }));
vi.mock('../src/modulos/marco/identidad', () => ({ logoDeGrupo: vi.fn(async () => 'ecognia:logos/icono.png') }));
const { paginaConVistaPrevia, textosPagina, DOCUMENTOS } = await import('../src/modulos/marco/vistaPrevia');

const meta = (html: string, p: string) => new RegExp(`property="${p}" content="([^"]*)"`).exec(html)?.[1];

describe('og-1: vista previa del enlace', () => {
  it('reserva: título, descripción, imagen absoluta y URL sin la consulta', async () => {
    const h = await paginaConVistaPrevia('reservar', '', '/reservar');
    expect(h).toContain('<title>Reserve su cita · Clínica &quot;Sol&quot; &lt;Norte&gt;</title>');
    expect(meta(h, 'og:url')).toBe('https://clinica.example/reservar');
    expect(meta(h, 'og:image')).toMatch(/^https:\/\/clinica\.example\/api\/publico\/og\?t=reservar&amp;v=[0-9a-f]{10}$/);
    expect(h).not.toContain('<Norte>');
  });

  it('validar: solo el tipo de documento y la clínica, nunca el código ni datos del paciente', async () => {
    for (const d of Object.keys(DOCUMENTOS)) {
      const h = await paginaConVistaPrevia('validar', d, `/validar/${d}`);
      expect(meta(h, 'og:title')).toContain(DOCUMENTOS[d]);
      expect(h).not.toMatch(/[?&]c=/);
    }
    const x = textosPagina('validar', 'no-existe');
    expect(x.nombreDoc).toBe('Documento');
  });
});
