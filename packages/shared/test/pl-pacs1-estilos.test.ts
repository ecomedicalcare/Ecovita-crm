import { describe, expect, it } from 'vitest';
import { PAGINA_DOC_BASE, avisosContraste, contraste, cssEstilosPiezas, dibujarDocumento, plantillaDocSchema, type PlantillaDoc } from '../src/index';

/** pl-pacs1 · el estilo propio de cada pieza en el motor común. Datos ficticios. */
const base = (estilos?: PlantillaDoc['estilos']): PlantillaDoc => ({
  pagina: PAGINA_DOC_BASE, encabezado: [{ tipo: 'sistema', pieza: 'membrete' }],
  cuerpo: [{ tipo: 'sistema', pieza: 'paciente' }, { tipo: 'sistema', pieza: 'texto' }], pie: [], ...(estilos ? { estilos } : {}),
});
const o = { datos: {}, piezas: { membrete: '<b>Clínica</b>', paciente: '<p>Ana Prueba</p>', texto: ['<h5 class="ev-t">HALLAZGOS</h5>', '<p>Normal</p>'] } };

describe('pl-pacs1 · estilo por pieza', () => {
  it('lo no tocado sale idéntico, byte a byte', () => {
    const siempre = dibujarDocumento(base(), o).html;
    expect(dibujarDocumento(base({}), o).html).toBe(siempre);
    expect(dibujarDocumento(base({ membrete: {} }), o).html).toBe(siempre);
    expect(siempre).not.toContain('doc-est');
  });

  it('la pieza con estilo lleva su clase y su CSS; las demás no', () => {
    const pl = base({ paciente: { fondo: '#eff6ff', borde: { tipo: 'fino', grosor: 0.3, color: '#1e3a8a' }, radio: 2, relleno: { sup: 2, inf: 2, izq: 3, der: 3 },
      franja: { color: '#0284c7', grosor: 1.5, lado: 'izq' }, colorTitulo: '#0f172a', tamano: 120, peso: 'negrita', alin: 'centro' } });
    expect(plantillaDocSchema.safeParse(pl).success).toBe(true);
    const html = dibujarDocumento(pl, o).html;
    expect(html).toContain('class="doc-sis doc-sis--paciente doc-est"');
    expect(html).toContain('class="doc-sis doc-sis--membrete"');
    const css = cssEstilosPiezas(pl.estilos);
    expect(css).toContain('.doc-sis--paciente.doc-est{background:#eff6ff;border:0.3mm solid #1e3a8a;border-left:1.5mm solid #0284c7;border-radius:2mm;padding:2mm 3mm 2mm 3mm;zoom:1.2;text-align:center}');
    expect(css).toContain(':is(h1,h2,h3,h4,h5,h6,th,.ev-t,.ev-tit,.ev-tit2,.lbl,.dl-tit,.sec){color:#0f172a!important}');
    // La ficha con fondo propio deja ver el elegido
    expect(css).toContain('.doc-sis--paciente.doc-est :is(.ev-ficha,.ficha){background:none!important}');
    expect(css).toContain('font-weight:700!important');
  });

  it('cada parte de un texto largo lleva el estilo', () => {
    const html = dibujarDocumento({ ...base({ texto: { fondo: '#f8fafc' } }), cuerpo: [{ tipo: 'sistema', pieza: 'texto', parte: 0 }, { tipo: 'sistema', pieza: 'texto', parte: 1 }] }, o).html;
    expect(html.match(/doc-sis--texto doc-est/g)).toHaveLength(2);
  });

  it('el borde doble nunca queda tan fino que no se vea', () => {
    expect(cssEstilosPiezas({ firmas: { borde: { tipo: 'doble', grosor: 0.2, color: '#000000' } } })).toContain('border:0.6mm double #000000');
  });

  it('valida colores y medidas: nada de CSS escrito a mano', () => {
    expect(plantillaDocSchema.safeParse(base({ paciente: { fondo: 'red;}body{display:none' } })).success).toBe(false);
    expect(plantillaDocSchema.safeParse(base({ paciente: { radio: 40 } })).success).toBe(false);
    expect(plantillaDocSchema.safeParse(base({ paciente: { tamano: 300 } })).success).toBe(false);
    expect(plantillaDocSchema.safeParse({ ...base(), estilos: { otra: { fondo: '#ffffff' } } }).success).toBe(false);
  });

  it('avisa el contraste por debajo de AA (4,5:1) con el fondo', () => {
    expect(contraste('#000000', '#ffffff')).toBe(21);
    const hoja = { colorTexto: '#1f2937', colorTitulos: '#0f172a' };
    expect(avisosContraste({ paciente: { fondo: '#eff6ff' } }, hoja)).toEqual([]);
    expect(avisosContraste({ paciente: { fondo: '#1e3a8a' } }, hoja).map((a) => a.que)).toEqual(['letra', 'título']);
    // sin color de título, el título toma el de la letra de la pieza
    expect(avisosContraste({ membrete: { color: '#cbd5e1' } }, hoja).map((a) => `${a.que} ${a.ratio}`)).toEqual(['letra 1.48', 'título 1.48']);
  });
});
