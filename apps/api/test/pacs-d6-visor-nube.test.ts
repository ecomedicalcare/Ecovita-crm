/** pacs-d6 · qué contesta Ecognia al servidor del visor en la nube (decidir) y la clave de servicio. */
import { describe, expect, it, vi } from 'vitest';
import { decidir, hashClaveVisor, type BuscadorClaves } from '../src/modulos/pacs/visor-nube/decidir';

const UID_A = '1.2.826.0.1.3680043.8.498.1001';
const UID_B = '1.2.826.0.1.3680043.8.498.2002';
const VISOR = `ecv_${'a'.repeat(43)}`;
const VENCIDA = `ecv_${'v'.repeat(43)}`;
const PUENTE = `ecp_${'p'.repeat(43)}`;
const REVOCADO = `ecp_${'r'.repeat(43)}`;

const buscador: BuscadorClaves = {
  sesion: async (h) => (h === hashClaveVisor(VISOR) ? { uid: UID_A, segundos: 1700 } : h === hashClaveVisor(VENCIDA) ? { uid: UID_A, segundos: 0 } : null),
  puente: async (h) => h === hashClaveVisor(PUENTE),
};
// Así llega del plugin de Orthanc 26.11.1 (anotado del servidor de prueba el 26-dic-2026)
const estudio = (uid: string, token: string, method = 'get') => ({ 'dicom-uid': uid, level: 'study', method, 'orthanc-id': 'eb9be130-5b673976',
  'server-id': 'visor-ecognia', 'token-key': 'Authorization', 'token-value': `Bearer ${token}` });
const sistema = (uri: string, token: string, method = 'post') => ({ level: 'system', method, uri, 'server-id': 'visor-ecognia', 'token-key': 'Authorization', 'token-value': `Bearer ${token}` });

describe('clave del visor (mirar un estudio)', () => {
  it('abre su estudio, y Orthanc guarda el «sí» como mucho 60 s', async () => {
    expect(await decidir(estudio(UID_A, VISOR), buscador)).toEqual({ granted: true, validity: 60 });
  });
  it('también llega como ?token= (sin «Bearer»)', async () => {
    expect((await decidir({ ...estudio(UID_A, VISOR), 'token-key': 'token', 'token-value': VISOR }, buscador)).granted).toBe(true);
  });
  it('no abre otro estudio, ni vencida, ni para borrar o escribir', async () => {
    expect((await decidir(estudio(UID_B, VISOR), buscador)).granted).toBe(false);
    expect((await decidir(estudio(UID_A, VENCIDA), buscador)).granted).toBe(false);
    for (const m of ['delete', 'post', 'put']) expect((await decidir(estudio(UID_A, VISOR, m), buscador)).granted).toBe(false);
  });
  it('no sirve fuera del nivel de estudio (búsquedas entre todos, subir)', async () => {
    expect((await decidir(sistema('/dicom-web/studies', VISOR, 'get'), buscador)).granted).toBe(false);
    expect((await decidir(sistema('/instances', VISOR), buscador)).granted).toBe(false);
  });
  it('el «sí» nunca dura más que la clave', async () => {
    const corto: BuscadorClaves = { ...buscador, sesion: async () => ({ uid: UID_A, segundos: 12.7 }) };
    expect(await decidir(estudio(UID_A, VISOR), corto)).toEqual({ granted: true, validity: 12 });
  });
});

describe('clave del puente (subir originales)', () => {
  it('un puente activo sube a /instances', async () => {
    expect(await decidir(sistema('/instances', PUENTE), buscador)).toEqual({ granted: true, validity: 60 });
  });
  it('revocado no sube, y la clave del puente no sirve para mirar ni para otra ruta', async () => {
    expect((await decidir(sistema('/instances', REVOCADO), buscador)).granted).toBe(false);
    expect((await decidir(estudio(UID_A, PUENTE), buscador)).granted).toBe(false);
    expect((await decidir(sistema('/tools/execute-script', PUENTE), buscador)).granted).toBe(false);
    expect((await decidir(sistema('/instances', PUENTE, 'delete'), buscador)).granted).toBe(false);
  });
});

describe('lo demás', () => {
  it('sin clave, clave corta, de otro tipo o cuerpo raro: no, sin preguntar a la base', async () => {
    const espia: BuscadorClaves = { sesion: vi.fn(async () => null), puente: vi.fn(async () => false) };
    for (const c of [{ ...estudio(UID_A, ''), 'token-value': '' }, estudio(UID_A, 'ecv_corta'), estudio(UID_A, `xyz_${'a'.repeat(43)}`), null, 'hola', { level: 'raro' }]) {
      expect((await decidir(c, espia)).granted).toBe(false);
    }
    expect(espia.sesion).not.toHaveBeenCalled();
    expect(espia.puente).not.toHaveBeenCalled();
  });
});

describe('clave de servicio', () => {
  it('sin clave configurada nadie entra; con ella, solo el usuario «visor» con esa clave', async () => {
    vi.resetModules();
    vi.doMock('@/lib/env', () => ({ env: () => ({ VISOR_CLAVE_SERVICIO: process.env.T_CLAVE ?? '' }) }));
    vi.doMock('@/lib/pg', () => ({ ej: vi.fn(), uno: vi.fn() }));
    const { servicioValido } = await import('../src/modulos/pacs/visor-nube/validar');
    const req = (h: string) => new Request('http://x/api/pacs/visor/validar', { method: 'POST', headers: { authorization: h } });
    const basic = (u: string, c: string) => `Basic ${Buffer.from(`${u}:${c}`).toString('base64')}`;
    process.env.T_CLAVE = '';
    expect(servicioValido(req(basic('visor', '')))).toBe(false);
    process.env.T_CLAVE = 'k'.repeat(48);
    expect(servicioValido(req(basic('visor', 'k'.repeat(48))))).toBe(true);
    expect(servicioValido(req(basic('visor', 'k'.repeat(47))))).toBe(false);
    expect(servicioValido(req(basic('otro', 'k'.repeat(48))))).toBe(false);
    expect(servicioValido(req(''))).toBe(false);
    delete process.env.T_CLAVE;
  });
});
