import { describe, expect, it } from 'vitest';
import { mensajeMapaInvalido, congestionPelvica, datosMapaZ, diametroAb, estenosisRenal, estenosisVisceral, filasMapa, hipertensionPortal, informeDeMapa, mapaVacio, propuestaHallazgo, recorridoMapa, type DatosMapa } from '../src/index';

const abd = (): DatosMapa => ({ ...mapaVacio('abdomen', ['arterial', 'venoso']),
  diam: { ao2: { ap: 3.4, tr: 3.2 }, ao3: { ap: 2.6 }, aicD: { ap: 1.2 }, aicI: { tr: 2 } },
  hallazgos: [
    { id: 'r', seg: 'ab-are', lado: 'D', estado: 'estenosis', vps: 260, vps_ao: 60, ir: 0.85 },
    { id: 'm', seg: 'ab-ams', lado: 'U', estado: 'estenosis', vps: 300 },
    { id: 'p', seg: 'ab-vp', lado: 'U', estado: 'flujo_alterado', flujo: 'retrogrado', diametro_mm: 15, vps: 12 },
    { id: 'g', seg: 'ab-vgo', lado: 'I', estado: 'reflujo', reflujo_s: 2, diametro_mm: 8 },
  ] });

describe('map-5 · abdomen (guías vigentes)', () => {
  it('el paso «Diámetros» va después de las ilíacas, como paso único', () => {
    const p = recorridoMapa('abdomen', ['arterial', 'venoso']).map((x) => `${x.etapa}|${x.lado}`);
    expect(p.indexOf('ab-dia|U')).toBe(p.indexOf('ab-il|I') + 1);
    expect(p.at(-1)).toBe('conclusion|U');
  });
  it('aorta e ilíaca por su diámetro mayor', () => {
    expect(diametroAb('aorta', 2.4)?.grado).toBe('normal');
    expect(diametroAb('aorta', 2.6)?.grado).toBe('ectasia');
    expect(diametroAb('aorta', 3)?.texto).toBe('Aneurisma de la aorta abdominal');
    expect(diametroAb('iliaca', 1.85)?.grado).toBe('aneurisma');
    expect(diametroAb('aorta', null)).toBeNull();
  });
  it('renal: VPS y cociente; sin la aorta lo avisa; IR alto', () => {
    expect(estenosisRenal({ vps: 260, vpsAo: 60 })).toMatchObject({ grado: '60', cociente: 4.3 });
    expect(estenosisRenal({ vps: 260, vpsAo: 90 })?.grado).toBe('normal');
    expect(estenosisRenal({ vps: 230 })?.texto).toContain('falta la VPS de la aorta');
    expect(estenosisRenal({ vps: 120, ir: 0.85 })?.texto).toContain('índice de resistencia intrarrenal elevado');
  });
  it('mesentéricas (Moneta), porta y gonadal', () => {
    expect(estenosisVisceral('tc', 200)?.grado).toBe('70');
    expect(estenosisVisceral('ams', 260)?.grado).toBe('normal');
    expect(hipertensionPortal({ mm: 15, vel: 12, flujo: 'retrogrado' })?.texto).toBe('Sugiere hipertensión portal (porta dilatada, velocidad disminuida, flujo hepatófugo)');
    expect(hipertensionPortal({ mm: 11, vel: 20, flujo: 'anterogrado' })?.grado).toBe('normal');
    expect(congestionPelvica(8, true)?.grado).toBe('congestion');
    expect(congestionPelvica(8, false)?.grado).toBe('normal');
    // sin diámetro, la gonadal sigue con el corte de reflujo de 1 s
    expect(propuestaHallazgo({ id: 'x', seg: 'ab-vgo', lado: 'D', estado: 'reflujo', reflujo_s: 2 })?.criterio).toMatch(/SVS/);
  });
  it('pasa al informe con diámetros como campos y el resumen de lo alterado', () => {
    const { hallazgos, conclusion } = informeDeMapa(abd());
    expect(hallazgos).toContain('<em>Diámetros (mayor medido):</em>');
    expect(hallazgos).toContain('<strong>Aorta · media</strong>:');
    expect(hallazgos).toContain('aneurisma de la aorta abdominal');
    expect(hallazgos).toContain('flujo hepatófugo');
    expect(hallazgos).toContain('IR intrarrenal 0.85');
    expect(conclusion).toContain('Mesentérica superior: estenosis del 70 % o más');
    expect(conclusion).toContain('Porta: sugiere hipertensión portal');
    expect(conclusion).toContain('Aorta · media: aneurisma de la aorta abdominal (3.4 cm)');
    expect(conclusion).toContain('Ilíaca común izquierda: aneurisma de la ilíaca común (2 cm)');
    expect(conclusion).toContain('Renal: estenosis de la arteria renal del 60 % o más');
    expect(conclusion).toContain('Gonadal: sugiere síndrome de congestión pélvica');
  });
  it('el error del mapa se dice en español, con el vaso y el campo', () => {
    const d = { ...abd(), hallazgos: [{ id: 'r', seg: 'ab-are', lado: 'D', estado: 'estenosis', ir: 70 }] };
    const v = datosMapaZ.safeParse(d);
    expect(v.success).toBe(false);
    expect(mensajeMapaInvalido(v.success ? undefined : v.error.issues[0], d)).toBe('Revisa el IR intrarrenal de Renal: debe estar entre 0 y 1,5.');
  });
  it('la tabla de la hoja trae los diámetros alterados y el esquema valida', () => {
    const f = filasMapa(abd());
    expect(f).toContainEqual({ lado: '', segmento: 'Aorta · media', hallazgo: 'Ø 3.4 cm · aneurisma de la aorta abdominal' });
    expect(f.some((x) => x.segmento === 'Ilíaca común derecha')).toBe(false);
    expect(f.find((x) => x.segmento === 'Gonadal')).toEqual({ lado: 'I', segmento: 'Gonadal', hallazgo: 'Reflujo 2 s · Ø 8 mm · Sugiere síndrome de congestión pélvica', sigla: 'VG' });
    expect(f.find((x) => x.segmento === 'Porta')?.hallazgo).toContain('Flujo hepatófugo');
    expect(datosMapaZ.safeParse(abd()).success).toBe(true);
    expect(datosMapaZ.safeParse({ ...abd(), hallazgos: [{ id: 'z', seg: 'ab-vci', lado: 'U', estado: 'flujo_alterado' }] }).success).toBe(false);
  });
});
