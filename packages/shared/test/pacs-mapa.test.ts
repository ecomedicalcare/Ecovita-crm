import { describe, expect, it } from 'vitest';
import { SEGMENTOS_MAPA, avancePaso, datosMapaZ, estenosisCarotida, estenosisPeriferica, indiceTobilloBrazo, mapaVacio, perforantePatologica,
  recorridoMapa, reflujoPatologico, segmentoMapa } from '../src/pacs';

describe('map-1 · catálogo y recorrido', () => {
  it('cada segmento es único y su etapa es de su región', () => {
    expect(new Set(SEGMENTOS_MAPA.map((s) => s.k)).size).toBe(SEGMENTOS_MAPA.length);
    for (const s of SEGMENTOS_MAPA) expect(s.etapa.startsWith({ mi: 'mi-', cuello: 'cu-', ms: 'ms-', abdomen: 'ab-' }[s.region])).toBe(true);
  });
  it('miembros inferiores: venoso primero y todo el lado derecho antes del izquierdo (M2, M3)', () => {
    const r = recorridoMapa('mi', ['arterial', 'venoso']);
    expect(r.map((p) => `${p.lado}:${p.etapa}`)).toEqual(['D:mi-vp', 'D:mi-vs', 'D:mi-pf', 'D:mi-a', 'D:mi-itb', 'D:conclusion',
      'I:mi-vp', 'I:mi-vs', 'I:mi-pf', 'I:mi-a', 'I:mi-itb', 'I:conclusion']);
    expect(r[0].segmentos[0]).toBe('mi-vfc');
    expect(r.find((p) => p.etapa === 'mi-itb')?.opcional).toBe(true);
  });
  it('un estudio solo arterial salta las etapas venosas', () => {
    expect(recorridoMapa('mi', ['arterial']).map((p) => p.etapa)).toEqual(['mi-a', 'mi-itb', 'conclusion', 'mi-a', 'mi-itb', 'conclusion']);
  });
  it('abdomen: etapa por etapa, únicos primero y una sola conclusión', () => {
    const r = recorridoMapa('abdomen', ['arterial']);
    expect(r.map((p) => `${p.lado}:${p.etapa}`)).toEqual(['U:ab-ao', 'D:ab-ren', 'I:ab-ren', 'D:ab-il', 'I:ab-il', 'U:ab-dia', 'U:conclusion']);
  });
});

describe('map-1 · cálculos', () => {
  it('reflujo: 0,5 s en superficiales y 1 s en femoropoplíteas (SVS/AVF)', () => {
    expect(reflujoPatologico(segmentoMapa('mi-usf')!, 0.6).grado).toBe('patologico');
    expect(reflujoPatologico(segmentoMapa('mi-vf')!, 0.8).grado).toBe('normal');
    expect(reflujoPatologico(segmentoMapa('mi-vf')!, 1.2).grado).toBe('patologico');
    expect(reflujoPatologico(segmentoMapa('mi-usf')!, 0.5).texto).toBe('Reflujo no significativo (0,5 s)');
  });
  it('perforante patológica: 0,5 s y 3,5 mm', () => {
    expect(perforantePatologica(0.5, 3.5).grado).toBe('patologica');
    expect(perforantePatologica(0.8, 3.4).grado).toBe('normal');
  });
  it('estenosis periférica por cociente de VPS', () => {
    expect(estenosisPeriferica(130, 70)?.grado).toBe('menor50');
    expect(estenosisPeriferica(210, 70)).toMatchObject({ grado: '50a74', cociente: 3 });
    expect(estenosisPeriferica(280, 70)?.grado).toBe('75omas');
    expect(estenosisPeriferica(200, 0)).toBeNull();
  });
  it('carótida interna por la SRU 2003', () => {
    expect(estenosisCarotida({ vps: 90 }).grado).toBe('normal');
    expect(estenosisCarotida({ vps: 100, placa: true }).grado).toBe('menor50');
    expect(estenosisCarotida({ vps: 180, vpsAcc: 60, vdf: 60 })).toMatchObject({ grado: '50a69', cociente: 3, apoyo: true });
    expect(estenosisCarotida({ vps: 260, vpsAcc: 60, vdf: 30 })).toMatchObject({ grado: '70omas', apoyo: false });
    expect(estenosisCarotida({ vps: 0, oclusion: true }).grado).toBe('oclusion');
  });
  it('índice tobillo-brazo', () => {
    expect(indiceTobilloBrazo([120, 110], [125, 130])).toMatchObject({ indice: 0.92, grado: 'limitrofe' });
    expect(indiceTobilloBrazo([60, null], [130, 120])).toMatchObject({ indice: 0.46, grado: 'moderada' });
    expect(indiceTobilloBrazo([200], [130])?.grado).toBe('no_compresible');
    expect(indiceTobilloBrazo([], [130])).toBeNull();
  });
});

describe('map-1 · datos guardados', () => {
  const base = mapaVacio('mi', ['venoso']);
  it('acepta un hallazgo válido y cuenta el avance con «resto normal»', () => {
    const d = datosMapaZ.parse({ ...base, hallazgos: [{ id: 'h1', seg: 'mi-usf', lado: 'D', estado: 'reflujo', reflujo_s: 1.8, diametro_mm: 7.2 }], normales: ['mi-vsaa|D'] });
    const paso = recorridoMapa('mi', ['venoso']).find((p) => p.etapa === 'mi-vs' && p.lado === 'D')!;
    expect(avancePaso(paso, d)).toEqual({ hechos: 2, total: 8 });
  });
  it('rechaza otra región, un sistema no incluido, el lado que falta y un hallazgo que no corresponde', () => {
    const mal = (h: object) => datosMapaZ.safeParse({ ...base, hallazgos: [{ id: 'h1', lado: 'D', estado: 'reflujo', ...h }] }).success;
    expect(mal({ seg: 'cu-aci' })).toBe(false);
    expect(mal({ seg: 'mi-afc', estado: 'placa' })).toBe(false);
    expect(mal({ seg: 'mi-usf', lado: 'U' })).toBe(false);
    expect(mal({ seg: 'mi-usf', estado: 'placa' })).toBe(false);
    expect(mal({ seg: 'mi-usf' })).toBe(true);
  });
});
