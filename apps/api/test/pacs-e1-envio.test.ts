/** pacs-e1: qué imágenes van en el envío (I11) y que el adjunto sea un PDF de verdad (PAC-12). */
import { describe, expect, it } from 'vitest';
import { elegirArchivos, esPdf } from '../src/modulos/pacs/envios/seleccion';
import { pdfDeCadaEstudio } from '../src/modulos/pacs/envios/huella';

const a = (id: number, nombre = `f${id}.jpg`) => ({ id, nombre, bytes: 1000 });
const est = [
  { id: 7, numero: 'EST-0007', collages: [a(1, 'collage_1.png'), a(2, 'collage_2.png'), a(3, 'collage_3.png')], imagenes: [a(10), a(11, 'g.JPEG')] },
  { id: 8, numero: 'EST-0008', collages: [], imagenes: [a(20, 'h.png')] },
];

describe('pacs-e1 · elegirArchivos', () => {
  it('sin lista: todos los del modo, con nombre legible', () => {
    const r = elegirArchivos(est, 'collages', null);
    expect(r.elegidos.map((x) => x.archivo.id)).toEqual([1, 2, 3]);
    expect(r.elegidos.map((x) => x.nombre)).toEqual(['EST-0007_collage-01.png', 'EST-0007_collage-02.png', 'EST-0007_collage-03.png']);
  });
  it('imágenes de varios estudios, numeradas por estudio', () => {
    expect(elegirArchivos(est, 'imagenes', null).elegidos.map((x) => x.nombre)).toEqual(['EST-0007_img-01.jpg', 'EST-0007_img-02.jpg', 'EST-0008_img-01.png']);
  });
  it('con lista: solo las marcadas; las ajenas se devuelven', () => {
    const r = elegirArchivos(est, 'imagenes', [11, 20, 99, 1]);
    expect(r.elegidos.map((x) => x.archivo.id)).toEqual([11, 20]);
    expect(r.ajenos).toEqual([99, 1]);
  });
  it('solo el informe: nada', () => {
    expect(elegirArchivos(est, 'ninguna', null).elegidos).toEqual([]);
  });
});

describe('pacs-e1 · PAC-12', () => {
  const pdf = (cuerpo: string) => Buffer.from(cuerpo, 'latin1');
  it('esPdf pide la cabecera y el final', () => {
    expect(esPdf(pdf('%PDF-1.7\n/Keywords (x)\n%%EOF\n'))).toBe(true);
    expect(esPdf(pdf('<html>ecognia-pacs:aaa %%EOF</html>'))).toBe(false);
    expect(esPdf(pdf('%PDF-1.7\n/Keywords (ecognia-pacs:aaa) sin final'))).toBe(false);
  });
  it('un HTML con la marca no pasa como informe', () => {
    expect(pdfDeCadaEstudio([{ content: pdf('<html>ecognia-pacs:aaa</html>%%EOF') }], ['aaa'])).toBeNull();
  });
});

describe('pacs-e1 · bitácora de lo quitado', () => {
  it('las desmarcadas quedan como quitadas', () => {
    expect(elegirArchivos(est, 'collages', [2]).quitados).toEqual([1, 3]);
    expect(elegirArchivos(est, 'collages', null).quitados).toEqual([]);
  });
});
