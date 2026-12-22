import { describe, expect, it } from 'vitest';
import { avisoFirma, htmlCampo, type CampoPacs } from '../src/pacs';

const num = (o: Partial<Extract<CampoPacs, { t: 'numero' }>>): CampoPacs => ({ id: 'c1', t: 'numero', u: ['cm', 'mm'], un: 'cm', v: null, ...o });

describe('inf-4 · aviso antes de firmar', () => {
  it('lista obligatorios vacíos primero, luego vacíos y fuera de rango, con su sección', () => {
    const t = {
      hallazgos: `<p>Riñón ${htmlCampo(num({ id: 'a', et: 'Riñón derecho', v: 14, r: { min: 9, max: 12, u: 'cm' } }))} y ${htmlCampo(num({ id: 'b', et: 'Bazo' }))}</p>`,
      conclusion: `<p>${htmlCampo({ id: 'c', t: 'texto', et: 'Diagnóstico', ob: true, max: 80, v: '' })}</p>`,
    };
    expect(avisoFirma(t)).toEqual([
      { seccion: 'conclusion', titulo: 'Impresión diagnóstica', nombre: 'Diagnóstico', motivo: 'obligatorio' },
      { seccion: 'hallazgos', titulo: 'Hallazgos', nombre: 'Bazo', motivo: 'vacio' },
      { seccion: 'hallazgos', titulo: 'Hallazgos', nombre: 'Riñón derecho', motivo: 'rango', valor: '14 cm' },
    ]);
  });
  it('sin campos no hay aviso', () => {
    expect(avisoFirma({ hallazgos: '<p>Normal.</p>' })).toEqual([]);
  });
});
