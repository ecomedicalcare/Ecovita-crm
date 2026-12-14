/**
 * res-7 (R9) · POST de la reserva: con el esquema v2 y una hora elegida la cita entra «confirmada»; el formulario libre
 * (esquema viejo, o v2 sin hora) entra «pendiente». El estado va en agenda.citas, en el historial (acción «crear», sin
 * usuario) y en la respuesta con su mensaje.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Sin base: se reemplaza @/lib/pg y lo que rodea a reservarDesdeWeb. Datos ficticios.
const llamadas: { sql: string; p: Record<string, unknown> }[] = [];
const anotar = (sql: string, p: Record<string, unknown>) => void llamadas.push({ sql, p });
vi.mock('@/lib/pg', () => ({
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  ej: vi.fn(async (sql: string, p: Record<string, unknown>) => anotar(sql, p)),
  sel: vi.fn(async () => []),
  uno: vi.fn(async (sql: string, p: Record<string, unknown>) => {
    anotar(sql, p);
    if (sql.includes('INSERT INTO agenda.citas')) return { id: 77 };
    if (sql.includes('finanzas.items')) return { nombre: 'Sonografía ficticia', precio: 1500, dur: 30 };
    if (sql.includes('count(*)')) return { n: 0 };
    return undefined;
  }),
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
vi.mock('../src/modulos/acceso/config', () => ({
  cfgNum: vi.fn(async (_k: string, d: number) => d),
  cfgBool: vi.fn(async () => false),
  cfgTexto: vi.fn(async (_k: string, d: string) => d),
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async () => undefined) }));
vi.mock('../src/modulos/agenda/comun', () => ({ hoyRd: () => '2026-12-14' }));
vi.mock('../src/modulos/agenda/avisos/disparos', () => ({ avisarCreacion: vi.fn(async () => undefined) }));
vi.mock('../src/modulos/agenda/avisos/canales', () => ({ correo: vi.fn(), whatsapp: vi.fn() }));
vi.mock('../src/modulos/agenda/disponibilidad', () => ({
  candadoDia: vi.fn(async () => undefined),
  conflicto: vi.fn(async () => false),
  revisarHorario: vi.fn(async () => null),
}));
vi.mock('../src/modulos/agenda/web/enlace', () => ({ tokenCita: (id: number) => `codigo-${id}` }));
const guardarV2 = vi.fn(async () => undefined);
vi.mock('../src/modulos/agenda/web/reservaV2', async (orig) => ({
  ...(await orig<typeof import('../src/modulos/agenda/web/reservaV2')>()),
  guardarV2,
}));
const { reservarDesdeWeb } = await import('../src/modulos/agenda/web/reserva');

const v2 = {
  v: 2,
  para: 'mi',
  nombres: 'Ana María',
  apellidos: 'Pérez Ficticia',
  nacimiento: '1988-05-12',
  sexo: 'F',
  documento_tipo: 'cedula',
  documento: '00112345678',
  telefono: '(809) 555-0100',
  whatsapp: true,
  email: '',
  seguro: false,
  ars_id: 0,
  ars_afiliado: '',
  por_nombre: '',
  parentesco: '',
  mensaje: '',
  acepta_privacidad: true,
  recordatorios: false,
  fecha: '2026-12-16',
  hora: '09:00',
  item_id: 1,
  estudio: '',
};
const vieja = {
  nombre: 'Ana Ficticia',
  documento: '',
  email: 'ana@ejemplo.test',
  telefono: '8095550100',
  fecha: '2026-12-16',
  hora: '09:00',
  item_id: 1,
  estudio: '',
  mensaje: '',
};
const CONFIRMADA = '¡Su cita está confirmada! Le enviamos los detalles.';
const PENDIENTE = '¡Su cita fue registrada! Le contactaremos para confirmar la hora.';
const cita = () => llamadas.find((l) => l.sql.includes('INSERT INTO agenda.citas'))!;
const historial = () => llamadas.filter((l) => l.sql.includes('agenda.historial_citas'));

describe('res-7: estado de la cita reservada en línea', () => {
  beforeEach(() => {
    llamadas.length = 0;
    guardarV2.mockClear();
  });

  it('v2 con hora: confirmada en la cita, en el historial y en la respuesta', async () => {
    const r = await reservarDesdeWeb(v2, '10.0.0.1', 'Navegador ficticio');
    expect(r).toEqual({ ok: true, id: 77, codigo: 'codigo-77', estado: 'confirmada', msg: CONFIRMADA });
    expect(cita().p.estado).toBe('confirmada');
    expect(cita().sql).toContain(':estado');
    expect(guardarV2).toHaveBeenCalledOnce();
    const h = historial();
    expect(h).toHaveLength(1);
    expect(h[0]!.sql).toMatch(/NULL, 'crear', :e/);
    expect(h[0]!.p).toMatchObject({ c: 77, e: 'confirmada' });
    expect(String(h[0]!.p.t)).toContain('2026-12-16 09:00');
  });

  it('v2 sin hora: pendiente (no hay turno que confirmar)', async () => {
    const r = await reservarDesdeWeb({ ...v2, hora: '' }, '', '');
    expect(r.estado).toBe('pendiente');
    expect(r.msg).toBe(PENDIENTE);
    expect(cita().p.estado).toBe('pendiente');
    expect(historial()[0]!.p.e).toBe('pendiente');
  });

  it('esquema viejo (formulario libre de la web) aunque traiga hora: pendiente', async () => {
    const r = await reservarDesdeWeb(vieja, '', '');
    expect(r).toMatchObject({ estado: 'pendiente', msg: PENDIENTE });
    expect(cita().p.estado).toBe('pendiente');
    expect(guardarV2).not.toHaveBeenCalled();
    expect(historial()[0]!.p).toMatchObject({ c: 77, e: 'pendiente' });
  });

  it('el historial va después de la cita y antes de sus estudios', async () => {
    await reservarDesdeWeb(v2, '', '');
    const orden = llamadas.map((l) => l.sql);
    const i = (t: string) => orden.findIndex((s) => s.includes(t));
    expect(i('INSERT INTO agenda.citas')).toBeLessThan(i('agenda.historial_citas'));
    expect(i('agenda.historial_citas')).toBeLessThan(i('agenda.cita_estudios'));
  });
});
