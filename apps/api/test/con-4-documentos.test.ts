/** con-4 · de quién es un documento emitido desde la consulta y qué exigen la licencia y la constancia. Base simulada, datos FICTICIOS. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ fila: null as Record<string, unknown> | null }));
vi.mock('@/lib/pg', () => ({ uno: vi.fn(async () => m.fila), sel: vi.fn(async () => []), ej: vi.fn(), tx: vi.fn() }));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('../src/modulos/certificados/comun', () => ({
  err: (t: string) => Object.assign(new Error(t), { status: 400 }),
  fecha: (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? '')) ? String(v) : null),
}));
const { ligarConsulta, ligarEmitido } = await import('../src/modulos/consultorio/ligar');
const { camposDeConsulta } = await import('../src/modulos/certificados/deConsulta');
const quien = (uid: number, rol = 'editor') => ({ uid, claims: { rol, permisos: [] } }) as never;

beforeEach(() => { m.fila = { id: 5, medico: 9001, paciente: 1, usuario: 7 }; });

describe('ligar a la consulta', () => {
  it('sin consulta no liga nada; con la suya, firma su médico', async () => {
    expect(await ligarConsulta(quien(7), undefined, 1)).toBeNull();
    expect(await ligarConsulta(quien(7), 5, 1)).toEqual({ id: 5, medico: 9001 });
    expect(await ligarConsulta(quien(99, 'superadmin'), 5, 1)).toEqual({ id: 5, medico: 9001 });
  });
  it('ni otro médico, ni otro paciente, ni una consulta sin médico o que no existe', async () => {
    await expect(ligarConsulta(quien(8), 5, 1)).rejects.toMatchObject({ status: 403 });
    await expect(ligarConsulta(quien(7), 5, 2)).rejects.toMatchObject({ status: 409, codigo: 'paciente' });
    m.fila = { ...m.fila, medico: null };
    await expect(ligarConsulta(quien(7), 5, 1)).rejects.toMatchObject({ status: 409, codigo: 'sin_medico' });
    m.fila = null;
    await expect(ligarConsulta(quien(7), 5, 1)).rejects.toMatchObject({ status: 404 });
  });
  it('lo emitido lo corrige quien lo firmó, aunque la consulta pase a otro médico', async () => {
    expect(await ligarEmitido(quien(7), 5, 1, 9001)).toEqual({ id: 5, medico: 9001 });
    await expect(ligarEmitido(quien(7), 5, 1, 9002)).rejects.toMatchObject({ status: 403 });
    expect(await ligarEmitido(quien(99, 'superadmin'), 5, 1, 9002)).toEqual({ id: 5, medico: 9002 });
    expect(await ligarEmitido(quien(7), null, 1, 9002)).toBeNull();
  });
});

describe('licencia y constancia', () => {
  const lic = { texto_personalizado: 'x', fecha_inicio: '2026-12-30', reposo_dias: '3' };
  const asi = { texto_personalizado: 'x', fecha_inicio: '2026-12-25', hora_llegada: '09:00', hora_salida: '09:40' };
  it('la fecha final la calcula la API', () => {
    expect(camposDeConsulta('licencia', { ...lic, fecha_fin: '2030-01-01', dirigido_a: ' <b>Empresa</b> ' })).toMatchObject({ fi: '2026-12-30', ff: '2027-01-01', reposo: 3, dirigido: 'Empresa' });
    expect(camposDeConsulta('escolar', {})).toBeNull();
  });
  it('rechaza lo incompleto', () => {
    for (const x of [{ reposo_dias: '0' }, { reposo_dias: '400' }, { fecha_inicio: '' }, { texto_personalizado: '[NO_PAC_TABLE]\n' }, { texto_personalizado: 'reposo de [REPOSO_DIAS] días' }]) expect(() => camposDeConsulta('licencia', { ...lic, ...x })).toThrow();
    for (const x of [{ hora_llegada: '' }, { hora_salida: '08:00' }, { hora_salida: '25:00' }, { fecha_inicio: '' }]) expect(() => camposDeConsulta('asistencia', { ...asi, ...x })).toThrow();
    expect(camposDeConsulta('asistencia', asi)).toMatchObject({ llegada: '09:00', salida: '09:40', reposo: null });
  });
});
