/** eco-1b · El resumen de la esfera: qué tarjetas ve cada quien, qué se dice en voz alta y qué pasa si un módulo falla. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ propio: 'general', otorgadas: null as unknown, med: null as { id: number } | null, falla: false, deuda: 0, ecf: [] as string[], sql: [] as { q: string; p: Record<string, unknown> }[] }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (q: string, p: Record<string, unknown>) => {
    m.sql.push({ q, p });
    if (q.includes('agenda.citas')) return { total: '4', hechas: '1', sin: '2', fuera: '1', sala: '0', sigue: '16:30' };
    if (q.includes('clinico.pacientes')) { if (m.falla) throw new Error('caída'); return { sem: '1', hoy: '1', mes: '1', act: '1200' }; }
    return null;
  }),
  sel: vi.fn(async (q: string, p: Record<string, unknown>) => { m.sql.push({ q, p }); return q.includes('pacs.informes') ? [{ estudio: 'Mamografía', dia: null, total: 1, viejo: null }] : []; }),
  ej: vi.fn(), num: vi.fn(), tx: vi.fn(),
}));
vi.mock('@/lib/cifrado', () => ({ cifrar: (b: Buffer) => b, descifrar: (b: Buffer) => b }));
vi.mock('@/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'x'.repeat(32) }) }));
vi.mock('@/lib/http', () => ({ resumenError: (e: unknown) => e, HttpError: class extends Error {} }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: vi.fn(async (_k: string, d: number) => d), cfgTexto: vi.fn(async () => ''), cfg: vi.fn(async () => ''), cfgBool: vi.fn(async () => true) }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/tablero/panel', () => ({ panelDe: async () => ({ propio: m.propio, otorgadas: m.otorgadas }), panelDelPerfil: async () => null }));
vi.mock('../src/modulos/medicos/vinculo', () => ({ medicoDeUsuario: async () => m.med }));
vi.mock('../src/modulos/tablero/cache', async (o) => ({ ...(await o<object>()), enCache: (_c: string, _t: number, f: () => unknown) => f() }));
vi.mock('../src/modulos/agenda/dinero', () => ({ movimientos: async () => [{ monto: 1500.4, metodo: 'efectivo', nombre: 'Ana Ficticia' }, { monto: 500, metodo: 'tarjeta', nombre: 'Ana Ficticia' }, { monto: -500, metodo: 'tarjeta', nombre: 'Ana Ficticia' }] }));
vi.mock('../src/modulos/tesoreria/antiguedad', () => ({ cuentasPorCobrar: async () => ({ total: m.deuda, tramos: { por_vencer: 0, d0_30: m.deuda, d31_60: 0, d61_90: 0, d90: 0 }, proveedores: m.deuda ? [{ proveedor: 'Ana Ficticia', n: 2, total: m.deuda }] : [] }) }));
vi.mock('../src/modulos/fiscal/ecf/estado', () => ({ ajustesEcf: async () => ({ modo: 'electronico', ambiente: 'produccion' }) }));
vi.mock('../src/modulos/eco/datos-finanzas', async () => { const f = async () => ''; return { comprobantes: f, disponible: f, estadoEcf: f, ganancia: f, gastado: f, itbisDe: f, porPagar: f, cobrado: f, facturado: f, porCobrar: f, ecfPorRevisar: async () => ({ rechazados: m.ecf, atascados: [] }) }; });
vi.mock('../src/modulos/inventario/leer', () => ({ resumenInv: async () => ({ kpi: { reponer: 2, agotados: 1, por_vencer: 0 }, alertas: [{ nombre: 'Gel', tipo: 'critico', stock_actual: 1, stock_minimo: 4 }] }) }));
vi.mock('../src/modulos/tareas/bandeja', () => ({ aviso: async () => ({ hoy: 1, vencidas: 1, total: 2, tareas: [{ titulo: 'Llamar a Ana Ficticia', fecha: '2020-01-01', hora: null }] }) }));
vi.mock('../src/modulos/tablero/medico', () => ({ panelMedico: async (_q: unknown, _t: boolean, k: string[]) => ({
  consulta: k.includes('med_consulta') ? { ok: true, d: { total: 3, destacadas: 1, filas: [] } } : null,
  firmar: k.includes('med_firmar') ? { ok: true, d: { total: 1, filas: [{ clase: 'nota', codigo: 'NE-1', fecha: null, paciente: 'Ana Ficticia' }] } } : null }) }));
vi.mock('../src/modulos/tablero/recepcion', () => ({ panelRecepcion: async (_q: unknown, k: string[]) => ({
  cobrar: k.includes('rec_cobrar') ? { ok: true, d: { total: 1, monto: 900, filas: [{ fecha: '2026-12-25 09:00:00', estudio: 'Mamografía', monto: 900, nombre: 'Ana Ficticia' }] } } : null,
  confirmar: k.includes('rec_confirmar') ? { ok: true, d: { dia: '2026-12-26', citas: 5, total: 2, nota: null, filas: [] } } : null }) }));

const { resumenEco } = await import('../src/modulos/eco/resumen');
const TODOS = ['puede_ver_citas', 'puede_ver_facturas', 'puede_ver_pacs', 'puede_ver_pacientes', 'puede_ver_tareas', 'puede_ver_inventario',
  'puede_eco_agenda', 'puede_eco_finanzas', 'puede_eco_pacs', 'puede_eco_tareas', 'puede_eco_inventario'];
const q = (permisos: string[], rol = 'usuario') => ({ uid: 7, claims: { rol, permisos } }) as never;
const claves = async (permisos: string[], rol?: string) => (await resumenEco(q(permisos, rol))).tarjetas.map((t) => t.clave);
beforeEach(() => { Object.assign(m, { propio: 'general', otorgadas: null, med: null, falla: false, deuda: 0, ecf: [], sql: [] }); });

describe('qué ve cada quien', () => {
  it('el centro ve sus módulos con su permiso, y sin permisos ninguno (ni se consulta)', async () => {
    expect(await claves(TODOS)).toEqual(['agenda', 'ventas', 'por_cobrar', 'pacs', 'pacientes', 'tareas', 'inventario']);
    expect(await claves(['puede_ver_pacientes'])).toEqual(['pacientes']);
    m.sql = [];
    const r = await resumenEco(q([]));
    expect(r.tarjetas).toEqual([]);
    expect(r.frase).toContain('¿Qué quieres saber?');
    expect(m.sql).toEqual([]);
  });
  it('cada tarjeta pide también su permiso de Eco: sin «cifras del negocio» no sale el dinero', async () => {
    expect(await claves(TODOS.filter((p) => p !== 'puede_eco_finanzas'))).toEqual(['agenda', 'pacs', 'pacientes', 'tareas', 'inventario']);
    expect(await claves(TODOS.filter((p) => !p.startsWith('puede_eco')))).toEqual(['pacientes']);
  });
  it('lo por cobrar se dice en cuentas, sin nombres; los e-CF solo salen si hay algo que atender', async () => {
    m.deuda = 2500;
    const r = await resumenEco(q(TODOS)), c = r.tarjetas.find((x) => x.clave === 'por_cobrar')!;
    expect(c).toMatchObject({ valor: 2500, aviso: true, frase: 'Te deben 2,500 pesos en 2 facturas.' });
    expect(JSON.stringify(c)).not.toContain('Ana');
    m.ecf = ['E310000000003'];
    expect((await resumenEco(q([], 'superadmin'))).tarjetas.find((x) => x.clave === 'ecf')).toMatchObject({ valor: 1, aviso: true });
  });
  it('lo que el superadmin no le otorgó en su panel tampoco lo dice Eco', async () => {
    m.otorgadas = ['pacs'];
    expect(await claves(TODOS)).toEqual(['agenda', 'pacs', 'tareas']);
    expect(await claves([], 'superadmin')).toHaveLength(7);
  });
  it('el médico ve lo suyo, sin dinero ni cifras del centro; sin ficha, solo sus tareas', async () => {
    Object.assign(m, { propio: 'medico', med: { id: 9 } });
    expect(await claves(TODOS)).toEqual(['agenda', 'consultorio', 'firmar', 'tareas']);
    expect(m.sql.find((x) => x.q.includes('agenda.citas'))?.p).toMatchObject({ med: 9 });
    m.med = null;
    expect(await claves(TODOS)).toEqual(['tareas']);
  });
  it('Recepción ve lo de su mostrador', async () => {
    m.propio = 'recepcion';
    expect(await claves(TODOS)).toEqual(['agenda', 'cobros', 'manana', 'tareas']);
  });
});

describe('qué dice', () => {
  it('en voz alta nunca lleva nombres, tampoco los de una tarea', async () => {
    for (const p of ['general', 'medico', 'recepcion']) {
      Object.assign(m, { propio: p, med: { id: 9 } });
      const r = await resumenEco(q(TODOS));
      expect(JSON.stringify([r.frase, r.tarjetas.map((t) => t.frase)])).not.toContain('Ficticia');
      expect(JSON.stringify(r.tarjetas.filter((t) => t.clave !== 'tareas'))).not.toContain('Ficticia');
    }
  });
  it('el dinero resta las anulaciones y se reparte por método', async () => {
    const v = (await resumenEco(q(TODOS))).tarjetas.find((t) => t.clave === 'ventas')!;
    expect(v).toMatchObject({ valor: 1500, dinero: true, detalle: '2 cobros', filas: [{ txt: 'Efectivo', valor: 'RD$ 1,500' }] });
  });
  it('un módulo que falla se nombra y no tumba a los demás', async () => {
    m.falla = true;
    const r = await resumenEco(q(TODOS));
    expect(r.fallas).toEqual(['Pacientes']);
    expect(r.tarjetas).toHaveLength(6);
  });
});
