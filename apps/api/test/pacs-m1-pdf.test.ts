/** pacs-m1 · PAC-3: el envío solo acepta PDF con la marca del informe firmado vigente de cada estudio. */
import { describe, expect, it } from 'vitest';
import { pdfDeCadaEstudio } from '../src/modulos/pacs/envios/huella';

const pdf = (marca: string) => ({ filename: 'x.pdf', content: Buffer.from(`%PDF-1.3\n/Keywords (${marca})\n%%EOF`, 'latin1') });

describe('pacs-m1 · pdfDeCadaEstudio', () => {
  it('un PDF por estudio con su marca: devuelve la huella de cada uno', () => {
    const h = pdfDeCadaEstudio([pdf('ecognia-pacs:aaa'), pdf('ecognia-pacs:bbb')], ['aaa', 'bbb']);
    expect(h).toHaveLength(2);
    expect(h[0]).toMatch(/^[0-9a-f]{16}$/);
    expect(h[0]).not.toBe(h[1]);
  });
  it('PDF sin marca o de otra versión: null (la API responde 409 pdf_ajeno)', () => {
    expect(pdfDeCadaEstudio([pdf('nada')], ['aaa'])).toBeNull();
    expect(pdfDeCadaEstudio([pdf('ecognia-pacs:viejo')], ['aaa'])).toBeNull();
  });
  it('dos PDF del mismo estudio no cubren a otro', () => {
    expect(pdfDeCadaEstudio([pdf('ecognia-pacs:aaa'), pdf('ecognia-pacs:aaa')], ['aaa', 'bbb'])).toBeNull();
  });
});
