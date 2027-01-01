/**
 * con-5 · el panel del médico trae SIEMPRE solo lo suyo (docs/plan-consultorio.md §4.2): el médico sale de la sesión,
 * «Todas» solo la oye el superadmin y con este perfil no se consulta ningún bloque del centro. Médicos FICTICIOS.
 */
import { TARJETAS_MEDICO } from '@ecovita/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ ficha: null as Record<string, unknown> | null, sql: [] as { q: string; p: Record<string, unknown> }[], falla: '' }));
vi.mock('@/lib/pg', () => {
  const corre = (q: string, p: Record<string, unknown> = {}) => { m.sql.push({ q, p }); if (m.falla && q.includes(m.falla)) throw new Error('falla simulada'); };
  return {
    num: Number, ej: vi.fn(), tx: vi.fn(),
    sel: vi.fn(async (q: string, p?: Record<string, unknown>) => { corre(q, p); return []; }),
    uno: vi.fn(async (q: string, p?: Record<string, unknown>) => { corre(q, p); return q.includes('m.usuario_id = :uid') ? m.ficha : null; }),
  };
});
vi.mock('@/lib/http', () => ({ resumenError: (e: unknown) => e, HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgBool: vi.fn(async () => true), cfg: vi.fn(async () => ''), cfgNum: vi.fn(async () => 0), cfgTexto: vi.fn(async () => '') }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
const centro = vi.hoisted(() => vi.fn(async () => { throw new Error('no debía consultarse'); }));
vi.mock('../src/modulos/tablero/agenda', () => ({ bloqueAgendaDash: centro }));
vi.mock('../src/modulos/tablero/finanzas', () => ({ bloqueFinanzasDash: centro }));
vi.mock('../src/modulos/tablero/modulos', () => ({ modulosDash: centro }));
vi.mock('../src/modulos/tablero/conectados', () => ({ CONECTADOS: {}, POR_USUARIO: [], conectadosDash: centro }));
vi.mock('../src/modulos/tablero/ecf', () => ({ bloqueEcf: centro }));
vi.mock('../src/modulos/tablero/alertas', () => ({ alertasDash: centro, alertasEcf: centro }));
vi.mock('../src/modulos/tablero/panel', () => ({ panelDe: vi.fn(async () => ({ propio: 'medico', otorgadas: null })), panelDelPerfil: vi.fn(async () => null), miPanel: vi.fn(async () => ({ orden: [], ocultas: [], fijados: [], puede: false })) }));

const { panelMedico, clasesDe } = await import('../src/modulos/tablero/medico');
const { datosDash } = await import('../src/modulos/tablero/datos');
const SEIS = TARJETAS_MEDICO.map(([k]) => k);
const TODOS = ['puede_ver_consultorio', 'puede_ver_citas', 'puede_ver_evaluaciones', 'puede_ver_historia_clinica', 'puede_ver_pacs'];
const q = (permisos: string[] = TODOS, rol = 'medico') => ({ uid: 7, claims: { rol, permisos } }) as never;
/** Médicos con los que se consultó, sin contar la búsqueda de la ficha. */
const consultados = () => [...new Set(m.sql.filter((x) => 'med' in x.p || 'id' in x.p).map((x) => x.p.med ?? x.p.id ?? null))];
beforeEach(() => { m.sql = []; m.falla = ''; m.ficha = { id: 9002, nombre: 'Tomás', apellido: 'Prueba' }; centro.mockClear(); });

describe('de quién son los datos', () => {
  it('cada tarjeta se filtra por el médico de la sesión, aunque pida «Todas»', async () => {
    for (const todas of [false, true]) {
      m.sql = [];
      const r = await panelMedico(q(), todas, SEIS);
      expect(r).toMatchObject({ id: 9002, ficha: true, sin_ficha: false });
      expect(consultados()).toEqual([9002]);
    }
  });
  it('sin ficha de médico no se consulta nada: un médico nulo significaría todos', async () => {
    m.ficha = null;
    const r = await panelMedico(q(), true, SEIS);
    expect(r).toMatchObject({ id: null, ficha: false, sin_ficha: true, atender: null, consulta: null, seguimiento: null, firmar: null, agenda: null, cifras: null });
    expect(consultados()).toEqual([]);
  });
  it('el superadmin ve lo suyo y puede pasar a todas', async () => {
    expect((await panelMedico(q([], 'superadmin'), false, SEIS)).id).toBe(9002);
    m.sql = [];
    expect((await panelMedico(q([], 'superadmin'), true, SEIS)).id).toBeNull();
    expect(consultados()).toEqual([null]);
  });
});

describe('permisos y fallas', () => {
  it('sin el permiso de una tarjeta, esa no viene ni se consulta', async () => {
    const r = await panelMedico(q(['puede_ver_citas']), false, SEIS);
    expect([r.atender, r.consulta, r.seguimiento, r.firmar, r.cifras]).toEqual([null, null, null, null, null]);
    expect(r.agenda?.ok).toBe(true);
    expect(m.sql.some((x) => x.q.includes('hc_consultas'))).toBe(false);
  });
  it('«Por firmar» solo anuncia lo que puede abrir', () => {
    expect(clasesDe(q(['puede_ver_historia_clinica']))).toEqual([]);
    expect(clasesDe(q(['puede_ver_pacs']))).toEqual(['informe']);
    expect(clasesDe(q())).toEqual(['evaluacion', 'nota', 'informe']);
  });
  it('si una tarjeta falla, sale con su error y las demás se ven', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    m.falla = 'medico_ausencias';
    const r = await panelMedico(q(), false, SEIS);
    expect(r.agenda).toMatchObject({ ok: false });
    expect(r.atender).toMatchObject({ ok: true, d: { total: 0 } });
    log.mockRestore();
  });
});

describe('panel completo', () => {
  it('con el perfil médico no se calcula ningún bloque del centro, aunque tenga los permisos', async () => {
    const { datos } = await datosDash(q([...TODOS, 'puede_ver_finanzas', 'puede_ver_facturas', 'puede_ver_pacientes']), new URLSearchParams('mios=0&vista=general'));
    expect(datos).toMatchObject({ perfil: { id: 'medico' }, agenda: null, finanzas: null, modulos: null, ecf: null, kpis: {}, hallazgos: [], alertas: [], mios: { disponible: false }, medico: { id: 9002 } });
    expect(centro).not.toHaveBeenCalled();
  });
});
