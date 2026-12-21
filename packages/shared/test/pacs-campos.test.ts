/** inf-1 (plan-informe-pacs): unidades, campos para llenar y hoja única del informe. Datos ficticios. */
import { describe, expect, it } from 'vitest';
import {
  aplanarCampos, cambiarUnidad, campoNuevo, camposDe, convertir, fueraDeRango, htmlCampo, leerCampo, llenado, mapearCampos,
  resolverDatos, resumenCampos, resumenHoja, separarHoja, textoDeCampo, unirHoja, volumenElipsoide, type CampoPacs,
} from '@ecovita/shared';

const lista: CampoPacs = { id: 'tam', t: 'lista', op: ['normal', 'aumentado', 'disminuido'], d: 0, libre: true, v: null };
const num: CampoPacs = { id: 'ist', t: 'numero', u: ['mm', 'cm'], un: 'mm', v: 3, r: { min: 0, max: 5, u: 'mm' } };
const ld: CampoPacs = { id: 'ld', t: 'medida3d', u: ['cm', 'mm'], un: 'cm', v: [4.5, 1.5, 1.4], vol: true, ob: true };

describe('inf-1 · unidades', () => {
  it('convierte dentro de la magnitud y no entre magnitudes', () => {
    expect(convertir(45, 'mm', 'cm')).toBe(4.5);
    expect(convertir(1.25, 'cm', 'mm')).toBe(12.5);
    expect(convertir(120, 'cm/s', 'm/s')).toBe(1.2);
    expect(convertir(0.8, 's', 'ms')).toBe(800);
    expect(convertir(3, 'mm', 'ml')).toBeNull();
  });
  it('volumen de elipsoide en ml con cualquier unidad de longitud', () => {
    expect(volumenElipsoide([4.5, 1.5, 1.4], 'cm')).toBe(4.9);
    expect(volumenElipsoide([45, 15, 14], 'mm')).toBe(4.9);
    expect(volumenElipsoide([4.5, null, 1.4], 'cm')).toBeNull();
    expect(volumenElipsoide([4.5, 1.5, 1.4], 'ml')).toBeNull();
  });
});

describe('inf-1 · campos', () => {
  it('texto visible y llenado por tipo', () => {
    expect(textoDeCampo(campoNuevo(lista))).toBe('normal');
    expect(llenado(lista)).toBe(false);
    expect(llenado(campoNuevo(lista))).toBe(true);
    expect(textoDeCampo(num)).toBe('3 mm');
    expect(textoDeCampo(ld)).toBe('4.5 × 1.5 × 1.4 cm (volumen 4.9 ml)');
    expect(textoDeCampo({ ...ld, v: [4.5, null, null] })).toBe('4.5 × ___ × ___ cm');
    expect(textoDeCampo({ id: 'e', t: 'dato', k: 'edad', v: null })).toBe('[Edad]');
  });
  it('cambiar de mm a cm convierte lo escrito; una unidad no permitida no cambia nada', () => {
    expect(cambiarUnidad(num, 'cm')).toMatchObject({ un: 'cm', v: 0.3 });
    expect(cambiarUnidad(ld, 'mm')).toMatchObject({ un: 'mm', v: [45, 15, 14] });
    expect(cambiarUnidad(num, 'ml')).toBe(num);
  });
  it('rango en su propia unidad aunque el campo esté en otra', () => {
    expect(fueraDeRango(num)).toBe(false);
    expect(fueraDeRango({ ...num, v: 6 })).toBe(true);
    expect(fueraDeRango(cambiarUnidad({ ...num, v: 6 }, 'cm'))).toBe(true);
  });
  it('rechaza un campo con la unidad no permitida o una opción por defecto que no existe', () => {
    expect(leerCampo({ ...num, un: 'ml' })).toBeNull();
    expect(leerCampo({ ...lista, d: 9 })).toBeNull();
    expect(leerCampo('{no es json')).toBeNull();
    expect(leerCampo(JSON.stringify(ld))).toEqual(ld);
  });
});

describe('inf-1 · campos en el HTML', () => {
  const html = `<p>Tamaño ${htmlCampo(lista)} y lóbulo derecho ${htmlCampo(ld)}. Istmo ${htmlCampo(num)}.</p>`;
  it('los encuentra, los resume y avisa los obligatorios vacíos', () => {
    expect(camposDe(html).map((c) => c.id)).toEqual(['tam', 'ld', 'ist']);
    const r = resumenCampos(`<p>${htmlCampo({ ...ld, v: [null, null, null] })}</p>`);
    expect(r).toMatchObject({ total: 1, llenos: 0 });
    expect(r.obligatoriosVacios.map((c) => c.id)).toEqual(['ld']);
  });
  it('al firmar quedan como texto normal (sin data-campo)', () => {
    const plano = aplanarCampos(html);
    expect(plano).not.toContain('data-campo');
    expect(plano).toBe('<p>Tamaño ___ y lóbulo derecho 4.5 × 1.5 × 1.4 cm (volumen 4.9 ml). Istmo 3 mm.</p>');
  });
  it('un campo manipulado se queda solo con su texto', () => {
    expect(aplanarCampos('<p><span data-campo="{&quot;t&quot;:&quot;x&quot;}">hola</span></p>')).toBe('<p>hola</p>');
  });
  it('escapa el texto y llena los datos del estudio', () => {
    const t: CampoPacs = { id: 'x', t: 'texto', max: 50, v: '<b>a</b>' };
    expect(htmlCampo(t)).toContain('&lt;b&gt;a&lt;/b&gt;');
    const d = resolverDatos(htmlCampo({ id: 'e', t: 'dato', k: 'edad', v: null }), { edad: '42 años' });
    expect(aplanarCampos(d)).toBe('42 años');
    expect(mapearCampos(htmlCampo(num), (c) => cambiarUnidad(c, 'cm'))).toContain('>0.3 cm<');
  });
});

describe('inf-1 · hoja única ↔ 4 secciones', () => {
  const t = { tecnica: '<p>Transductor lineal.</p>', hallazgos: '<p>Tiroides normal.</p>', conclusion: '<p>Normal.</p>', recomendaciones: '' };
  it('ida y vuelta sin perder nada', () => {
    const hoja = unirHoja(t);
    expect(hoja).toContain('<h2 data-seccion="hallazgos">Hallazgos</h2>');
    expect(separarHoja(hoja)).toEqual(t);
  });
  it('lo de antes del primer título va a la primera sección y un título repetido suma', () => {
    const r = separarHoja('<p>suelto</p><h2 data-seccion="tecnica">T</h2><p>a</p><h2 data-seccion="conclusion">C</h2><p>b</p><h2 data-seccion="conclusion">C</h2><p>c</p>');
    expect(r).toEqual({ tecnica: '<p>suelto</p><p>a</p>', hallazgos: '', conclusion: '<p>b</p><p>c</p>', recomendaciones: '' });
  });
  it('un título desconocido no se pierde y las secciones vacías quedan en blanco', () => {
    const r = separarHoja('<h2 data-seccion="hallazgos">H</h2><h2 data-seccion="otra">X</h2><p><br></p>');
    expect(r.hallazgos).toBe('<h2 data-seccion="otra">X</h2><p><br></p>');
    expect(separarHoja(unirHoja({})).tecnica).toBe('');
  });
  it('resume los campos de cada sección', () => {
    const r = resumenHoja({ hallazgos: `<p>${htmlCampo(lista)}</p>`, conclusion: `<p>${htmlCampo(num)}</p>` });
    expect(r.hallazgos.pendientes).toHaveLength(1);
    expect(r.conclusion.llenos).toBe(1);
    expect(r.tecnica.total).toBe(0);
  });
});
