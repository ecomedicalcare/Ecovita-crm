/** N1-04: contraseñas filtradas (Have I Been Pwned) y frases largas. Contraseñas ficticias y red de mentira. */
import { createHash } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { esFraseLarga } from '@ecovita/shared';

const e = vi.hoisted(() => ({ CLAVES_FILTRADAS_URL: 'http://falso' }));
vi.mock('@/lib/env', () => ({ env: () => e }));
vi.mock('@/lib/auth/password', () => ({ verificarPassword: () => Promise.resolve(false) }));
import { validarPassword } from '../src/modulos/acceso/password';
import type { Politica } from '../src/modulos/acceso/politica';

const pol = { pwdMin: 10, pwdMayus: true, pwdNum: true, pwdEspecial: true, pwdSinDatos: true } as Politica;
const BUENA = 'Ficticia#2027';
const sha = (s: string) => createHash('sha1').update(s).digest('hex').toUpperCase();
const red = vi.fn();
const responde = (texto: string, status = 200) => red.mockResolvedValue(new Response(texto, { status }));

beforeEach(() => { e.CLAVES_FILTRADAS_URL = 'http://falso'; red.mockReset(); vi.stubGlobal('fetch', red); vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe('contraseñas filtradas', () => {
  it('rechaza la que aparece en la lista', async () => {
    responde(`${'0'.repeat(35)}:3\r\n${sha(BUENA).slice(5)}:12`);
    expect(await validarPassword(BUENA, pol)).toEqual([expect.stringContaining('filtración')]);
  });

  it('acepta la que no está y la que solo sale como relleno con cuenta 0', async () => {
    responde(`${'0'.repeat(35)}:3\r\n${sha(BUENA).slice(5)}:0`);
    expect(await validarPassword(BUENA, pol)).toEqual([]);
  });

  it('solo manda 5 caracteres de la huella, con relleno', async () => {
    responde('');
    await validarPassword(BUENA, pol, { username: 'usuaria.prueba', email: 'prueba@ejemplo.do' });
    const [url, init] = red.mock.calls[0]!;
    expect(url).toBe(`http://falso/range/${sha(BUENA).slice(0, 5)}`);
    expect(init.headers['Add-Padding']).toBe('true');
    expect(JSON.stringify([url, init])).not.toMatch(/Ficticia#2027|usuaria|ejemplo/);
    expect(JSON.stringify([url, init])).not.toContain(sha(BUENA).slice(5));
  });

  it('si el servicio falla o no responde, deja pasar y no escribe la contraseña', async () => {
    responde('', 503);
    expect(await validarPassword(BUENA, pol)).toEqual([]);
    red.mockRejectedValue(new Error('sin red'));
    expect(await validarPassword(BUENA, pol)).toEqual([]);
    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain(BUENA);
  });

  it('no pregunta si ya falla otra regla ni si está apagado', async () => {
    expect((await validarPassword('corta', pol)).length).toBeGreaterThan(0);
    e.CLAVES_FILTRADAS_URL = '';
    expect(await validarPassword(BUENA, pol)).toEqual([]);
    expect(red).not.toHaveBeenCalled();
  });
});

describe('frase larga', () => {
  it('de 15 o más no necesita mayúsculas, números ni símbolos', async () => {
    responde('');
    expect(await validarPassword('mango lluvia tren', pol)).toEqual([]);
    expect((await validarPassword('mango lluvia', pol)).length).toBe(2);
  });

  it('repetir pocas letras no cuenta, y siguen prohibidos los datos propios', async () => {
    expect(esFraseLarga('aaaaaaaaaaaaaaabc')).toBe(false);
    expect(await validarPassword('mango lluvia marisol', pol, { nombre: 'Marisol Ficticia' })).toEqual([expect.stringContaining('No debe contener')]);
  });
});
