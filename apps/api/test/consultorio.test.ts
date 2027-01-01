/**
 * con-2 y con-3 · cada médico ve y toca solo lo suyo (docs/plan-consultorio.md §5) y cómo termina la consulta: con la cita
 * completada, o con su aviso si falta la factura. Base simulada y médicos FICTICIOS 9001 y 9002.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => ({
  consulta: null as Record<string, unknown> | null, cita: null as Record<string, unknown> | null, sala: [] as Record<string, unknown>[], borradores: [] as Record<string, unknown>[], sql: [] as { q: string; p: Record<string, unknown> }[],
  guardar: vi.fn(), eliminar: vi.fn(), estado: vi.fn(), flujo: vi.fn(),
}));
vi.mock('@/lib/pg', () => {
  const anota = (q: string, p: Record<string, unknown> = {}) => m.sql.push({ q, p });
  return {
    sel: vi.fn(async (q: string, p?: Record<string, unknown>) => { anota(q, p); return q.includes('FROM agenda.citas') ? m.sala : q.includes("estado = 'borrador'") ? m.borradores : []; }),
    uno: vi.fn(async (q: string, p?: Record<string, unknown>) => {
      anota(q, p);
      if (q.includes('JOIN clinico.historias_clinicas')) return m.consulta;
      if (q.includes('FROM agenda.citas')) return m.cita;
      if (q.includes('INSERT INTO clinico.hc_consultas')) return { id: 50 };
      return null;
    }),
    ej: vi.fn(async () => 1), tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  };
});
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, t: string, public codigo?: string) { super(t); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgBool: vi.fn(async () => true), cfg: vi.fn(async () => '') }));
vi.mock('../src/modulos/agenda/comun', () => ({ nombreMedico: () => null, pagada: () => true }));
vi.mock('../src/modulos/agenda/escribir', () => ({ cambiarEstado: m.estado, flujo: m.flujo }));
vi.mock('../src/modulos/historia/consulta-escribir', () => ({ consultaGuardar: m.guardar, consultaEliminar: m.eliminar }));
vi.mock('../src/modulos/historia/escribir', () => ({ crearHc: vi.fn(async () => ({ id: 1 })) }));
vi.mock('../src/modulos/historia/expediente', () => ({ expediente: vi.fn() }));
vi.mock('../src/modulos/historia/buscar', () => ({ consulta: vi.fn() }));

const { medicoPedido, esMia } = await import('../src/modulos/consultorio/comun');
const { atender, descartar, finalizar, guardar, abrir } = await import('../src/modulos/consultorio/atender');
const { bandeja } = await import('../src/modulos/consultorio/bandeja');
const { HttpError } = await import('@/lib/http');
const P = {} as never;
const PERM = ['puede_ver_historia_clinica', 'puede_crear_historia_clinica', 'puede_ver_consultorio', 'puede_atender_consultorio'];
const medico = (id: number | null, permisos = PERM, rol = 'editor') => ({ uid: 7, claims: { rol, permisos }, med: id ? { id } : null }) as never;
const admin = medico(9001, [], 'superadmin');
const borrador = { id: 5, historia_clinica_id: 3, cita_id: 11, medico_id: 9001, creado_por: 1, estado: 'borrador' };

beforeEach(() => {
  m.sql = []; m.sala = []; m.borradores = []; m.cita = null; m.consulta = { ...borrador };
  for (const f of [m.guardar, m.eliminar, m.estado, m.flujo]) f.mockReset();
  m.guardar.mockResolvedValue({ ok: true, id: 5, avisos: [], cita: { id: 11, estado: 'pendiente' } });
});

describe('lo mío', () => {
  it('un médico no pide la bandeja de otro ni la de todos; el superadmin sí', () => {
    expect(medicoPedido(medico(9002), null)).toBe(9002);
    expect(medicoPedido(medico(9002), '9002')).toBe(9002);
    for (const x of ['9001', 'todos']) expect(() => medicoPedido(medico(9002), x)).toThrow('tu propio consultorio');
    expect(medicoPedido(medico(null), null)).toBe(0); // sin ficha de médico: nunca «todos»
    expect(medicoPedido(admin, 'todos')).toBeNull();
    expect(medicoPedido(admin, '9002')).toBe(9002);
  });

  it('las cuatro listas se buscan con el médico conectado, y sin médico no se consulta nada', async () => {
    await bandeja(medico(9002), new URLSearchParams());
    expect(m.sql).toHaveLength(4);
    for (const s of m.sql) { expect(s.q).toContain('c.medico_id = :med'); expect(s.p.med).toBe(9002); }
    m.sql = [];
    expect(await bandeja(medico(null), new URLSearchParams())).toMatchObject({ sin_medico: true, siguiente: null });
    expect(m.sql).toHaveLength(0);
  });

  it('lo que no tiene médico es de quien lo creó', () => {
    expect(esMia({ medico_id: null, creado_por: 7 }, medico(9002))).toBe(true);
    expect(esMia({ medico_id: null, creado_por: 8 }, medico(9002))).toBe(false);
    expect(esMia({ medico_id: 9001, creado_por: 7 }, medico(9002))).toBe(false);
  });

  it('la consulta de otro médico responde como si no existiera (N2-11), la cita 403, y no se escribe nada', async () => {
    const q = medico(9002);
    m.cita = { paciente_id: 1, medico_id: 9001, estado: 'pendiente', dia: '2026-01-01', hora_inicio_atencion: null };
    for (const f of [() => abrir(q, 5, P), () => guardar(q, { id: 5 }, P), () => finalizar(q, { id: 5 }, P), () => descartar(q, { id: 5 }, P)]) await expect(f()).rejects.toMatchObject({ status: 404 });
    await expect(atender(q, { cita_id: 11 }, P)).rejects.toMatchObject({ status: 403 });
    expect(m.guardar).not.toHaveBeenCalled();
    expect(m.eliminar).not.toHaveBeenCalled();
    expect(m.flujo).not.toHaveBeenCalled();
  });

  it('mira pero no atiende quien no tiene el permiso de atender', async () => {
    const q = medico(9001, PERM.filter((x) => x !== 'puede_atender_consultorio'));
    for (const f of [() => guardar(q, { id: 5 }, P), () => finalizar(q, { id: 5 }, P), () => descartar(q, { id: 5 }, P), () => atender(q, { cita_id: 11 }, P)]) await expect(f()).rejects.toMatchObject({ status: 403 });
  });

  it('no se cambia la consulta a la cita de otro médico ni a otra historia', async () => {
    m.consulta = { ...borrador, medico_id: 9002 };
    m.cita = { medico_id: 9001 };
    await expect(guardar(medico(9002), { id: 5, cita_id: 99 }, P)).rejects.toMatchObject({ status: 403 });
    await guardar(medico(9002), { id: 5, hc_id: 777, cerrar: 1 }, P);
    expect(m.guardar.mock.calls[0]![1]).toMatchObject({ id: 5, hc_id: 3, cerrar: 0 }); // la historia la dicta la base y «guardar» nunca cierra
  });
});

describe('la cita que se une a la consulta', () => {
  const de = (x: Record<string, unknown>) => { m.cita = { medico_id: 9001, dia: '2020-01-01', suya: true, usada: false, ...x }; return guardar(medico(9001), { id: 5, cita_id: 99 }, P); };
  it('tiene que ser del mismo paciente, sin consulta y no de un día futuro', async () => {
    await de({});
    expect(m.guardar).toHaveBeenCalledTimes(1);
    for (const mala of [{ suya: false }, { usada: true }, { dia: '2999-01-01' }]) await expect(de(mala)).rejects.toMatchObject({ status: 409 });
    expect(m.guardar).toHaveBeenCalledTimes(1);
  });
});

describe('atender sin cita (fcu-2)', () => {
  const insertos = () => m.sql.filter((x) => x.q.includes('INSERT INTO clinico.hc_consultas'));
  it('retoma mi borrador con el paciente; el de otro médico no cuenta', async () => {
    m.borradores = [{ id: 31, medico_id: 9002, creado_por: 8 }, { id: 30, medico_id: 9001, creado_por: 1 }];
    expect(await atender(medico(9001), { paciente_id: 4 }, P)).toMatchObject({ id: 30, nueva: false });
    expect(insertos()).toHaveLength(0);
  });
  it('sin borrador mío (o con «otra») abre uno nuevo, sin cita y con mi médico', async () => {
    m.borradores = [{ id: 31, medico_id: 9002, creado_por: 8 }];
    expect(await atender(medico(9001), { paciente_id: 4 }, P)).toMatchObject({ id: 50, nueva: true });
    m.borradores = [{ id: 30, medico_id: 9001, creado_por: 1 }];
    expect(await atender(medico(9001), { paciente_id: 4, otra: true }, P)).toMatchObject({ id: 50, nueva: true });
    expect(insertos()).toHaveLength(2);
    expect(insertos()[0]!.p).toMatchObject({ hid: 1, med: 9001 });
  });
  it('sin paciente o sin permiso de atender no abre nada', async () => {
    await expect(atender(medico(9001), {}, P)).rejects.toMatchObject({ status: 422 });
    await expect(atender(medico(9001, PERM.filter((x) => x !== 'puede_atender_consultorio')), { paciente_id: 4 }, P)).rejects.toMatchObject({ status: 403 });
    expect(insertos()).toHaveLength(0);
  });
});

describe('descartar', () => {
  it('devuelve al paciente a la sala solo si ya había pasado a atención y la cita sigue abierta', async () => {
    m.cita = { estado: 'confirmada', en_atencion: true };
    await descartar(medico(9001), { id: 5 }, P);
    expect(m.flujo.mock.calls[0]![1]).toEqual({ id: 11, paso: 'deshacer' });
    m.flujo.mockReset();
    for (const c of [{ estado: 'confirmada', en_atencion: false }, { estado: 'completada', en_atencion: true }]) { m.cita = c; await descartar(medico(9001), { id: 5 }, P); }
    expect(m.flujo).not.toHaveBeenCalled(); // sin atención, «deshacer» borraría la llegada
  });
});

describe('finalizar', () => {
  it('con un signo fuera de rango no firma: lo dice y no se pierde en silencio', async () => {
    await expect(finalizar(medico(9001), { id: 5, signos: { temperatura: 380 } }, P)).rejects.toMatchObject({ status: 422, codigo: 'signos' });
    expect(m.guardar).not.toHaveBeenCalled();
  });

  it('cierra la consulta, completa su cita y dice quién sigue: el que llegó, no el que falta por llegar ni el que nadie ha registrado', async () => {
    m.sala = [{ cita_id: 20, nombre: 'Aún no llega', estado: 'confirmada' }, { cita_id: 19, nombre: 'Sin registrar', estado: 'pendiente', hora_llegada: 'w' }, { cita_id: 21, paciente_id: 7, nombre: 'Ya espera', estado: 'pendiente', hora_llegada: 'x' }];
    const r = await finalizar(medico(9001), { id: 5 }, P);
    expect(m.guardar.mock.calls[0]![1]).toMatchObject({ cerrar: 1 });
    expect(m.estado.mock.calls[0]![1]).toEqual({ id: 11, estado: 'completada' });
    expect(r).toMatchObject({ cita_aviso: null, siguiente: { cita_id: 21, nombre: 'Ya espera' } });
  });

  it('si falta la factura, la consulta queda finalizada y la cita abierta con su aviso', async () => {
    m.estado.mockRejectedValue(new HttpError(409, 'Factura primero', 'factura_primero'));
    expect((await finalizar(medico(9001), { id: 5 }, P)).cita_aviso).toContain('falta su factura');
  });

  it('una cita ya completada no se toca', async () => {
    m.guardar.mockResolvedValue({ ok: true, id: 5, avisos: [], cita: { id: 11, estado: 'completada' } });
    await finalizar(medico(9001), { id: 5 }, P);
    expect(m.estado).not.toHaveBeenCalled();
  });
});

it('la ruta entera está detrás de puede_ver_consultorio, solo con GET y POST', () => {
  const src = readFileSync(fileURLToPath(new URL('../src/app/api/consultorio/[accion]/route.ts', import.meta.url)), 'utf8');
  for (const x of ['GET', 'POST']) expect(src).toMatch(new RegExp(`^export const ${x} = conAuth<P>\\('puede_ver_consultorio', async`, 'm'));
  expect(src.match(/^export /gm)?.length).toBe(3); // runtime, GET y POST
});
