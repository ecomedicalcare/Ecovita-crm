/** con-4 · el texto de la licencia médica y de la constancia de asistencia se llena solo y respeta lo escrito a mano. Datos FICTICIOS. */
import { describe, expect, it } from 'vitest';
import { textoPendiente as pendientes, type PacienteCert } from '@ecovita/shared';
import { actualizar, diferencias, escribir, hastaReposo, leer, redactar, revisar, textoDe, type FormDeConsulta, type Redaccion } from '../src/modulos/certificados/deConsulta/texto';

const PAC = { nombre: 'Marina', apellido: 'Ejemplo', sexo: 'F', edad: 52 } as PacienteCert;
const F: FormDeConsulta = { dirigido: '', dx: 'Cefalea tensional', inicio: '2026-12-25', dias: '3', llegada: '09:00', salida: '13:05', motivo: 'consulta médica' };
const lic = (c: Partial<FormDeConsulta> = {}) => textoDe('licencia', { ...F, ...c }, {}, PAC);
const asi = (c: Partial<FormDeConsulta> = {}) => textoDe('asistencia', { ...F, ...c }, {}, PAC);

describe('licencia médica', () => {
  it('cuenta el primer día y cruza de año', () => {
    expect(hastaReposo('2026-12-30', '3')).toBe('2027-01-01');
    expect(hastaReposo('2026-12-25', '1')).toBe('2026-12-25');
    for (const x of ['0', '', '366', '1.5']) expect(hastaReposo('2026-12-25', x)).toBe('');
  });
  it('llena días, fechas y diagnóstico', () => {
    expect(lic()).toBe('Por su estado de salud se le indica licencia médica con reposo de 3 días, desde el 25/12/2026 hasta el 27/12/2026, por diagnóstico de Cefalea tensional.');
    expect(lic({ dias: '1' })).toContain('reposo de 1 día,');
  });
  it('sin diagnóstico no lo menciona ni deja corchetes', () => {
    expect(lic({ dx: ' ' })).toMatch(/hasta el 27\/12\/2026\.$/);
    expect(pendientes(lic({ dx: '' }))).toBe(false);
  });
  /** Pasa por cada valor, como al teclear. */
  const teclear = (r: Redaccion, pasos: Partial<FormDeConsulta>[], f = F, t: 'licencia' | 'asistencia' = 'licencia') => pasos.reduce(([x, g], c) => { const n = { ...g, ...c }; return [actualizar(x, t, n), n] as const; }, [r, f] as const)[0].s;
  const mio = (f = F) => { const r = redactar('licencia', f, {}, PAC); return escribir(r, `${r.s} Debe evitar pantallas.`); };

  it('un texto cambiado a mano conserva lo escrito y solo cambia el dato', () => {
    expect(teclear(mio(), [{ inicio: '2026-12-26' }])).toBe(`${lic({ inicio: '2026-12-26' })} Debe evitar pantallas.`);
    // De un día a dos: las dos fechas eran la misma y solo cambia la segunda
    const uno = { ...F, dias: '1' };
    expect(teclear(mio(uno), [{ dias: '2' }], uno)).toBe(`${lic({ dias: '2' })} Debe evitar pantallas.`);
  });
  it('un campo que pasa por vacío no deja el dato viejo en el texto', () => {
    expect(pendientes(teclear(mio(), [{ dias: '' }]))).toBe(true);
    expect(teclear(mio(), [{ dias: '' }, { dias: '5' }])).toBe(`${lic({ dias: '5' })} Debe evitar pantallas.`);
    expect(teclear(mio(), [{ dx: '' }])).toBe(`${lic({ dx: '' })} Debe evitar pantallas.`);
    const letras = ['Cef', 'C', '', 'L', 'Lu', 'Lumbalgia'].map((dx) => ({ dx }));
    expect(teclear(mio(), letras)).toBe(`${lic({ dx: 'Lumbalgia' })} Debe evitar pantallas.`);
    const a = redactar('asistencia', F, {}, PAC);
    expect(teclear(escribir(a, `${a.s} Vino sola.`), [{ salida: '' }, { salida: '11:00' }], F, 'asistencia')).toBe(`${asi({ salida: '11:00' })} Vino sola.`);
  });
  it('lo que se corrige a mano dentro del dato es del médico, y se avisa si no coincide', () => {
    const r = redactar('licencia', F, {}, PAC), s = r.s.replace('3 días', 'siete días');
    const x = actualizar(escribir(r, s), 'licencia', { ...F, dias: '4' });
    expect(x.s).toContain('siete días');
    expect(diferencias(x.s, 'licencia', { ...F, dias: '4' })).toEqual(['El texto no dice «4 días».']);
    expect(diferencias(r.s, 'licencia', F)).toEqual([]);
    expect(diferencias(r.s, 'licencia', { ...F, dx: '' })[0]).toContain('Dejaste vacío el diagnóstico');
  });
  it('un documento guardado se vuelve a llenar, con o sin diagnóstico', () => {
    const s = `${lic()} Nota.`;
    expect(teclear(leer(s, 'licencia', F, 'es'), [{ dias: '' }, { dias: '10' }, { dx: '' }])).toBe(`${lic({ dias: '10', dx: '' })} Nota.`);
    const sin = { ...F, dx: '' };
    expect(teclear(leer(lic(sin), 'licencia', sin, 'es'), [{ dx: 'Gripe' }], sin)).toBe(lic({ dx: 'Gripe' }));
  });
  it('traducido no se toca solo, y la plantilla en inglés sale llena', () => {
    const en = textoDe('licencia', F, {}, PAC, 'en');
    expect(en).toContain('with 3 days of rest is indicated, from 25/12/2026 to 27/12/2026, due to a diagnosis of Cefalea tensional.');
    expect(pendientes(textoDe('licencia', { ...F, dx: '' }, {}, PAC, 'en'))).toBe(false);
    expect(teclear(leer(en, 'licencia', F, 'en'), [{ dias: '8' }])).toBe(en);
    expect(diferencias(en, 'licencia', { ...F, dias: '8' }, 'en')[0]).toContain('«8»');
    expect(textoDe('asistencia', F, {}, PAC, 'en')).toContain('from 9:00 a. m. to 1:05 p. m.');
  });
});

describe('constancia de asistencia', () => {
  it('dice las horas como se leen y nunca el diagnóstico', () => {
    expect(asi()).toBe('Asistió a este centro el día 25/12/2026, desde las 9:00 a. m. hasta la 1:05 p. m., por motivo de consulta médica.');
    expect(asi()).not.toContain('Cefalea');
  });
  it('sin la hora de llegada no se guarda', () => {
    const f = { ...F, llegada: '' };
    expect(pendientes(asi(f))).toBe(true);
    expect(revisar('asistencia', f, asi(f))).toEqual({ llegada: 'Elige la hora de llegada.' });
    expect(revisar('asistencia', { ...F, salida: '08:59' }, asi()).salida).toContain('después de la llegada');
    expect(revisar('asistencia', F, asi())).toEqual({});
    expect(revisar('asistencia', F, `${asi()} [DIRECCIÓN]`).texto).toContain('corchetes');
  });
});
