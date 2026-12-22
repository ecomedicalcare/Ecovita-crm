import { describe, expect, it } from 'vitest';
import { camposDe, datosMapaZ, filasMapa, gimCarotida, hallazgoRelevante, informeDeMapa, mapaVacio, propuestaHallazgo, recorridoMapa, resumenDeLado, type DatosMapa } from '../src/index';

const cuello = (): DatosMapa => ({ ...mapaVacio('cuello', ['arterial', 'venoso']), hallazgos: [
  { id: 'a', seg: 'cu-aci', lado: 'D', estado: 'estenosis', vps: 260, vdf: 110, vps_acc: 60 },
  { id: 'b', seg: 'cu-ver', lado: 'I', estado: 'flujo_alterado', flujo: 'retrogrado' },
  { id: 'c', seg: 'cu-aci', lado: 'I', estado: 'placa', vps: 90, placa: 'calcificada' },
], gim: { D: 1.1, I: 0.7 } });

describe('map-3 · cuello', () => {
  it('recorre carotídeo, GIM, vertebral y yugular por lado', () => {
    const p = recorridoMapa('cuello', ['arterial', 'venoso']).map((x) => `${x.etapa}|${x.lado}`);
    expect(p.slice(0, 5)).toEqual(['cu-car|D', 'cu-gim|D', 'cu-ver|D', 'cu-v|D', 'conclusion|D']);
    expect(recorridoMapa('cuello', ['arterial']).some((x) => x.etapa === 'cu-v')).toBe(false);
  });
  it('gradúa la carótida interna por la SRU 2003 y avisa si el cociente o la VDF no coinciden', () => {
    const d = cuello();
    expect(propuestaHallazgo(d.hallazgos[0])).toMatchObject({ grado: '70omas', texto: 'Estenosis del 70 % o más' });
    expect(propuestaHallazgo(d.hallazgos[2])?.grado).toBe('menor50');
    const raro = propuestaHallazgo({ id: 'x', seg: 'cu-aci', lado: 'D', estado: 'estenosis', vps: 150, vdf: 20 });
    expect(raro?.grado).toBe('50a69');
    expect(raro?.criterio).toContain('no coinciden');
    expect(propuestaHallazgo({ id: 'o', seg: 'cu-aci', lado: 'D', estado: 'oclusion' })?.grado).toBe('oclusion');
  });
  it('el flujo vertebral retrógrado propone robo de la subclavia', () => {
    expect(propuestaHallazgo(cuello().hallazgos[1])?.texto).toBe('Robo de la subclavia completo');
    expect(hallazgoRelevante(cuello().hallazgos[1])).toBe(true);
  });
  it('el GIM se gradúa y entra al resumen solo si está alterado', () => {
    expect(gimCarotida(0.8)?.grado).toBe('normal');
    expect(gimCarotida(1.1)?.grado).toBe('engrosado');
    expect(gimCarotida(1.6)?.grado).toBe('placa');
    const d = cuello();
    expect(resumenDeLado(d, 'D').join('; ')).toContain('Grosor íntima-media aumentado (1.1 mm)');
    expect(resumenDeLado(d, 'I').join('; ')).not.toContain('íntima');
  });
  it('escribe el informe del cuello con sus textos normales y las medidas como campos', () => {
    const d = cuello();
    const { hallazgos, conclusion } = informeDeMapa(d);
    expect(hallazgos).toContain('<strong>Lado derecho</strong>');
    expect(hallazgos).toContain('VPS de la carótida común');
    expect(hallazgos).toContain('<strong>Vertebral</strong>: Flujo retrógrado, robo de la subclavia completo.');
    expect(hallazgos).toContain('<em>Grosor íntima-media</em> de la carótida común');
    expect(hallazgos).toContain('Yugular interna y subclavia permeables');
    expect(camposDe(hallazgos).some((c) => c.un === 'mm' && c.v === 1.1)).toBe(true);
    expect(conclusion).toContain('Carótida interna: estenosis del 70 % o más');
    expect(conclusion).toContain('Vertebral: robo de la subclavia completo');
  });
  it('la tabla de la hoja trae VDF, flujo y GIM', () => {
    const f = filasMapa(cuello());
    expect(f.find((x) => x.segmento === 'Carótida interna' && x.lado === 'D')?.hallazgo).toContain('VDF 110 cm/s');
    expect(f.find((x) => x.segmento === 'Vertebral')?.hallazgo).toBe('Flujo retrógrado · Robo de la subclavia completo');
    expect(f.find((x) => x.segmento === 'Carótida común · GIM')).toMatchObject({ lado: 'D', hallazgo: '1.1 mm · grosor íntima-media aumentado' });
  });
  it('el flujo alterado solo vale en la vertebral', () => {
    expect(datosMapaZ.safeParse(cuello()).success).toBe(true);
    const mal = { ...cuello(), hallazgos: [{ id: 'z', seg: 'cu-acc', lado: 'D', estado: 'flujo_alterado' }] };
    expect(datosMapaZ.safeParse(mal).success).toBe(false);
  });
});

describe('map-3 · sin repetir el estado', () => {
  it('el grado reemplaza a «Estenosis» en la tabla y en el texto', () => {
    const d = cuello();
    expect(filasMapa(d)[0]?.hallazgo).toBe('Estenosis del 70 % o más · VPS 260 cm/s · VDF 110 cm/s');
    expect(informeDeMapa(d).hallazgos).toContain('<strong>Carótida interna</strong>: Estenosis del 70 % o más, VPS');
  });
});
