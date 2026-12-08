/** acc-2/acc-3: quién es la persona que vuelve de Google o Microsoft (claims del id_token ya verificado). */
import { describe, expect, it } from 'vitest';
import { identidadDe } from '../src/modulos/acceso/externo/proveedores';

const TID = '11111111-2222-3333-4444-555555555555';
const ms = (x: Record<string, unknown> = {}) => ({ iss: `https://login.microsoftonline.com/${TID}/v2.0`, tid: TID, oid: 'abc', email: 'Ana@Clinica.do', ...x });

describe('Google', () => {
  it('usa el correo solo si Google lo verificó', () => {
    expect(identidadDe('google', { iss: 'https://accounts.google.com', sub: '42', email: 'A@b.com', email_verified: true }, false, '')).toEqual({ id: '42', correo: 'a@b.com', nombre: '' });
    expect(identidadDe('google', { iss: 'accounts.google.com', sub: '42', email: 'a@b.com', email_verified: false }, false, '')?.correo).toBeNull();
  });
  it('rechaza otro emisor o sin sub', () => {
    expect(identidadDe('google', { iss: 'https://otro.com', sub: '42' }, false, '')).toBeNull();
    expect(identidadDe('google', { iss: 'https://accounts.google.com' }, false, '')).toBeNull();
  });
});

describe('Microsoft', () => {
  it('con el inquilino propio: id estable (inquilino:objeto) y correo confiable', () => {
    expect(identidadDe('microsoft', ms(), true, TID)).toEqual({ id: `${TID}:abc`, correo: 'ana@clinica.do', nombre: '' });
  });
  it('con «organizations» no se confía en el correo (solo entra lo ya vinculado)', () => {
    expect(identidadDe('microsoft', ms(), false, 'organizations')?.correo).toBeNull();
  });
  it('rechaza otro inquilino, el emisor que no coincide y las cuentas personales', () => {
    expect(identidadDe('microsoft', ms(), true, '99999999-2222-3333-4444-555555555555')).toBeNull();
    expect(identidadDe('microsoft', ms({ iss: 'https://login.microsoftonline.com/otro/v2.0' }), true, TID)).toBeNull();
    const personal = '9188040d-6c67-4c5b-b112-36a304b66dad';
    expect(identidadDe('microsoft', ms({ tid: personal, iss: `https://login.microsoftonline.com/${personal}/v2.0` }), false, 'common')).toBeNull();
  });
});
