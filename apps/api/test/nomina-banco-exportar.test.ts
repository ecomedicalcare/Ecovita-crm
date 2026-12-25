/** nom-6 · archivo del banco: sin banco elegido no sale, una cuenta vacía se avisa y el nombre lleva el banco. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ cfg: '' as string, filas: [] as Record<string, unknown>[], aprobo: null as number | null }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async () => ({ quincena: '2026-12-01', estado: 'aprobada', tipo: 'quincena', anio: null, aprobo: db.aprobo })),
  sel: vi.fn(async () => db.filas),
  ej: vi.fn(),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error {
    constructor(
      public status: number,
      m: string,
      public codigo?: string,
    ) {
      super(m);
    }
  },
}));
vi.mock('@/lib/cifrado', () => ({ descifrar: (b: Buffer) => b }));
vi.mock('../src/modulos/acceso/config', () => ({
  cfgTexto: vi.fn(async (k: string) => (k === 'nom_banco_config' ? db.cfg : '')),
  recargarConfig: vi.fn(),
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async () => undefined) }));
vi.mock('../src/modulos/nomina/comun', () => ({
  exigir: () => undefined,
  hoyRD: () => '2026-12-15',
  puede: () => true,
  validar: (_: unknown, d: unknown) => d,
}));
import { exportarBanco } from '../src/modulos/nomina/quincenas-banco';

const q = { uid: 5, claims: {} as never },
  P = { ip: '127.0.0.1', ua: 'prueba' };
const fila = (cuenta: string) => ({
  documento: '001-0000001-1',
  nombre: 'Ana Prueba',
  tipo: 'ahorro',
  cifrada: cuenta ? Buffer.from(cuenta) : null,
  neto: 100,
  correo: null,
  codigo: 'E-1',
});
beforeEach(() => {
  db.cfg = JSON.stringify({ banco: 'bhd', propio: null, cuentaEmpresa: '' });
  db.filas = [fila('123')];
  db.aprobo = null;
});

describe('exportar el archivo del banco', () => {
  it('nom-9: quien aprobó la corrida no baja el archivo', async () => {
    db.aprobo = 5;
    await expect(exportarBanco(q, 1, P)).rejects.toMatchObject({ status: 403, codigo: 'propia' });
  });
  it('sin banco elegido pide elegirlo', async () => {
    db.cfg = '';
    await expect(exportarBanco(q, 1, P)).rejects.toMatchObject({ status: 409, codigo: 'banco' });
  });
  it('una cuenta vacía detiene el archivo y dice de quién es', async () => {
    db.filas = [fila('')];
    await expect(exportarBanco(q, 1, P)).rejects.toThrow(/Ana Prueba/);
  });
  it('sale en el formato del banco elegido, con su extensión', async () => {
    const r = await exportarBanco(q, 1, P);
    expect(r.headers.get('Content-Disposition')).toContain('nomina-bhd-leon-2026-12-01.csv');
    expect(await r.text()).toContain('001-0000001-1;Ana Prueba;123;CA;100.00');
  });
});
