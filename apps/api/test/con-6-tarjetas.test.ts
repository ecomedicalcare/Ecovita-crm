/**
 * con-6 · tarjetas otorgadas (docs/plan-consultorio.md §4.1): permisos ∩ (las del usuario, o las de su perfil, o todas).
 * Lo que no está otorgado ni se consulta ni viaja. Datos FICTICIOS.
 */
import { otorgadasDe, perfilAutomatico, sanearOtorgadas, seccionOtorgada, tarjetasDe } from '@ecovita/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({ vista: null as string | null, usuario: null as unknown, perfil: {} as Record<string, unknown>, ficha: false, falla: false, ej: [] as { q: string; p: Record<string, unknown> }[] }));
vi.mock('@/lib/pg', () => ({
  num: Number, tx: vi.fn(), sel: vi.fn(async () => Object.entries(m.perfil).map(([perfil, otorgadas]) => ({ perfil, otorgadas }))),
  ej: vi.fn(async (q: string, p: Record<string, unknown>) => { m.ej.push({ q, p }); return 1; }),
  uno: vi.fn(async (q: string, p: Record<string, unknown>) => {
    if (m.falla) throw new Error('base caída');
    if (q.includes('usuario_panel')) return { vista: m.vista, personalizar: true, tarjetas: {}, otorgadas: m.usuario };
    if (q.includes('panel_perfil')) return { otorgadas: m.perfil[p.p as string] ?? null };
    if (q.includes('seguridad.usuarios')) return { rol: 'editor' };
    return q.includes('clinico.medicos') && m.ficha ? { si: 1 } : null;
  }),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgBool: vi.fn(async () => true), cfg: vi.fn(async () => ''), cfgNum: vi.fn(async () => 0), cfgTexto: vi.fn(async () => '') }));
const log = vi.hoisted(() => vi.fn());
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: log }));
vi.mock('../src/modulos/usuarios/permisos', () => ({ permisosDe: vi.fn(async () => ({ puede_ver_citas: 1 })) }));
const b = vi.hoisted(() => ({
  agenda: vi.fn(async (_r: unknown, _k: unknown, k: Record<string, unknown>) => { k.citas = { v: 3 }; return { proximas: [{ paciente: 'Ana Ficticia' }], riesgo: [{ paciente: 'Ana Ficticia' }] }; }),
  finanzas: vi.fn(async () => ({ explora: { cuentas: [] } })), ecf: vi.fn(async () => ({})), medico: vi.fn(async () => ({ id: 1, ficha: true })),
  modulos: vi.fn(async (_r: unknown, ids: string[]) => ids.map((id) => ({ id, kpis: [] }))),
}));
vi.mock('../src/modulos/tablero/agenda', () => ({ bloqueAgendaDash: b.agenda }));
vi.mock('../src/modulos/tablero/finanzas', () => ({ bloqueFinanzasDash: b.finanzas }));
vi.mock('../src/modulos/tablero/modulos', () => ({ modulosDash: b.modulos }));
vi.mock('../src/modulos/tablero/conectados', () => ({ CONECTADOS: {}, POR_USUARIO: [], conectadosDash: vi.fn(async () => []) }));
vi.mock('../src/modulos/tablero/ecf', () => ({ bloqueEcf: b.ecf }));
vi.mock('../src/modulos/tablero/medico', () => ({ panelMedico: b.medico }));
vi.mock('../src/modulos/tablero/alertas', () => ({ alertasDash: vi.fn(async () => []), alertasEcf: vi.fn(() => []) }));

const { datosDash } = await import('../src/modulos/tablero/datos');
const { datosTv } = await import('../src/modulos/tablero/tv');
const { guardarPanelDe, guardarPanelRol, leerPanelDe } = await import('../src/modulos/tablero/panel');
const PERMISOS = ['puede_ver_citas', 'puede_ver_finanzas', 'puede_ver_facturas', 'puede_ver_pacientes', 'puede_ver_pacs'];
let uid = 0;
const pide = async (o: { rol?: string; permisos?: string[]; url?: string } = {}) =>
  // Un período distinto cada vez: la caché del tablero es común
  (await datosDash({ uid: 7, claims: { rol: o.rol ?? 'editor', permisos: o.permisos ?? PERMISOS } } as never, new URLSearchParams(`rango=custom&desde=2020-01-01&hasta=${2021 + (uid++ % 60)}-01-01&${o.url ?? ''}`))).datos;
beforeEach(() => { Object.assign(m, { vista: null, usuario: null, perfil: {}, ficha: false, falla: false, ej: [] }); vi.clearAllMocks(); });

describe('la regla', () => {
  it('el usuario pisa al perfil; sin marcar nada, todas; lo de otro perfil o vacío no cuenta', () => {
    const todas = tarjetasDe('general').map((t) => t.id);
    expect(otorgadasDe('general', null, null)).toEqual(todas);
    expect(otorgadasDe('general', null, ['calor'])).toEqual(['calor']);
    expect(otorgadasDe('general', ['pacs', 'pulso', 'pulso', 'x'], ['calor'])).toEqual(['pulso', 'pacs']);
    expect(otorgadasDe('general', ['med_cifras'], ['calor'])).toEqual(['calor']);
    expect(sanearOtorgadas('general', [])).toBeNull();
    expect(seccionOtorgada('modulos', ['pulso', 'ecf'])).toBe(false);
    expect(seccionOtorgada('modulos', ['pacs'])).toBe(true);
  });
  it('quien tiene ficha de médico cae en «Mi consulta», menos los administradores', () => {
    expect([perfilAutomatico('editor', true), perfilAutomatico('admin', true), perfilAutomatico('superadmin', true), perfilAutomatico('editor', false)]).toEqual(['medico', 'general', 'general', 'general']);
  });
});

describe('la API solo da lo otorgado', () => {
  it('lo que no está marcado ni se consulta', async () => {
    m.usuario = ['ecf', 'pacs'];
    const d = await pide();
    expect([b.agenda, b.finanzas].map((f) => f.mock.calls.length)).toEqual([0, 0]);
    expect(d).toMatchObject({ agenda: null, finanzas: null, otorgadas: ['ecf', 'pacs'], permisos: { modulos: ['pacs'] } });
    expect(d.ecf?.ok).toBe(true);
  });
  it('otorgar una tarjeta no da el permiso', async () => {
    m.usuario = ['explora', 'ecf', 'pacs'];
    expect(await pide({ permisos: ['puede_ver_dashboard'] })).toMatchObject({ agenda: null, finanzas: null, ecf: null, modulos: null });
  });
  it('con solo el mapa de calor no viajan nombres, indicadores ni dinero', async () => {
    m.perfil = { general: ['calor'] };
    const d = await pide();
    expect(JSON.stringify(d)).not.toContain('Ficticia');
    expect(d).toMatchObject({ finanzas: null, kpis: {}, hallazgos: [], agenda: { ok: true, d: { proximas: [], riesgo: [] } } });
  });
  it('con «Hoy» sí salen las próximas citas, y sin «Explorar» no van las cuentas', async () => {
    m.usuario = ['principal'];
    const d = await pide();
    expect(JSON.stringify(d.agenda)).toContain('Ficticia');
    expect(d.finanzas).toMatchObject({ ok: true, d: { explora: null } });
  });
  it('el superadmin ve todo lo suyo y, en «Ver como», lo de ese perfil', async () => {
    m.perfil = { general: ['calor'], contabilidad: ['pacientes'] };
    expect((await pide({ rol: 'superadmin' })).otorgadas).toHaveLength(tarjetasDe('general').length);
    expect((await pide({ rol: 'superadmin', url: 'vista=contabilidad' })).otorgadas).toEqual(['pacientes']);
  });
  it('«Ver como» no le da a un usuario tarjetas que no tiene', async () => {
    const permisos = [...PERMISOS, 'puede_dashboard_ver_como'];
    m.usuario = ['calor'];
    expect(await pide({ permisos, url: 'vista=enfermeria' })).toMatchObject({ perfil: { id: 'enfermeria' }, otorgadas: ['calor'] });
    // Lo heredado de su perfil también es un límite
    m.usuario = null; m.perfil = { general: ['calor'] };
    expect(await pide({ permisos, url: 'vista=contabilidad' })).toMatchObject({ perfil: { id: 'contabilidad' }, finanzas: null, otorgadas: ['calor'] });
    // Sin nada marcado, «Ver como» funciona como siempre
    m.perfil = {};
    expect((await pide({ permisos, url: 'vista=contabilidad' })).otorgadas).toHaveLength(tarjetasDe('contabilidad').length);
    m.vista = 'medico'; m.usuario = ['med_cifras'];
    expect(await pide({ permisos, url: 'vista=general' })).toMatchObject({ perfil: { id: 'medico' }, agenda: null, otorgadas: ['med_cifras'] });
  });
  it('los montos de un módulo solo viajan a quien ve los totales del centro, aunque compartan caché', async () => {
    const kpis = [{ k: 'facturado', v: 987654, fmt: 'money' }, { k: 'vencidas', v: 2, fmt: 'num' }];
    b.modulos.mockResolvedValue([{ id: 'pacs', kpis }] as never);
    m.usuario = ['pacs'];
    const claves = async (...p: string[]) => { const d = await pide({ permisos: ['puede_ver_dashboard', 'puede_ver_pacs', ...p] }); return d.modulos?.ok ? d.modulos.d[0]!.kpis.map((x) => (x as { k: string }).k) : null; };
    expect(await claves('puede_ver_finanzas')).toEqual(['facturado', 'vencidas']);
    expect(await claves()).toEqual(['vencidas']);
    b.modulos.mockImplementation(async (_r: unknown, ids: string[]) => ids.map((id) => ({ id, kpis: [] })));
  });
  it('si no se puede leer lo otorgado, falla: nunca lo da todo', async () => {
    m.falla = true;
    await expect(pide()).rejects.toThrow('base caída');
  });
});

describe('modo reunión', () => {
  it('no enseña lo que sus permisos no dejan ver', async () => {
    const q = (permisos: string[]) => ({ uid: 7, claims: { rol: 'editor', permisos } }) as never;
    expect((await datosTv(['calor'], q(['puede_ver_dashboard']))).agenda).toBeNull();
    expect(await datosTv(['calor'], q(['puede_ver_dashboard', 'puede_ver_citas']))).toMatchObject({ otorgadas: ['calor'], agenda: { ok: true, d: { puntos: [], proximas: [] } } });
  });
});

describe('guardar', () => {
  const p = {} as never;
  it('valida la entrada y no acepta un panel vacío', async () => {
    for (const x of [{ vista: 'otra', personalizar: true, otorgadas: null }, { vista: null, personalizar: true, otorgadas: [] }, { vista: null, personalizar: true, otorgadas: ['no_existe'] }, { vista: null, personalizar: true }])
      await expect(guardarPanelDe(1, 7, x, p)).rejects.toMatchObject({ status: 422 });
    await expect(guardarPanelRol(1, { perfil: 'general', otorgadas: [] }, p)).rejects.toMatchObject({ status: 422 });
    expect(m.ej).toHaveLength(0);
  });
  it('guarda solo las del perfil que le toca y lo anota en la bitácora con el antes', async () => {
    m.ficha = true; m.usuario = ['med_firmar'];
    await guardarPanelDe(1, 7, { vista: null, personalizar: false, otorgadas: ['med_atender', 'pulso'] }, p);
    expect(m.ej[0]!.p).toMatchObject({ u: 7, v: null, pe: false, o: '["med_atender"]', a: 1 });
    expect(log.mock.calls[0]![5]).toMatchObject({ antes: { otorgadas: ['med_firmar'] }, nuevos: { otorgadas: ['med_atender'] } });
  });
  it('lee el perfil automático y lo marcado en cada uno', async () => {
    m.ficha = true; m.perfil = { medico: ['med_agenda'] };
    expect(await leerPanelDe(7)).toMatchObject({ automatica: 'medico', otorgadas: null, por_rol: { medico: ['med_agenda'], general: null } });
  });
});
