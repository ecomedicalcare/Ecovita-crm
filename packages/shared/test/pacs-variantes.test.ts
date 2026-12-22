import { describe, expect, it } from 'vitest';
import { camposDe, conservarCampos, htmlCampo, type CampoPacs } from '../src/pacs';

const num = (o: Partial<Extract<CampoPacs, { t: 'numero' }>>): CampoPacs => ({ id: 'c1', t: 'numero', u: ['cm', 'mm'], un: 'cm', v: null, ...o });
const lista = (o: Partial<Extract<CampoPacs, { t: 'lista' }>>): CampoPacs => ({ id: 'c2', t: 'lista', op: ['homogénea', 'heterogénea'], d: 0, libre: false, v: 'homogénea', ...o });

describe('inf-3b · variantes ligadas', () => {
  it('pasa los valores por id o por nombre y tipo', () => {
    const actual = `<p>${htmlCampo(num({ id: 'a', et: 'Lóbulo derecho', v: 45, un: 'mm' }))} ${htmlCampo(lista({ id: 'c2', v: 'heterogénea' }))}</p>`;
    const nuevo = `<p>Nódulo. ${htmlCampo(num({ id: 'x', et: 'lóbulo derecho' }))} ${htmlCampo(lista({ id: 'c2' }))}</p>`;
    const cs = camposDe(conservarCampos(nuevo, actual));
    expect(cs[0]).toMatchObject({ id: 'x', v: 45, un: 'mm' });
    expect(cs[1]).toMatchObject({ v: 'heterogénea' });
  });
  it('no pasa lo que no cabe: otro tipo, unidad no permitida u opción que no existe', () => {
    const actual = `<p>${htmlCampo(num({ id: 'c1', v: 3, un: 'mm' }))} ${htmlCampo(lista({ id: 'c2', libre: true, v: 'con quistes' }))}</p>`;
    const nuevo = `<p>${htmlCampo(num({ id: 'c1', u: ['cm'], un: 'cm' }))} ${htmlCampo(lista({ id: 'c2' }))}</p>`;
    const cs = camposDe(conservarCampos(nuevo, actual));
    expect(cs[0]).toMatchObject({ v: null, un: 'cm' });
    expect(cs[1]).toMatchObject({ v: 'homogénea' });
  });
  it('sin campos en el texto actual devuelve la variante igual', () => {
    expect(conservarCampos('<p>Normal.</p>', '<p>Algo</p>')).toBe('<p>Normal.</p>');
  });
});
