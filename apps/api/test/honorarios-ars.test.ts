/** hon-2a · quién le factura a la ARS: solo quien gestiona, bitácora con antes y después, y avisos de choque. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ ej: [] as string[], conteos: [] as object[], anot: [] as object[], antes: null as object | null, log: vi.fn(async () => undefined) }));
vi.mock('@/lib/pg', () => {
  const uno = vi.fn(async (s: string) => (s.includes('clinico.medicos') ? { nombre: 'Ana Ficticia' } : s.includes('FROM finanzas.ars WHERE') ? { nombre: 'ARS Prueba' }
    : s.includes('UPDATE clinico.medico_ars') ? db.antes : s.includes('FOR UPDATE') ? db.antes : null));
  return {
    uno, ej: vi.fn(async (s: string) => { db.ej.push(s); return 1; }), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
    sel: vi.fn(async (s: string) => (s.includes('WITH c AS') ? db.conteos : s.includes('clinico.medico_ars') ? db.anot : [])),
  };
});
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));

const { avisosHonorarios, guardarMedicoArs, quienFactura, quitarMedicoArs } = await import('../src/modulos/honorarios/ars');
const gestiona = { uid: 9, claims: { rol: 'admin', permisos: ['puede_ver_honorarios', 'puede_gestionar_honorarios'] } } as never;
const soloVer = { uid: 8, claims: { rol: 'admin', permisos: ['puede_ver_honorarios'] } } as never;
const p = {} as never;
const cuenta = (o: object) => ({ medico_id: 7, medico: 'Ana Ficticia', ars_id: 3, ars: 'ARS Prueba', citas: 6, enviadas: 0, sin_enviar: 6, recientes: 0, ...o });

describe('hon-2a: ARS y códigos', () => {
  beforeEach(() => { db.ej = []; db.conteos = []; db.anot = []; db.antes = null; db.log.mockClear(); });

  it('solo quien gestiona los honorarios anota o ve el reporte', async () => {
    await expect(guardarMedicoArs(soloVer, { medico_id: 7, ars_id: 3, factura: 'medico' }, p)).rejects.toMatchObject({ status: 403 });
    await expect(quienFactura(soloVer)).rejects.toMatchObject({ status: 403 });
    expect(db.ej).toHaveLength(0);
  });
  it('anota nueva o cambia la que hay, con bitácora', async () => {
    await guardarMedicoArs(gestiona, { medico_id: 7, ars_id: 3, codigo: 'P-123', factura: 'medico' }, p);
    expect(db.ej[0]).toContain('INSERT INTO clinico.medico_ars');
    db.antes = { id: 1, medico_id: 7, ars_id: 3, ars: 'ARS Prueba', codigo: null, factura: 'clinica' };
    await guardarMedicoArs(gestiona, { medico_id: 7, ars_id: 3, factura: 'medico' }, p);
    expect(db.ej[1]).toContain('UPDATE clinico.medico_ars');
    expect(db.log).toHaveBeenLastCalledWith(9, 'medico_ars', 'honorarios', expect.stringContaining('factura el médico'), p,
      expect.objectContaining({ referencia: 7, nuevos: expect.objectContaining({ antes: db.antes }) }));
  });
  it('quitar una que no está avisa', async () => {
    await expect(quitarMedicoArs(gestiona, { medico_id: 7, ars_id: 3 }, p)).rejects.toMatchObject({ status: 404 });
  });
  it('el reporte sugiere y suma lo anotado sin citas', async () => {
    db.conteos = [cuenta({})];
    db.anot = [{ medico_id: 7, ars_id: 4, ars: 'ARS Otra', codigo: 'X1', factura: 'medico' }];
    const r = await quienFactura(gestiona);
    expect(r.filas).toHaveLength(2);
    expect(r.filas.find((f) => f.ars_id === 3)).toMatchObject({ sugerida: 'medico', anotado: null, choque: 'sin_enviar' });
    expect(r.filas.find((f) => f.ars_id === 4)).toMatchObject({ citas: 0, anotado: 'medico', choque: null });
  });
  it('avisa el cobro doble con un id que cambia si cambian las citas', async () => {
    db.conteos = [cuenta({ enviadas: 2, sin_enviar: 0 })];
    db.anot = [{ medico_id: 7, ars_id: 3, ars: 'ARS Prueba', codigo: null, factura: 'medico' }];
    expect(await avisosHonorarios()).toEqual([expect.objectContaining({ id: 'hon_ars_doble_7_3_2', tipo: 'doble', citas: 2 })]);
  });
});
