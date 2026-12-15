/** pon-1 · horarios del ponche: permiso por acción, validación con shared, asignar cierra el turno anterior, no se borra
 * un turno en uso y las reglas van completas a la bitácora. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ ej: [] as [string, Record<string, unknown>][], uno: {} as Record<string, unknown>, log: vi.fn(async () => undefined) }));
vi.mock('@/lib/pg', () => ({
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  ej: vi.fn(async (s: string, p: Record<string, unknown>) => { db.ej.push([s, p]); return 1; }),
  uno: vi.fn(async (s: string) => {
    for (const [k, v] of Object.entries(db.uno)) if (s.includes(k)) return v;
    return null;
  }),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } },
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));

const { asignarTurno, borrarTurno, guardarConfig, guardarSede, guardarTurno } = await import('../src/modulos/ponche/horarios-escribir');
const conPonche = { uid: 9, claims: { rol: 'rrhh', permisos: ['puede_ver_nomina', 'puede_gestionar_ponche'] } } as never;
const soloVer = { uid: 8, claims: { rol: 'rrhh', permisos: ['puede_ver_nomina'] } } as never;
const p = {} as never;
const dia = (trabaja: boolean) => (trabaja ? { trabaja, entrada: '08:00', duracion_min: 540, almuerzo_min: 60 } : { trabaja });
const oficina = { nombre: 'Oficina', tipo: 'fijo', dias: [1, 1, 1, 1, 1, 0, 0].map((x) => dia(!!x)) };

describe('pon-1: horarios del ponche', () => {
  beforeEach(() => { db.ej = []; db.uno = {}; db.log.mockClear(); });

  it('sin puede_gestionar_ponche no se cambia nada', async () => {
    await expect(guardarTurno(soloVer, oficina, p)).rejects.toMatchObject({ status: 403 });
    await expect(guardarConfig(soloVer, {}, p)).rejects.toMatchObject({ status: 403 });
    expect(db.ej).toHaveLength(0);
  });

  it('guarda el turno con sus días en JSON y lo anota con las horas de la semana', async () => {
    expect(await guardarTurno(conPonche, oficina, p)).toEqual({ mensaje: 'Turno guardado.' });
    expect(JSON.parse(String(db.ej[0]![1].d))).toHaveLength(7);
    expect(db.log).toHaveBeenCalledWith(9, 'turno', 'ponche', 'Turno «Oficina» guardado (40 h por semana)', p, expect.anything());
  });

  it('rechaza el turno sin día de descanso con el mensaje de la ley', async () => {
    await expect(guardarTurno(conPonche, { ...oficina, dias: Array(7).fill(dia(true)) }, p)).rejects.toMatchObject({ status: 400, message: expect.stringMatching(/36 horas/) });
  });

  it('no borra un turno que alguien tiene', async () => {
    db.uno = { 'count(*)::int AS n': { n: 2 } };
    await expect(borrarTurno(conPonche, { id: 3 }, p)).rejects.toMatchObject({ status: 409 });
  });

  it('asignar cierra el turno anterior el día antes, con el día 1 del ciclo', async () => {
    db.uno = { 'FROM nomina.empleados': { nombre: 'Ana Ficticia' }, 'FROM nomina.turnos': { nombre: 'Guardia' }, 'FROM finanzas.sucursales': { x: 1 } };
    await asignarTurno(conPonche, { empleado_id: 1, turno_id: 2, sucursal_id: 1, desde: '2026-12-16', inicio_ciclo: '2026-12-15' }, p);
    expect(db.ej.map(([s]) => s.trim().slice(0, 40))).toEqual([
      expect.stringContaining('UPDATE nomina.empleado_turnos SET dele'), expect.stringContaining('UPDATE nomina.empleado_turnos SET hast'),
      expect.stringContaining('INSERT INTO nomina.empleado_turnos')]);
    expect(db.ej[2]![1]).toMatchObject({ e: 1, t: 2, s: 1, d: '2026-12-16', ic: '2026-12-15' });
  });

  it('no asigna antes de un turno que ya empieza después', async () => {
    db.uno = { 'FROM nomina.empleados': { nombre: 'Ana Ficticia' }, 'FROM nomina.turnos': { nombre: 'Guardia' }, 'desde > :d::date': { x: 1 } };
    await expect(asignarTurno(conPonche, { empleado_id: 1, turno_id: 2, desde: '2026-12-01' }, p)).rejects.toMatchObject({ status: 409 });
  });

  it('la geocerca valida el radio y las reglas el segundo tramo', async () => {
    await expect(guardarSede(conPonche, { id: 1, lat: 18.48, lng: -69.93, radio_m: 20 }, p)).rejects.toMatchObject({ status: 400 });
    const reglas = { tolerancia_min: 10, nocturno_desde: '21:00', nocturno_hasta: '07:00', recargo_nocturno: 15, horas_semana: 44, horas_tramo1: 68,
      recargo_extra1: 35, recargo_extra2: 100, tope_trimestre: 80, recargo_feriado: 100 };
    expect(await guardarConfig(conPonche, reglas, p)).toEqual({ mensaje: 'Reglas guardadas.' });
    expect(db.ej[0]![1]).toMatchObject({ ...reglas, u: 9 });
    await expect(guardarConfig(conPonche, { ...reglas, horas_tramo1: 40 }, p)).rejects.toMatchObject({ status: 400 });
  });
});
