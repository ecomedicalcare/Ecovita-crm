import { afterEach, describe, expect, it, vi } from 'vitest';
import { juntar } from '../src/marco/eco/oido';
import { contesta } from '../src/marco/eco/contexto';

describe('eco-13 · qué contesta a una propuesta', () => {
  it.each(['sí', 'Sí, hazlo.', 'dale', 'ok', '¡Hazlo!'])('escrito, «%s» la hace', (t) => expect(contesta(t)).toBe('si'));
  it.each(['Sí, hazlo.', 'Hazlo.', '¡Sí! Hazlo, por favor.'])('dicho, «%s» la hace', (t) => expect(contesta(t, true)).toBe('si'));
  it.each(['Sí.', 'Dale', 'Ok', 'Adelante'])('dicho, «%s» no basta', (t) => expect(contesta(t, true)).toBe('casi'));
  it.each(['No.', 'No, déjalo.'])('«%s» la deja', (t) => expect(contesta(t, true)).toBe('no'));
  it.each(['Así lo hizo ella', 'No lo sé', 'Sí, hazlo mañana', 'cancela la cita de las 4', 'Dale, 3:30', 'ok 4:00', 'hazlo a las 4'])('«%s» es otra cosa', (t) => { expect(contesta(t)).toBeNull(); expect(contesta(t, true)).toBeNull(); });
});

describe('eco-13 · lo que oye', () => {
  it.each(['sí hazlo', 'Hazlo', 'no'])('el dictado no pone puntos: «%s» se entiende igual', (t) => expect(contesta(t, true)).toBe(t === 'no' ? 'no' : 'si'));
  it('junta lo que el modelo separa, y nada más', () => {
    expect(juntar('Recuerda me llamar mañana')).toBe('Recuerdame llamar mañana');
    expect(juntar('Agenda le una sonografía')).toBe('Agendale una sonografía');
    expect(juntar('Mi agenda la vi ayer; cancela la cita')).toBe('Mi agenda la vi ayer; cancela la cita');
  });
  it('pasa a 16 bits sin salirse', async () => {
    const { aPcm } = await import('../src/marco/eco/oido');
    expect([...aPcm(Float32Array.from([0, 1, -1, 2, -2, 0.5]))]).toEqual([0, 32767, -32767, 32767, -32767, 16384]);
  });
});

describe('micrófono sin descargas · con qué se entiende', () => {
  const montar = async (con: { dictado?: boolean; graba?: boolean; responde?: () => Response }) => {
    vi.resetModules();
    vi.stubGlobal('webkitSpeechRecognition', con.dictado ? class {} : undefined);
    vi.stubGlobal('MediaRecorder', con.graba === false ? undefined : class {}); vi.stubGlobal('AudioContext', class {});
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => null } });
    const pide = vi.fn(async (_u: string, _i?: RequestInit) => (con.responde ?? (() => new Response('{"texto":"recuerda me llamar"}')))()); vi.stubGlobal('fetch', pide);
    return { ...(await import('../src/marco/eco/oido')), pide };
  };
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  it('con ElevenLabs listo, la nube; si no, el dictado; sin nada, no hay micrófono', async () => {
    const a = await montar({ dictado: true });
    expect([a.modoOido(true), a.modoOido(false)]).toEqual(['nube', 'dictado']);
    const b = await montar({ dictado: false });
    expect([b.modoOido(true), b.modoOido(false)]).toEqual(['nube', null]);
    expect((await montar({ dictado: true, graba: false })).modoOido(true)).toBe('dictado');
  });
  it('manda el audio a la API y junta lo que separa', async () => {
    const a = await montar({});
    expect(await a.entender(new Float32Array(16_000))).toBe('recuerdame llamar');
    const [u, i] = a.pide.mock.calls[0]!;
    expect(u).toContain('/api/eco/oir');
    expect(((i!.body as FormData).get('audio') as File).size).toBe(32_000);
  });
  it('si ElevenLabs falla, sigue el dictado diez minutos; ir rápido no es una falla', async () => {
    vi.useFakeTimers({ toFake: ['performance'] });
    const a = await montar({ dictado: true, responde: () => new Response('{"error":"no","codigo":"voz_saldo"}', { status: 502 }) });
    a.anotarFalla(await a.entender(new Float32Array(1600)).catch((e: unknown) => e));
    expect(a.modoOido(true)).toBe('dictado');
    vi.advanceTimersByTime(10 * 60_000 + 1);
    expect(a.modoOido(true)).toBe('nube');
    a.anotarFalla(new DOMException('no', 'NotAllowedError'));
    expect(a.modoOido(true)).toBe('nube');
    // Lo grabado no se pudo leer en este equipo
    a.anotarFalla(new DOMException('no', 'EncodingError'));
    expect(a.modoOido(true)).toBe('dictado');
    const b = await montar({ dictado: true, responde: () => new Response('{"error":"no","codigo":"limite"}', { status: 429 }) });
    b.anotarFalla(await b.entender(new Float32Array(1600)).catch((e: unknown) => e));
    expect(b.modoOido(true)).toBe('nube');
  });
});
