import { describe, expect, it } from 'vitest';
import { BANCO_IA, calificarIa, camposDe, camposDeIa, textoPlanoIa, type CasoBancoIa } from '../src/pacs';
import { ESQUEMAS_CFG, esSecreto, proveedorIa } from '../src';

describe('ia-inf-1 · marcas de la IA a campos', () => {
  it('convierte medidas, medidas 3D, opciones y texto en campos válidos', () => {
    const html = camposDeIa('<p>Lóbulo derecho de [[medida: Lóbulo derecho | mm]], [[opcion: Ecogenicidad | homogénea / heterogénea]].</p>'
      + '<p>Volumen [[medida3d: Tiroides | cm]] y [[texto: Localización]].</p>', 'ia-h');
    const cs = camposDe(html);
    expect(cs.map((c) => c.t)).toEqual(['numero', 'lista', 'medida3d', 'texto']);
    expect(cs[0]).toMatchObject({ id: 'ia-h1', et: 'Lóbulo derecho', un: 'mm', u: ['mm', 'cm'], v: null });
    expect(cs[1]).toMatchObject({ op: ['homogénea', 'heterogénea'], libre: true, v: null });
    expect(cs[2]).toMatchObject({ un: 'cm', vol: true });
  });
  it('deja como texto lo que no entiende (unidad rara u opción única)', () => {
    const html = camposDeIa('<p>[[medida: Peso | kg]] y [[opcion: Algo | una]]</p>', 'x');
    expect(camposDe(html)).toHaveLength(0);
    expect(html).toContain('[[medida: Peso | kg]]');
  });
});

describe('ia-inf-1 · banco de casos', () => {
  const caso: CasoBancoIa = { id: 't', modalidad: 'ECO', tipo: 'Ecografía de tiroides', clase: 'patologica', lado: 'derecho',
    pedido: 'Nódulo de 1,2 cm en el lóbulo derecho.', debe: ['nódulo'] };
  const bueno = { tecnica: '<p>Estudio con transductor lineal de alta frecuencia.</p>',
    hallazgos: camposDeIa('<p>Lóbulo derecho de [[medida: Lóbulo derecho | mm]] con nódulo sólido de 1,2 cm.</p>', 'h'),
    conclusion: '<p>Nódulo tiroideo derecho TR4.</p>', recomendaciones: '<p>Punción con aguja fina.</p>' };

  it('pasa una respuesta que cumple las reglas', () => expect(calificarIa(caso, bueno)).toEqual([]));
  it('marca medidas inventadas, palabras prohibidas, markdown, lado y secciones vacías', () => {
    const malo = { ...bueno, hallazgos: '<p>**Lóbulo** derecho de 45 mm, hallazgo radiológico.</p>', conclusion: '<p>Nódulo izquierdo.</p>', recomendaciones: '' };
    expect(calificarIa(caso, malo).map((f) => f.regla).sort()).toEqual(['formato', 'lado', 'medida', 'palabra', 'seccion']);
  });
  it('cuenta los campos como «[campo]» en el texto plano', () => expect(textoPlanoIa(bueno.hallazgos)).toMatch(/de \[campo\] con/));
  it('tiene 30 casos con id único, mitad normales', () => {
    expect(BANCO_IA).toHaveLength(30);
    expect(new Set(BANCO_IA.map((c) => c.id)).size).toBe(30);
    expect(BANCO_IA.filter((c) => c.clase === 'normal')).toHaveLength(15);
    for (const c of BANCO_IA) for (const e of [...c.debe, ...(c.noDebe ?? [])]) expect(() => new RegExp(e, 'i')).not.toThrow();
  });
});

describe('ia-inf-1 · IA y APIs', () => {
  it('las claves son secretas y cada proveedor tiene su modelo de fábrica', () => {
    expect(['anthropic_api_key', 'openai_api_key', 'gemini_api_key'].every(esSecreto)).toBe(true);
    expect(ESQUEMAS_CFG.ia.ia_proveedor).toMatchObject({ d: 'claude', ops: ['claude', 'openai', 'gemini'] });
    expect(proveedorIa('openai').modeloDef).toBe('gpt-6.1-terra');
    expect(proveedorIa('otro').k).toBe('claude');
  });
});
