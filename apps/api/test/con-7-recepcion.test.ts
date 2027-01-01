/**
 * con-7 · panel de Recepción (docs/plan-consultorio.md §4.3): solo sus cinco tarjetas, con permiso y otorgadas; y las dos
 * guardas de la Agenda que lo hacen seguro (no revivir una cancelada, no marcar la llegada de otro día). Datos FICTICIOS.
 */
import { TARJETAS_RECEPCION, otorgadasDe, tarjetasDe } from '@ecovita/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';

type F = Record<string, unknown>;
const m = vi.hoisted(() => ({ sql: [] as { q: string; p: Record<string, unknown> }[], ej: [] as string[], falla: '', filas: [] as Record<string, unknown>[], man: [] as Record<string, unknown>[], cita: null as Record<string, unknown> | null }));
vi.mock('@/lib/pg', () => {
  const corre = (q: string, p: F = {}) => { m.sql.push({ q, p }); if (m.falla && q.includes(m.falla)) throw new Error('falla simulada'); };
  return {
    num: Number, tx: vi.fn(async (fn: (c: unknown) => unknown) => fn({})),
    ej: vi.fn(async (q: string) => { m.ej.push(q); return 1; }),
    sel: vi.fn(async (q: string, p?: F) => { corre(q, p); return q.includes('WITH man') ? m.man : q.includes('FROM agenda.citas c LEFT JOIN') ? m.filas : []; }),
    uno: vi.fn(async (q: string, p?: F) => { corre(q, p); return q.includes('FOR UPDATE') ? m.cita : q.includes('count(*)') ? { n: 5 } : q.includes('dias_festivos') ? { nombre: 'Día Ficticio' } : null; }),
  };
});
vi.mock('@/lib/http', () => ({ resumenError: (e: unknown) => e, HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
// Lo que la Agenda arrastra al escribir y aquí no se prueba
vi.mock('../src/modulos/seguros/reclamos', () => ({ sincronizarReclamo: vi.fn() }));
vi.mock('../src/modulos/agenda/avisos/disparos', () => ({ avisarEstado: vi.fn() }));
vi.mock('../src/modulos/agenda/realizar', () => ({ clinicoDeCita: vi.fn() }));
vi.mock('../src/modulos/clinico/ordenes', () => ({ exigirFacturaPrimero: vi.fn() }));
vi.mock('../src/modulos/clinico/sinFactura', () => ({ ordenesSinFactura: vi.fn(), sinFacturaDe: vi.fn() }));
vi.mock('../src/modulos/inventario/consumo', () => ({ autorInv: vi.fn(), consumirCita: vi.fn(), devolverCita: vi.fn(), textoInv: vi.fn() }));
vi.mock('../src/modulos/clinico/anular', () => ({ anularOrdenes: vi.fn() }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgBool: vi.fn(async () => true), cfg: vi.fn(async () => ''), cfgNum: vi.fn(async () => 0), cfgTexto: vi.fn(async () => '') }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
const centro = vi.hoisted(() => vi.fn(async () => { throw new Error('no debía consultarse'); }));
vi.mock('../src/modulos/tablero/agenda', () => ({ bloqueAgendaDash: centro }));
vi.mock('../src/modulos/tablero/finanzas', () => ({ bloqueFinanzasDash: centro }));
vi.mock('../src/modulos/tablero/modulos', () => ({ modulosDash: centro }));
vi.mock('../src/modulos/tablero/conectados', () => ({ CONECTADOS: {}, POR_USUARIO: [], conectadosDash: centro }));
vi.mock('../src/modulos/tablero/ecf', () => ({ bloqueEcf: centro }));
vi.mock('../src/modulos/tablero/alertas', () => ({ alertasDash: centro, alertasEcf: centro }));
vi.mock('../src/modulos/tablero/panel', () => ({ panelDe: vi.fn(async () => ({ propio: 'recepcion', otorgadas: null })), panelDelPerfil: vi.fn(async () => null), miPanel: vi.fn(async () => ({ orden: [], ocultas: [], fijados: [], puede: false })) }));
const aviso = vi.hoisted(() => vi.fn(async () => ({ total: 1, vencidas: 0, tareas: [] })));
vi.mock('../src/modulos/tareas/bandeja', () => ({ aviso }));

const { panelRecepcion } = await import('../src/modulos/tablero/recepcion');
const { riesgoManana } = await import('../src/modulos/tablero/extras');
const { datosDash } = await import('../src/modulos/tablero/datos');
const { cambiarEstado, flujo } = await import('../src/modulos/agenda/escribir');
const { hoyRd, sumarDias } = await import('../src/modulos/agenda/comun');
const CINCO = TARJETAS_RECEPCION.map(([k]) => k);
const q = (permisos: string[]) => ({ uid: 7, claims: { rol: 'asistente', permisos } }) as never;
const TODOS = ['puede_ver_citas', 'puede_ver_tareas', 'puede_cambiar_estado', 'puede_ver_facturas'];
const fila = (id: number, x: F = {}): F => ({ id, nombre: `Persona Ficticia ${id}`, telefono: '8095550100', estudio: 'Consulta', fecha: '2030-01-02 09:00:00', estado: 'pendiente', hora_llegada: null, hora_inicio_atencion: null, minutos: null, ...x });
beforeEach(() => { Object.assign(m, { sql: [], ej: [], falla: '', filas: [], man: [], cita: null }); vi.clearAllMocks(); });

describe('qué trae', () => {
  it('son cinco tarjetas propias; lo marcado antes con las del centro no cuenta', () => {
    expect(tarjetasDe('recepcion').map((t) => t.id)).toEqual(CINCO);
    expect(otorgadasDe('recepcion', ['pulso', 'ecf'], null)).toEqual(CINCO);
  });
  it('sin permiso no consulta, y dice qué puede hacer', async () => {
    const r = await panelRecepcion(q(['puede_ver_tareas']), CINCO);
    expect(r).toMatchObject({ puede: { estado: false, ventas: false }, sala: null, cobrar: null, confirmar: null, riesgo: null, tareas: { ok: true } });
    expect(m.sql).toEqual([]);
  });
  it('lo que no está otorgado no se consulta', async () => {
    const r = await panelRecepcion(q(TODOS), ['rec_confirmar']);
    expect(r).toMatchObject({ puede: { estado: true, ventas: true }, sala: null, cobrar: null, riesgo: null, tareas: null, confirmar: { ok: true, d: { citas: 5, nota: 'Feriado: Día Ficticio' } } });
    expect(aviso).not.toHaveBeenCalled();
    expect(m.sql.some((x) => x.q.includes('ventas.documentos'))).toBe(false);
  });
  it('una tarjeta que falla no se lleva las demás', async () => {
    m.falla = 'ventas.documentos';
    const r = await panelRecepcion(q(TODOS), CINCO);
    expect([r.sala?.ok, r.cobrar?.ok, r.confirmar?.ok, r.riesgo?.ok, r.tareas?.ok]).toEqual([true, false, true, true, true]);
  });
  it('el tablero no consulta nada del centro y no lleva cédula, alergias ni notas', async () => {
    m.filas = [fila(1)];
    const { datos } = await datosDash(q(TODOS), new URLSearchParams());
    expect(centro).not.toHaveBeenCalled();
    expect(datos).toMatchObject({ agenda: null, finanzas: null, modulos: null, ecf: null, medico: null, recepcion: { sala: { ok: true } } });
    expect(datos.diagnostico).toBeUndefined();
    expect(m.sql.map((x) => x.q).filter((x) => x.includes('agenda.citas c LEFT JOIN')).join(' ')).not.toMatch(/cedula|alergia|c\.notas/);
  });
});

describe('las listas', () => {
  it('separa a quien espera, a quien falta y a quien ya pasó', async () => {
    m.filas = [fila(1, { hora_llegada: 'x', minutos: 12 }), fila(2, { hora_llegada: 'x', hora_inicio_atencion: 'x' }), fila(3, { estado: 'confirmada', tarde: true }), ...[4, 5, 6, 7, 8].map((i) => fila(i))];
    const r = await panelRecepcion(q(TODOS), ['rec_sala']);
    expect(r.sala).toMatchObject({ ok: true, d: { total_sala: 1, total_por_llegar: 6, en_atencion: 1, sala: [{ id: 1, estado: 'sala', minutos: 12 }] } });
    // Quien ya está atrasado va al final: no tapa a quien viene ahora
    expect(r.sala?.ok && r.sala.d.por_llegar.map((x) => x.id)).toEqual([4, 5, 6, 7]);
  });
  it('por cobrar: suma todo, corta la lista y dice si ya tiene factura', async () => {
    m.filas = [fila(1, { monto: 700.1, doc: 9, numero: 'F-9', en_ventas: true }), ...[2, 3, 4, 5, 6, 7].map((i) => fila(i, { monto: 100.1 }))];
    const r = await panelRecepcion(q(TODOS), ['rec_cobrar']);
    expect(r.cobrar).toMatchObject({ ok: true, d: { total: 7, monto: 1300.7 } });
    expect(r.cobrar?.ok && r.cobrar.d.filas.map((f) => f.factura)).toEqual([{ id: 9, numero: 'F-9', en_ventas: true }, null, null, null, null, null]);
  });
  it('riesgo: la que solo falta por confirmar no entra ni le quita el puesto a otra', async () => {
    const h = (id: number, x: F) => ({ id, fecha: `2030-01-02T${String(id).padStart(2, '0')}:00:00`, paciente: 'Ficticia', estudio: '—', estado: 'pendiente', origen: 'admin', previas: 1, faltas: 0, ...x });
    m.man = [...Array.from({ length: 10 }, (_, i) => h(i + 1, {})), h(20, { previas: 0, origen: 'web' }), h(21, { previas: 4, faltas: 2 })];
    expect((await riesgoManana('2030-01-01')).length).toBe(8);
    expect((await riesgoManana('2030-01-01', true)).map((x) => x.id)).toEqual([21, 20]);
    m.filas = [fila(20), fila(21)];
    expect((await panelRecepcion(q(TODOS), ['rec_riesgo'])).riesgo).toMatchObject({ ok: true, d: { total: 2, filas: [{ id: 21, nivel: 'alto' }, { id: 20, nivel: 'medio' }] } });
  });
});

describe('las guardas de la Agenda', () => {
  const p = {} as never, yo = q(['puede_cambiar_estado']);
  it('confirmar desde un panel viejo no revive una cancelada', async () => {
    m.cita = { id: 1, estado: 'cancelada', costo_final: 0 };
    await expect(cambiarEstado(yo, { id: 1, estado: 'confirmada', desde: 'pendiente' }, p)).rejects.toMatchObject({ status: 409 });
    expect(m.ej).toEqual([]);
  });
  it('«Deshacer» quita solo la llegada: devuelve lo pendiente y no saca a nadie de atención', async () => {
    m.cita = { id: 1, estado: 'confirmada', nombre: 'Ficticia', dia: hoyRd(), hora_llegada: 'x', hora_inicio_atencion: null };
    await flujo(yo, { id: 1, paso: 'deshacer', quita: 'llegada', volver: 'pendiente' }, p);
    expect(m.ej[0]).toContain("hora_llegada = NULL, estado = 'pendiente'");
    m.ej = []; m.cita.hora_inicio_atencion = 'x';
    await expect(flujo(yo, { id: 1, paso: 'deshacer', quita: 'llegada', volver: 'pendiente' }, p)).rejects.toMatchObject({ status: 409 });
    await expect(cambiarEstado(yo, { id: 1, estado: 'pendiente', desde: 'confirmada' }, p)).rejects.toMatchObject({ status: 409 });
    expect(m.ej).toEqual([]);
  });
  it('la llegada solo se marca en las citas de hoy', async () => {
    m.cita = { id: 1, estado: 'pendiente', nombre: 'Ficticia', dia: sumarDias(hoyRd(), 1) };
    await expect(flujo(yo, { id: 1, paso: 'llegada' }, p)).rejects.toMatchObject({ status: 409 });
    expect(m.ej).toEqual([]);
  });
});
