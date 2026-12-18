/** doc-2: las piezas del sistema y los anchos de columna pasan por TipTap sin perderse; el diseño por defecto y el papel. */
import { describe, expect, it } from 'vitest';
import { plantillaDocSchema } from '@ecovita/shared';
import { aBloques, aTipTap } from '../src/kit/documento/convertir';
import { cambiarPapel, disenoBase } from '../src/modulos/certificados/diseno/base';

describe('doc-2 · diseño del certificado', () => {
  it('el diseño de siempre es válido en carta y media carta, y vuelve igual de TipTap', () => {
    for (const p of ['carta', 'media_carta'] as const) {
      const d = disenoBase(p);
      expect(plantillaDocSchema.safeParse(d).success).toBe(true);
      for (const z of ['encabezado', 'cuerpo', 'pie'] as const) expect(aBloques(aTipTap(d[z]))).toEqual(d[z]);
    }
  });
  it('media carta: membrete al inicio del cuerpo; firmas, sello, QR y banda en el pie de cada hoja; sin datos del paciente', () => {
    const m = disenoBase('media_carta');
    expect(m.encabezado).toEqual([]);
    expect(m.cuerpo[0]).toEqual({ tipo: 'sistema', pieza: 'membrete' });
    expect(JSON.stringify(m.pie)).toContain('"firmas"');
    expect(JSON.stringify(m.pie)).toContain('"banda"');
    for (const p of ['carta', 'media_carta'] as const) expect(JSON.stringify(disenoBase(p))).not.toContain('"paciente"');
  });
  it('al cambiar de papel, el diseño de siempre pasa al del otro papel; uno cambiado solo cambia la página', () => {
    expect(cambiarPapel(disenoBase('carta'), 'media_carta')).toEqual(disenoBase('media_carta'));
    const propio = { ...disenoBase('carta'), pie: [] };
    const r = cambiarPapel(propio, 'media_carta');
    expect(r.pie).toEqual([]);
    expect(r.pagina.papel).toBe('media_carta');
    expect(r.pagina.orientacion).toBe('horizontal');
  });
});
