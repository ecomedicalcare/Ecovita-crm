/** hon-2b · Producción: período válido, la ARS que factura el médico queda fuera y la exportación va a la bitácora estricta. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ partes: [] as object[], log: vi.fn(async () => undefined) }));
vi.mock('@/lib/pg', () => ({
  sel: vi.fn(async (s: string) => (s.includes('honorario_reglas') ? [{ id: 1, medico_id: null, alcance: 'todo', especialidad_id: null, categoria_id: null,
    item_id: null, rol: 'realiza', modelo: 'porcentaje', porcentaje: 50, fijo: null, descontar_insumos: false, desde: '2020-01-01', hasta: null }]
    : s.includes('clinico.medicos') ? [{ id: 7, nombre: 'Ana Ficticia', especialidad_id: null }] : [])),
  uno: vi.fn(async () => null), ej: vi.fn(async () => 1), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));
vi.mock('../src/modulos/honorarios/partes', () => ({ partesCobradas: vi.fn(async () => db.partes) }));

const { datosProduccion, exportarProduccion } = await import('../src/modulos/honorarios/produccion');
const { produccionHonorarios } = await import('@ecovita/shared');
const q = { uid: 9, claims: { rol: 'admin', permisos: ['puede_ver_honorarios'] } } as never;
const s = (o: Record<string, string>) => new URLSearchParams(o);
const parte = (o: object) => ({ medico_id: 7, id: 'a', clave: 'c1', fecha: '2020-03-02', servicio: 'Sonografía ficticia', item_id: 1, categoria_id: 9, cantidad: 1, base: 1000, ...o });

describe('hon-2b: producción de honorarios', () => {
  beforeEach(() => { db.partes = []; db.log.mockClear(); });

  it('valida el período', async () => {
    await expect(datosProduccion(q, s({ desde: '2020-03-15', hasta: '2020-03-01' }))).rejects.toMatchObject({ status: 400 });
    await expect(datosProduccion(q, s({ desde: '2099-01-01', hasta: '2099-01-15' }))).rejects.toMatchObject({ status: 400, codigo: 'hasta' });
    await expect(datosProduccion(q, s({ desde: '2020-01-01', hasta: '2020-06-30' }))).rejects.toMatchObject({ status: 400 });
  });
  it('agrupa por médico y deja fuera la ARS que factura él', async () => {
    db.partes = [parte({}), parte({ id: 'b', origen: 'ars', ars: 'ARS Prueba', base: 2000, excluida: 'Le factura él mismo a ARS Prueba: no se le liquida' })];
    const d = await datosProduccion(q, s({ desde: '2020-03-01', hasta: '2020-03-15' }));
    expect(d.medicos).toHaveLength(1);
    expect(produccionHonorarios(d).medicos[0]).toMatchObject({ nombre: 'Ana Ficticia', paciente: 1000, ars: 0, excluido: 2000, honorario: 500 });
  });
  it('exporta el CSV y lo anota en la bitácora estricta', async () => {
    db.partes = [parte({})];
    const r = await exportarProduccion(q, s({ desde: '2020-03-01', hasta: '2020-03-15', medico: '7' }), {} as never);
    const t = await r.text();
    expect(t).toContain('Ana Ficticia');
    expect(t).toContain('Total Ana Ficticia');
    expect(db.log).toHaveBeenCalledWith(9, 'exportar_produccion_honorarios', expect.anything(), expect.stringContaining('Ana Ficticia'), expect.anything(),
      expect.objectContaining({ referencia: 7, estricto: true }));
  });
});
