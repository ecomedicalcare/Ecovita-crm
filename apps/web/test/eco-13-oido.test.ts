import { describe, expect, it } from 'vitest';
import { contesta } from '../src/marco/eco/contexto';
import { juntar } from '../src/marco/eco/oido';
import { HZ, espectro, posicionesDe } from '../src/marco/eco/oido/motor';

describe('eco-13 · qué contesta a una propuesta', () => {
  it.each(['sí', 'Sí, hazlo.', 'dale', 'ok', '¡Hazlo!'])('escrito, «%s» la hace', (t) => expect(contesta(t)).toBe('si'));
  it.each(['Sí, hazlo.', 'Hazlo.', '¡Sí! Hazlo, por favor.'])('dicho, «%s» la hace', (t) => expect(contesta(t, true)).toBe('si'));
  it.each(['Sí.', 'Dale', 'Ok', 'Adelante'])('dicho, «%s» no basta', (t) => expect(contesta(t, true)).toBe('casi'));
  it.each(['No.', 'No, déjalo.'])('«%s» la deja', (t) => expect(contesta(t, true)).toBe('no'));
  it.each(['Así lo hizo ella', 'No lo sé', 'Sí, hazlo mañana', 'cancela la cita de las 4', 'Dale, 3:30', 'ok 4:00', 'hazlo a las 4'])('«%s» es otra cosa', (t) => { expect(contesta(t)).toBeNull(); expect(contesta(t, true)).toBeNull(); });
});

describe('eco-13 · lo que oye', () => {
  it('junta lo que el modelo separa, y nada más', () => {
    expect(juntar('Recuerda me llamar mañana')).toBe('Recuerdame llamar mañana');
    expect(juntar('Agenda le una sonografía')).toBe('Agendale una sonografía');
    expect(juntar('Mi agenda la vi ayer; cancela la cita')).toBe('Mi agenda la vi ayer; cancela la cita');
  });
  it('oye según lo que duró, con un segundo de más', () => {
    expect([1, 8.9, 9.5, 14.5, 19, 25, 40].map((s) => posicionesDe(s * HZ))).toEqual([500, 500, 750, 1000, 1000, 1500, 1500]);
  });
  it('un tono sale en su banda; el silencio, plano', () => {
    const tono = Float32Array.from({ length: HZ }, (_, i) => Math.sin((2 * Math.PI * 1000 * i) / HZ)), e = espectro(tono, 1000), en = (b: number) => e[b * 1000 + 50]!;
    expect(e).toHaveLength(80 * 1000);
    const alta = Array.from({ length: 80 }, (_, b) => b).reduce((a, b) => (en(b) > en(a) ? b : a));
    expect(alta).toBeGreaterThan(24); expect(alta).toBeLessThan(30);
    expect(new Set(espectro(new Float32Array(HZ), 1000)).size).toBe(1);
  });
});
