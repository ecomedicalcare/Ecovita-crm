/** Seguridad del login (8-dic-2026): cifrado del secreto 2FA (S5), normalización del usuario (S7) y huella del navegador (S6). */
import { beforeAll, describe, expect, it } from 'vitest';
import { normalizarUsuario, resumenAgente } from '../src/modulos/acceso/huellas';

beforeAll(() => {
  process.env.JWT_ACCESS_SECRET = 'a'.repeat(40);
  process.env.JWT_REFRESH_SECRET = 'b'.repeat(40);
  process.env.DOSFA_CLAVE = 'c'.repeat(48);
});

describe('secreto 2FA cifrado', () => {
  it('cifra y descifra; cada vez con un iv distinto', async () => {
    const { cifrarSecreto, descifrarSecreto } = await import('../src/lib/auth/secreto2fa');
    const a = cifrarSecreto('JBSWY3DPEHPK3PXP');
    const b = cifrarSecreto('JBSWY3DPEHPK3PXP');
    expect(a.startsWith('enc1:')).toBe(true);
    expect(a).not.toBe(b);
    expect(descifrarSecreto(a)).toBe('JBSWY3DPEHPK3PXP');
  });
  it('lee los secretos viejos sin cifrar y rechaza uno alterado', async () => {
    const { cifrarSecreto, descifrarSecreto } = await import('../src/lib/auth/secreto2fa');
    expect(descifrarSecreto('JBSWY3DPEHPK3PXP')).toBe('JBSWY3DPEHPK3PXP');
    const c = cifrarSecreto('JBSWY3DPEHPK3PXP');
    const roto = c.slice(0, -4) + (c.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    expect(descifrarSecreto(roto)).toBe('');
  });
});

describe('usuario normalizado', () => {
  it('quita invisibles y unifica letras de ancho completo', () => {
    expect(normalizarUsuario('  ｊｕａｎ​ ')).toBe('juan');
    expect(normalizarUsuario('ana﻿@correo.do')).toBe('ana@correo.do');
  });
});

describe('navegador sin versión', () => {
  it('reconoce sistema y navegador', () => {
    const win = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
    const win2 = win.replace('131.0', '132.0');
    expect(resumenAgente(win)).toBe('Chrome en Windows');
    expect(resumenAgente(win2)).toBe(resumenAgente(win));
    expect(resumenAgente('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1')).toBe('Safari en iOS');
    expect(resumenAgente(win.replace('Safari/537.36', 'Safari/537.36 Edg/131.0'))).toBe('Edge en Windows');
  });
});
