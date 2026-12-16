/** pon-4a · cierre de la asistencia: permiso, frenos, propuestas pendientes sin pagar dos veces y reabrir. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calcularAsistencia, type ConfigPonche } from '@ecovita/shared';

const db = vi.hoisted(() => ({
  ej: [] as [string, Record<string, unknown>][], uno: [] as [string, unknown][], sel: [] as [string, unknown[]][],
  log: vi.fn(async () => undefined), personas: [] as unknown[], cierre: null as unknown, ultimo: null as unknown,
}));
vi.mock('@/lib/pg', () => ({
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  ej: vi.fn(async (s: string, p: Record<string, unknown>) => { db.ej.push([s, p]); return 1; }),
  uno: vi.fn(async (s: string) => { for (const [k, v] of db.uno) if (s.includes(k)) return v; return null; }),
  sel: vi.fn(async (s: string) => { for (const [k, v] of db.sel) if (s.includes(k)) return v; return []; }),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } },
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));
vi.mock('../src/modulos/nomina/quincenas-escribir', () => ({ candadoQuincenas: vi.fn(async () => undefined) }));
vi.mock('../src/modulos/ponche/cierre-datos', async (orig) => ({
  ...(await orig<typeof import('../src/modulos/ponche/cierre-datos')>()),
  asistencia: vi.fn(async () => ({ personas: db.personas, config: CFG })),
  rangoCierre: vi.fn(async () => ({ desde: '2026-12-01', hasta: '2026-12-15' })),
  cierreDe: vi.fn(async () => db.cierre),
  ultimoCierre: vi.fn(async () => db.ultimo),
}));

const CFG: ConfigPonche = {
  tolerancia_min: 10, nocturno_desde: '21:00', nocturno_hasta: '07:00', recargo_nocturno: 15, horas_semana: 44, horas_tramo1: 68,
  recargo_extra1: 35, recargo_extra2: 100, tope_trimestre: 80, recargo_feriado: 100, descontar_tardanzas: false,
};
const { cerrarAsistencia } = await import('../src/modulos/ponche/cierre-escribir');
const { reabrirAsistencia } = await import('../src/modulos/ponche/cierre');
const gestor = { uid: 30, claims: { rol: 'rrhh', permisos: ['puede_ver_nomina', 'puede_gestionar_ponche'] } } as never;
const lector = { uid: 31, claims: { rol: 'rrhh', permisos: ['puede_ver_nomina'] } } as never;
const p = { ip: '127.0.0.1', ua: 'prueba' } as never;
const vacio = calcularAsistencia({ dias: [], marcas: [], reglas: CFG, desde: '2026-12-01', hasta: '2026-12-15' });
const ana = (r: Partial<typeof vacio> = {}, o: Record<string, unknown> = {}) =>
  ({ empleado_id: 1, nombre: 'Ana Ficticia', salario: 23_830, ajustes: 0, sin_revisar: 0, trimestre_h: 0, r: { ...vacio, ...r }, ...o });
const insertos = (t: string) => db.ej.filter(([s]) => s.includes(`INSERT INTO nomina.${t}`)).map(([, v]) => v);

describe('pon-4a: cierre de la asistencia', () => {
  beforeEach(() => {
    db.ej = []; db.sel = [["clave IN ('horas_extra_35'", [{ clave: 'horas_extra_35', id: 4 }, { clave: 'horas_extra_100', id: 5 }, { clave: 'recargo_nocturno', id: 40 }, { clave: 'feriado_trabajado', id: 41 }]]];
    db.uno = [['INSERT INTO nomina.asistencia_cierres', { id: 7 }]]; db.personas = []; db.cierre = null; db.ultimo = null; db.log.mockClear();
  });

  it('solo cierra quien gestiona el ponche', async () => {
    await expect(cerrarAsistencia(lector, { quincena: '2026-12-01', hasta: '2026-12-15' }, p)).rejects.toMatchObject({ status: 403 });
  });

  it('no cierra con jornadas incompletas o correcciones pendientes', async () => {
    db.personas = [ana({ incompletas: ['2026-12-04'] }, { ajustes: 1 })];
    await expect(cerrarAsistencia(gestor, { quincena: '2026-12-01', hasta: '2026-12-15' }, p)).rejects.toThrow(/jornada sin terminar el 04\/12.*corrección pendiente/);
  });

  it('el corte va dentro del rango y la quincena aprobada no se cierra', async () => {
    await expect(cerrarAsistencia(gestor, { quincena: '2026-12-01', hasta: '2026-12-20' }, p)).rejects.toMatchObject({ status: 400 });
    db.uno.push(["FROM nomina.periodos WHERE tipo = 'quincena'", { estado: 'aprobada' }]);
    await expect(cerrarAsistencia(gestor, { quincena: '2026-12-01', hasta: '2026-12-15' }, p)).rejects.toMatchObject({ status: 409 });
  });

  it('propone extra, nocturno y faltas PENDIENTES; la tardanza no se descuenta sola', async () => {
    db.personas = [ana({ extra1_min: 300, nocturno_min: 120, faltas: ['2026-12-09'], tarde_min: 15, dias: [{ ...vacio.dias[0]!, fecha: '2026-12-08', tarde_min: 15 } as never] })];
    const r = await cerrarAsistencia(gestor, { quincena: '2026-12-01', hasta: '2026-12-15' }, p);
    expect(r.mensaje).toBe('Asistencia cerrada: 2 novedades y 1 ausencia quedan por aprobar en Nómina.');
    expect(insertos('novedades')).toEqual([
      expect.objectContaining({ e: 1, k: 4, q: '2026-12-01', ca: 5, ta: 168.75, m: 843.75, ci: 7 }),
      expect.objectContaining({ k: 40, ca: 2, ta: 18.75, m: 37.5 }),
    ]);
    expect(insertos('ausencias')).toEqual([expect.objectContaining({ e: 1, f: '2026-12-09', h: 8, ci: 7 })]);
    expect(db.log).toHaveBeenCalledOnce();
  });

  it('tras reabrir no propone dos veces lo que ya se aprobó', async () => {
    db.sel.push(["a.estado = 'reabierta' AND n.deleted_at", [{ empleado_id: 1, clave: 'horas_extra_35', cantidad: '3.00' }]]);
    db.sel.push(["a.estado = 'reabierta' AND x.deleted_at", [{ empleado_id: 1, fecha: '2026-12-09' }]]);
    db.personas = [ana({ extra1_min: 300, faltas: ['2026-12-09'] })];
    await cerrarAsistencia(gestor, { quincena: '2026-12-01', hasta: '2026-12-15' }, p);
    expect(insertos('novedades')).toEqual([expect.objectContaining({ ca: 2, m: 337.5 })]);
    expect(insertos('ausencias')).toEqual([]);
  });

  it('reabrir pide motivo, solo el más reciente, y quita solo lo pendiente', async () => {
    await expect(reabrirAsistencia(gestor, { id: 7, motivo: 'x' }, p)).rejects.toMatchObject({ status: 400 });
    db.uno.push(['WHERE id = :id AND estado = \'cerrada\' FOR UPDATE', { id: 7, quincena: '2026-12-01' }]);
    db.ultimo = { id: 8 };
    await expect(reabrirAsistencia(gestor, { id: 7, motivo: 'Faltó una corrección' }, p)).rejects.toMatchObject({ status: 409 });
    db.ultimo = { id: 7 };
    await reabrirAsistencia(gestor, { id: 7, motivo: 'Faltó una corrección' }, p);
    expect(db.ej.filter(([s]) => s.includes("estado = 'pendiente'"))).toHaveLength(2);
    expect(db.ej.at(-1)![1]).toMatchObject({ id: 7, m: 'Faltó una corrección' });
  });
});
