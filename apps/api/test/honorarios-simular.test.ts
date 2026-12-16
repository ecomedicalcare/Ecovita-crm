/** hon-1b · simulador de honorarios: solo quien gestiona, período ya pasado de hasta 3 meses, y la exportación pasa por la
 * bitácora (si no se registra, no sale). Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ sel: [] as string[], log: vi.fn(async () => undefined) }));
vi.mock('@/lib/pg', () => ({
  sel: vi.fn(async (s: string) => {
    db.sel.push(s);
    if (s.includes('honorario_reglas')) return [{ id: 1, medico_id: null, alcance: 'todo', especialidad_id: null, categoria_id: null, item_id: null, rol: 'realiza', modelo: 'porcentaje', porcentaje: 50, fijo: null, descontar_insumos: false, desde: '2026-12-01', hasta: null }];
    return [{ id: '11-e1', fecha: '2026-12-02', servicio: 'Sonografía', item_id: 3, categoria_id: 9, cantidad: 1, base: 1000 }];
  }),
  uno: vi.fn(async (s: string) => (s.includes('clinico.medicos') ? { nombre: 'Marta Prueba Ficticia', especialidad_id: 1 } : null)),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));
vi.mock('../src/modulos/agenda/dinero', () => ({ CTE_DINERO: 'mv AS (SELECT 1)' }));
vi.mock('../src/modulos/honorarios/comun', async (o) => ({ ...(await o<object>()), hoyRD: () => '2026-12-16' }));

const { datosSimulacion, exportarSimulacion } = await import('../src/modulos/honorarios/simular');
const gestiona = { uid: 9, claims: { rol: 'admin', permisos: ['puede_ver_honorarios', 'puede_gestionar_honorarios'] } } as never;
const soloVer = { uid: 8, claims: { rol: 'admin', permisos: ['puede_ver_honorarios'] } } as never;
const qs = (x: Record<string, string>) => new URLSearchParams(x);

describe('hon-1b: simulador', () => {
  beforeEach(() => { db.sel = []; db.log.mockClear(); });

  it('solo quien gestiona los honorarios', async () => {
    await expect(datosSimulacion(soloVer, qs({ medico: '7' }))).rejects.toMatchObject({ status: 403 });
    expect(db.sel).toHaveLength(0);
  });
  it('por defecto la quincena anterior; nada de hoy en adelante ni más de 3 meses', async () => {
    expect(await datosSimulacion(gestiona, qs({ medico: '7' }))).toMatchObject({ desde: '2026-12-01', hasta: '2026-12-15', cobra: true, nombre: 'Marta Prueba Ficticia' });
    await expect(datosSimulacion(gestiona, qs({ medico: '7', desde: '2026-12-01', hasta: '2026-12-16' }))).rejects.toMatchObject({ status: 400 });
    await expect(datosSimulacion(gestiona, qs({ medico: '7', desde: '2026-08-01', hasta: '2026-12-15' }))).rejects.toMatchObject({ status: 400 });
  });
  it('exporta con la regla de prueba y lo anota en la bitácora (estricto)', async () => {
    const r = await exportarSimulacion(gestiona, qs({ medico: '7', prueba: JSON.stringify({ porcentaje: 60 }) }), {} as never);
    const csv = await r.text();
    expect(csv).toContain('"2026-12-02","Sonografía",1000.00,"Regla general de la clínica",500.00,"Regla de prueba",600.00,100.00');
    expect(db.log).toHaveBeenCalledWith(9, 'exportar_simulacion_honorarios', 'honorarios', expect.stringContaining('Marta'), {}, expect.objectContaining({ estricto: true }));
  });
  it('una prueba incompleta no se exporta', async () => {
    await expect(exportarSimulacion(gestiona, qs({ medico: '7', prueba: JSON.stringify({ alcance: 'familia', porcentaje: 60 }) }), {} as never)).rejects.toMatchObject({ status: 400 });
    expect(db.log).not.toHaveBeenCalled();
  });
});
