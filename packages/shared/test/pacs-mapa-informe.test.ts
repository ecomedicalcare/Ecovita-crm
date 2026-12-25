import { describe, expect, it } from 'vitest';
import { camposDe, hallazgoRelevante, informeDeMapa, mapaVacio, ponerBloque, ponerMapaEnInforme, propuestaHallazgo, type DatosMapa } from '../src/index';

const base = (): DatosMapa => ({ ...mapaVacio('mi', ['venoso', 'arterial']), hallazgos: [
  { id: 'a', seg: 'mi-usf', lado: 'D', estado: 'reflujo', reflujo_s: 1.8 },
  { id: 'b', seg: 'mi-vfc', lado: 'D', estado: 'reflujo', reflujo_s: 0.4 },
  { id: 'c', seg: 'mi-afs2', lado: 'I', estado: 'estenosis', vps: 300, vps_previa: 70 },
], itb: { braquialD: 130, braquialI: 120, tpD: 125, pediaD: 120, tpI: 80, pediaI: 70 } });

describe('map-2a · mapa al informe', () => {
  it('propone con su criterio y separa lo no significativo', () => {
    const d = base();
    expect(propuestaHallazgo(d.hallazgos[0])?.grado).toBe('patologico');
    expect(hallazgoRelevante(d.hallazgos[1])).toBe(false);
    expect(propuestaHallazgo(d.hallazgos[2])?.texto).toBe('Estenosis del 75 % o más');
  });
  it('escribe hallazgos por lado y etapa, con las medidas como campos llenos', () => {
    const { hallazgos, conclusion } = informeDeMapa(base());
    expect(hallazgos.startsWith('<h3>Mapa vascular</h3>')).toBe(true);
    expect(hallazgos.indexOf('Miembro inferior derecho')).toBeLessThan(hallazgos.indexOf('Miembro inferior izquierdo'));
    expect(hallazgos).toContain('<strong>Unión safenofemoral</strong>: Reflujo de');
    expect(hallazgos).toContain('reflujo patológico (1,8 s)');
    expect(hallazgos).toContain('Permeables, con onda trifásica');
    expect(hallazgos).toContain('ITB 0,62 · Enfermedad arterial moderada');
    const cs = camposDe(hallazgos);
    expect(cs.length).toBe(4);
    expect(new Set(cs.map((c) => c.id)).size).toBe(4);
    expect(cs[1]).toMatchObject({ t: 'numero', un: 's', v: 1.8 });
    expect(conclusion).toContain('<strong>Miembro inferior derecho:</strong> Unión safenofemoral: reflujo patológico (1,8 s); ITB 0,96 · Limítrofe.');
    expect(conclusion).not.toContain('Femoral común');
    expect(conclusion).toContain('ITB 0,62');
  });
  it('la conclusión escrita por el médico manda', () => {
    const d = { ...base(), conclusion: { D: 'Insuficiencia de safena mayor derecha.' } };
    expect(informeDeMapa(d).conclusion).toContain('<strong>Miembro inferior derecho:</strong> Insuficiencia de safena mayor derecha.');
  });
  it('volver a pasarlo reemplaza solo su bloque', () => {
    const t = { tecnica: '<p>Técnica</p>', hallazgos: '<p>Texto del médico.</p>', conclusion: '', recomendaciones: '' };
    const uno = ponerMapaEnInforme(t, base());
    expect(uno.hallazgos.startsWith('<p>Texto del médico.</p><h3>Mapa vascular</h3>')).toBe(true);
    expect(uno.conclusion).toBe(''); // la impresión la decide el médico (Carlos, 23-dic-2026)
    const d2 = { ...base(), hallazgos: [] };
    const dos = ponerMapaEnInforme({ ...uno, hallazgos: `${uno.hallazgos}<h3>Comentario</h3><p>Fin</p>` }, d2);
    expect(dos.hallazgos).toContain('<p>Texto del médico.</p>');
    expect(dos.hallazgos).toContain('<h3>Comentario</h3><p>Fin</p>');
    expect(dos.hallazgos).not.toContain('safenofemoral');
    expect(dos.hallazgos.match(/Mapa vascular/g)?.length).toBe(1);
    expect(ponerBloque('', '<h3>Mapa vascular</h3><p>x</p>')).toBe('<h3>Mapa vascular</h3><p>x</p>');
  });
  it('quita de la impresión el bloque de un pase anterior y deja lo del médico', () => {
    const t = { tecnica: '', hallazgos: '', conclusion: '<ul><li>Lo del médico.</li></ul><h3>Mapa vascular</h3><p>Viejo</p>', recomendaciones: '' };
    expect(ponerMapaEnInforme(t, base()).conclusion).toBe('<ul><li>Lo del médico.</li></ul>');
  });
  it('conclusionesMapa da la conclusión de cada lado en texto llano', async () => {
    const { conclusionesMapa } = await import('../src/index');
    const x = conclusionesMapa({ ...base(), conclusion: { I: 'Escrita a mano.' } });
    expect(x.find((c) => c.lado === 'D')?.texto).toContain('Unión safenofemoral: reflujo patológico (1,8 s)');
    expect(x.find((c) => c.lado === 'I')).toMatchObject({ titulo: 'Miembro inferior izquierdo', texto: 'Escrita a mano.' });
  });
});

describe('map-2b · filasMapa (tabla de la hoja impresa)', () => {
  it('solo lo relevante, con su lado y sin repetir la medida del reflujo', async () => {
    const { filasMapa } = await import('../src/index');
    const d = mapaVacio('mi', ['venoso', 'arterial']);
    d.hallazgos.push({ id: 'a', seg: 'mi-usf', lado: 'D', estado: 'reflujo', reflujo_s: 1.8, diametro_mm: 7.2 } as never,
      { id: 'b', seg: 'mi-vf', lado: 'I', estado: 'normal' } as never);
    const f = filasMapa(d);
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ lado: 'D', segmento: 'Unión safenofemoral', sigla: 'USF' });
    expect(f[0]!.hallazgo).toMatch(/^Reflujo 1.8 s · Ø 7.2 mm$/);
  });
});
