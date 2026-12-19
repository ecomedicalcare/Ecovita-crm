/**
 * doc-4a: el diseño de siempre del informe de PACS y de la evaluación médica con el motor de bloques. Lo que necesita el
 * navegador (repartir en hojas, encabezado y pie en cada hoja) lo prueba la e2e 22.
 */
import { describe, expect, it } from 'vitest';
import { PIEZAS_SISTEMA, plantillaDocSchema, type PlantillaDoc } from '@ecovita/shared';
import { aBloques, aTipTap } from '../src/kit/documento/convertir';
import { PIEZAS_EVAL, PIEZAS_PACS, disenoEval, disenoPacs, piePieza } from '../src/modulos/evaluaciones/pdf/diseno';

const usadas = (d: PlantillaDoc) => new Set([...JSON.stringify(d).matchAll(/"pieza":"(\w+)"/g)].map((m) => m[1]));

describe('doc-4a · hoja del informe de PACS y de la evaluación', () => {
  for (const [nombre, diseno, piezas] of [['evaluación', disenoEval, PIEZAS_EVAL], ['informe de PACS', disenoPacs, PIEZAS_PACS]] as const) {
    it(`el diseño de siempre de ${nombre} es válido y vuelve igual de TipTap`, () => {
      const d = diseno();
      expect(plantillaDocSchema.safeParse(d).success).toBe(true);
      for (const z of ['encabezado', 'cuerpo', 'pie'] as const) expect(aBloques(aTipTap(d[z]))).toEqual(d[z]);
    });
    it(`${nombre}: usa todas sus piezas, y solo piezas conocidas`, () => {
      const d = diseno();
      expect(usadas(d)).toEqual(new Set(piezas));
      for (const p of piezas) expect(PIEZAS_SISTEMA[p]).toBeTruthy();
    });
    it(`${nombre}: el pie de página va en el pie y el cuerpo empieza con el membrete, como la hoja de siempre`, () => {
      const d = diseno();
      expect(d.encabezado).toEqual([]);
      expect(d.pie).toEqual([{ tipo: 'sistema', pieza: 'pie' }]);
      expect(d.cuerpo[0]).toEqual({ tipo: 'sistema', pieza: 'membrete' });
    });
  }
  it('la evaluación conserva su letra de 9 pt y el informe la de 9,5 pt', () => {
    expect(disenoEval().pagina.tamano).toBe(9);
    expect(disenoPacs().pagina.tamano).toBe(9.5);
  });
  it('la línea del pie deja el número de página para llenarlo al repartir', () => {
    expect(piePieza('Clínica', 'COD-1')).toBe('<div class="dz-pie"><span>Clínica</span><span>COD-1</span><span class="pg"></span></div>');
  });
});
