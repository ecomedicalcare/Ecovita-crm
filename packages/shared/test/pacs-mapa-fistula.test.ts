import { describe, expect, it } from 'vitest';
import { accesoFav, datosMapaZ, filasFav, informeDeMapa, mapaVacio, puntoFav, recorridoMapa, resumenDeLado, type DatosMapa } from '../src/index';

const brazo = (): DatosMapa => ({ ...mapaVacio('ms', ['venoso', 'arterial'], true), dominante: 'D', fav: {
  I: { puntos: { rad_mun: { d: 2.4 }, cef_mun: { d: 2.8, prof: 3 }, cef_ant: { d: 3.1 }, braq_codo: { d: 4.5 }, cef_codo: { d: 4 } }, hiperemia: 'si', allen: 'normal' },
  D: { puntos: { rad_mun: { d: 1.6 }, cef_mun: { d: 1.8, dt: 1.9 }, braq_codo: { d: 4.2 }, cef_codo: { d: 3.5, prof: 8 }, bas_bra: { d: 4.1 } } },
} });

describe('map-4 · mapeo para fístula (KDOQI 2019)', () => {
  it('la etapa «Fístula» solo aparece con el mapeo, antes de la conclusión de cada lado', () => {
    const p = recorridoMapa('ms', ['venoso', 'arterial'], true).map((x) => `${x.etapa}|${x.lado}`);
    expect(p.slice(0, 5)).toEqual(['ms-vp|D', 'ms-vs|D', 'ms-a|D', 'ms-fav|D', 'conclusion|D']);
    expect(recorridoMapa('ms', ['venoso', 'arterial']).some((x) => x.etapa === 'ms-fav')).toBe(false);
    expect(mapaVacio('mi', ['venoso'], true).fistula).toBeUndefined();
  });
  it('cada punto cumple, es pequeño o profundo', () => {
    expect(puntoFav('cef_mun', { d: 2.5 })).toBe('apto');
    expect(puntoFav('cef_mun', { d: 1.8, dt: 2.1 })).toBe('apto');
    expect(puntoFav('cef_mun', { d: 3, prof: 7 })).toBe('profunda');
    expect(puntoFav('cef_mun', { d: 2.2 })).toBe('pequena');
    expect(puntoFav('rad_mun', { d: 1.9 })).toBe('pequena');
    expect(puntoFav('rad_mun', {})).toBe('sin_medir');
  });
  it('propone el acceso más distal que cumple', () => {
    const d = brazo();
    expect(accesoFav(d.fav?.I)?.grado).toBe('radiocefalica');
    const der = accesoFav(d.fav?.D);
    expect(der?.grado).toBe('braquiobasilica');
    expect(der?.texto).toContain('superficialización');
    expect(accesoFav({ puntos: { rad_mun: { d: 3 }, cef_mun: { d: 3 } }, hiperemia: 'no' })?.texto).toContain('la hiperemia reactiva no la apoya');
    expect(accesoFav({ puntos: { cef_mun: { d: 1 } } })?.grado).toBe('ninguno');
    expect(accesoFav({ puntos: { braq_codo: { d: 4 }, bas_bra: { d: 4, prof: 9 } } })?.grado).toBe('braquiobasilica');
    expect(accesoFav(undefined)).toBeNull();
  });
  it('pasa al informe con los puntos como campos, el brazo dominante y el acceso', () => {
    const { hallazgos, conclusion } = informeDeMapa(brazo());
    expect(hallazgos).toContain('<em>Fístula (brazo no dominante):</em>');
    expect(hallazgos).toContain('<strong>Cefálica · muñeca</strong>: diámetro');
    expect(hallazgos).toContain('Acceso propuesto en el brazo izquierdo:</strong> Fístula radiocefálica (muñeca).');
    expect(hallazgos).toContain('Hiperemia reactiva de la radial presente; prueba de Allen normal.');
    expect(conclusion).toContain('Mapeo para fístula: fístula radiocefálica (muñeca)');
    expect(resumenDeLado(brazo(), 'D').join(' ')).toContain('braquiobasílica');
  });
  it('la tabla de la hoja trae los puntos medidos de cada lado y el acceso', () => {
    const { filas, acceso } = filasFav(brazo().fav);
    expect(filas.find((f) => f.punto === 'Cefálica · muñeca')).toEqual({ punto: 'Cefálica · muñeca', D: '1.8 / 1.9 / — · Pequeña', I: '2.8 / — / 3 · Cumple' });
    expect(filas.some((f) => f.punto === 'Basílica · antebrazo')).toBe(false);
    expect(acceso.I).toBe('Fístula radiocefálica (muñeca)');
  });
  it('el esquema valida los puntos', () => {
    expect(datosMapaZ.safeParse(brazo()).success).toBe(true);
    expect(datosMapaZ.safeParse({ ...brazo(), fav: { D: { puntos: { otro: { d: 1 } } } } }).success).toBe(false);
  });
  it('con venas medidas y sin arteria pide medir la arteria (map-5)', () => {
    expect(accesoFav({ puntos: { cef_mun: { d: 2.8 } } })?.grado).toBe('sin_arteria');
  });
});
