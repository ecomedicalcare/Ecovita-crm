/** doc-1: lo que se edita en TipTap y la lista de bloques guardada van y vuelven sin perder nada (y sin dejar pasar extras). */
import { describe, expect, it } from 'vitest';
import { certificadoEjemplo, plantillaDocSchema, type Bloque } from '@ecovita/shared';
import { aBloques, aTipTap, docTipTap } from '../src/kit/documento/convertir';

describe('convertir TipTap ↔ bloques', () => {
  it('el certificado de ejemplo vuelve igual en sus tres zonas', () => {
    const pl = certificadoEjemplo('carta');
    for (const z of ['encabezado', 'cuerpo', 'pie'] as const) expect(aBloques(aTipTap(pl[z]))).toEqual(pl[z]);
  });
  it('listas, tablas, columnas de 3 y saltos también', () => {
    const p = (v: string): Bloque => ({ tipo: 'parrafo', contenido: [{ t: 'texto', v }] });
    const bs: Bloque[] = [
      { tipo: 'lista', ordenada: true, items: [[p('uno')], [p('dos')]] },
      { tipo: 'tabla', encabezado: true, filas: [[[p('A')], [p('B')]], [[p('1')], [p('2')]]] },
      { tipo: 'columnas', columnas: [[p('a')], [p('b')], [p('c')]] },
      { tipo: 'salto' }, { tipo: 'espacio', alto: 12 }, { tipo: 'linea', estilo: 'doble' },
    ];
    expect(aBloques(aTipTap(bs))).toEqual(bs);
  });
  it('descarta lo que el formato no conoce y deja una plantilla válida', () => {
    const tt = [
      { type: 'codeBlock', content: [{ type: 'text', text: 'x' }] },
      { type: 'paragraph', attrs: { textAlign: 'center', onclick: 'x' }, content: [{ type: 'text', text: 'hola', marks: [{ type: 'textStyle', attrs: { color: 'red;x', fontSize: '99pt' } }, { type: 'link' }] }] },
    ];
    const bs = aBloques(tt);
    expect(bs).toEqual([{ tipo: 'parrafo', alin: 'centro', contenido: [{ t: 'texto', v: 'hola' }] }]);
    expect(plantillaDocSchema.safeParse({ ...certificadoEjemplo(), cuerpo: bs }).success).toBe(true);
  });
  it('una zona vacía da un párrafo para que TipTap pueda escribir', () => {
    expect(docTipTap([])).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] });
  });
});
