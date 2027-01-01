import { beforeEach, describe, expect, it, vi } from 'vitest';

const registrarLog = vi.fn(async () => {});
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog }));
const { anotarVista, leerYAnotar } = await import('../src/modulos/acceso/vistas-clinicas');
const p = { ip: '127.0.0.1', ua: 'prueba' }, MIN = 60_000;

describe('quién abrió el expediente', () => {
  beforeEach(() => registrarLog.mockClear());
  it('anota una vez cada 10 minutos por persona y registro, sin el nombre del paciente', async () => {
    await anotarVista(1, 'ficha_ver', 5, p, 100 * MIN);
    await anotarVista(1, 'ficha_ver', 5, p, 109 * MIN);
    expect(registrarLog).toHaveBeenCalledTimes(1);
    expect(registrarLog).toHaveBeenCalledWith(1, 'ficha_ver', 'pacientes', 'Ficha del paciente #5: abrió', p, { referencia: 5 });
    await anotarVista(1, 'ficha_ver', 5, p, 111 * MIN);
    await anotarVista(2, 'ficha_ver', 5, p, 111 * MIN);
    await anotarVista(1, 'ficha_ver', 6, p, 111 * MIN);
    expect(registrarLog).toHaveBeenCalledTimes(4);
  });
  it('no anota lo que no se pudo leer ni un registro nuevo (sin número)', async () => {
    await expect(leerYAnotar(1, 'historia_ver', p, Promise.reject(new Error('404')), () => 9)).rejects.toThrow('404');
    await leerYAnotar(1, 'evaluacion_ver', p, Promise.resolve({}), () => 0);
    expect(registrarLog).not.toHaveBeenCalled();
  });
});
