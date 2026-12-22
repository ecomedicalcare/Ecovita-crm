import { describe, expect, it } from 'vitest';
import { consultaBarra, fraseSchema, frasesPara, type FrasePacs } from '../src/pacs/frases';

const f = (o: Partial<FrasePacs>): FrasePacs => ({ id: 1, atajo: 'x', titulo: 'X', html: '<p>x</p>', modalidad: null, seccion: null, activa: true, orden: 0, ...o });

describe('inf-4 · frases rápidas', () => {
  it('reconoce el atajo después de «/» al inicio o tras un espacio', () => {
    expect(consultaBarra('/')).toBe('');
    expect(consultaBarra('Se observa /qui')).toBe('qui');
    expect(consultaBarra('Se observa /adenopatía')).toBe('adenopatía');
    expect(consultaBarra('2/3')).toBeNull();
    expect(consultaBarra('/quiste simple')).toBeNull();
  });
  it('filtra por modalidad, sección y activa; ordena por coincidencia y especificidad', () => {
    const l = [
      f({ id: 1, atajo: 'quiste', modalidad: null }),
      f({ id: 2, atajo: 'quiste', modalidad: 'ECO', seccion: 'hallazgos' }),
      f({ id: 3, atajo: 'quiste', modalidad: 'RX' }),
      f({ id: 4, atajo: 'adenopatia', titulo: 'Quiste no', activa: false }),
      f({ id: 5, atajo: 'normal', titulo: 'Tiroides normal', seccion: 'conclusion' }),
    ];
    expect(frasesPara(l, { consulta: 'qui', modalidad: 'ECO', seccion: 'hallazgos' }).map((x) => x.id)).toEqual([2, 1]);
    expect(frasesPara(l, { consulta: 'Tiro', modalidad: 'ECO', seccion: 'conclusion' }).map((x) => x.id)).toEqual([5]);
    expect(frasesPara(l, { consulta: 'tiro', modalidad: 'ECO', seccion: 'hallazgos' })).toEqual([]);
    expect(frasesPara(l, { consulta: 'QUÍ' }).map((x) => x.id)).toEqual([2, 3, 1]);
  });
  it('valida el atajo sin espacios', () => {
    expect(fraseSchema.safeParse({ atajo: 'quiste simple', titulo: 'Q', html: '', modalidad: null, seccion: null }).success).toBe(false);
    expect(fraseSchema.safeParse({ atajo: 'quiste-2', titulo: 'Q', html: '<p>a</p>', modalidad: 'ECO', seccion: 'hallazgos' }).success).toBe(true);
  });
});
