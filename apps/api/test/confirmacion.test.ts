/** N2-03: el pase de «confirma que eres tú» vale para una persona y una sesión, y vence. */
import { SignJWT } from 'jose';
import { afterEach, describe, expect, it, vi } from 'vitest';

const SECRETO = 'ficticio-solo-para-pruebas-0123456789-abcdef';
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: SECRETO }) }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
import { exigirConfirmacion, firmarConfirmacion } from '../src/modulos/acceso/confirmacion';

const ctx = (uid: number, fam?: string) => ({ usuarioId: uid, claims: { fam } }) as never;
const req = (pase?: string) => new Request('http://x/', { headers: pase ? { 'X-Confirmacion': pase } : {} });
const NO = { status: 403, codigo: 'confirmar_identidad' };
afterEach(() => { vi.useRealTimers(); });

describe('exigirConfirmacion', () => {
  it('deja pasar a la misma persona en la misma sesión', async () => {
    await expect(exigirConfirmacion(req(await firmarConfirmacion(7, 'a')), ctx(7, 'a'))).resolves.toBeUndefined();
  });
  it('sin pase, con uno alterado, de otra persona o de otra sesión, lo pide', async () => {
    const pase = await firmarConfirmacion(7, 'a');
    await expect(exigirConfirmacion(req(), ctx(7, 'a'))).rejects.toMatchObject(NO);
    await expect(exigirConfirmacion(req(`${pase}x`), ctx(7, 'a'))).rejects.toMatchObject(NO);
    await expect(exigirConfirmacion(req(pase), ctx(8, 'a'))).rejects.toMatchObject(NO);
    await expect(exigirConfirmacion(req(pase), ctx(7, 'b'))).rejects.toMatchObject(NO);
    await expect(exigirConfirmacion(req(await firmarConfirmacion(7, '')), ctx(7))).rejects.toMatchObject(NO);
  });
  it('vence a los 10 minutos', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-01T12:00:00Z') });
    const pase = await firmarConfirmacion(7, 'a');
    vi.setSystemTime(new Date('2027-01-01T12:09:50Z'));
    await expect(exigirConfirmacion(req(pase), ctx(7, 'a'))).resolves.toBeUndefined();
    vi.setSystemTime(new Date('2027-01-01T12:10:10Z'));
    await expect(exigirConfirmacion(req(pase), ctx(7, 'a'))).rejects.toMatchObject(NO);
  });
  it('un token de acceso no sirve como pase', async () => {
    const acceso = await new SignJWT({ fam: 'a' }).setProtectedHeader({ alg: 'HS256' }).setSubject('7').setAudience('ecovita-web').setExpirationTime('15m').sign(new TextEncoder().encode(SECRETO));
    await expect(exigirConfirmacion(req(acceso), ctx(7, 'a'))).rejects.toMatchObject(NO);
  });
});
