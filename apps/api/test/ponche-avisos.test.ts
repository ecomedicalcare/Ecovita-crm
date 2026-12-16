/** pon-4b · avisos del ponche en la campana (A11) y el reporte CSV con bitácora (A12). Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { calcularAsistencia, jornadaDe } from '@ecovita/shared';

const db = vi.hoisted(() => ({ sel: [] as [string, unknown[]][], log: vi.fn(async () => undefined), personas: [] as unknown[] }));
vi.mock('@/lib/pg', () => ({
  sel: vi.fn(async (s: string) => { for (const [k, v] of db.sel) if (s.includes(k)) return v; return []; }),
  uno: vi.fn(async () => null), ej: vi.fn(async () => 1), tx: vi.fn(),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string) { super(m); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));
vi.mock('../src/modulos/nomina/ausencias-datos', () => ({ calendario: vi.fn(async () => ({ feriados: [], sabado: true })) }));
const oficina = { tipo: 'fijo', turno: 'Oficina', inicio_ciclo: '2026-12-14', sucursal_id: 1,
  dias: [...Array(6).fill({ trabaja: true, entrada: '08:00', duracion_min: 540, almuerzo_min: 60 }), { trabaja: false, entrada: null, duracion_min: null, almuerzo_min: 0 }] };
vi.mock('../src/modulos/ponche/comun', async (o) => ({
  ...(await o<typeof import('../src/modulos/ponche/comun')>()),
  asignaciones: vi.fn(async () => [{ ...oficina, empleado_id: 1 }, { ...oficina, empleado_id: 2 }, { ...oficina, empleado_id: 3 }]),
}));
vi.mock('../src/modulos/ponche/cierre-datos', () => ({ asistencia: vi.fn(async () => ({ personas: db.personas })) }));

const { avisosPonche } = await import('../src/modulos/ponche/avisos');
const { exportarAsistencia } = await import('../src/modulos/ponche/exportar');
const GENTE = [{ id: 1, nombre: 'Ana Ficticia' }, { id: 2, nombre: 'Luis Inventado' }, { id: 3, nombre: 'Marta Prueba' }];
// Miércoles 16-dic-2026, 08:45 en Santo Domingo (12:45 UTC)
const AHORA = new Date('2026-12-16T12:45:00Z');

describe('pon-4b: avisos y reporte', () => {
  beforeEach(() => { db.sel = [['FROM nomina.empleados', GENTE]]; db.log.mockClear(); });

  it('A11: tarde sin llegar a los 30 min, llegó tarde, falta de ayer e incompleta de ayer; una vez por persona y día', async () => {
    db.sel.push(['FROM nomina.marcas m', [
      // Ana: ayer completa; hoy llegó 08:40 (40 min tarde)
      { empleado_id: 1, tipo: 'entrada', hora: '2026-12-15T12:00:00Z' }, { empleado_id: 1, tipo: 'salida', hora: '2026-12-15T21:00:00Z' },
      { empleado_id: 1, tipo: 'entrada', hora: '2026-12-16T12:40:00Z' },
      // Luis: ayer entró y no salió; hoy no ha llegado
      { empleado_id: 2, tipo: 'entrada', hora: '2026-12-15T12:00:00Z' },
      // Marta: ayer no marcó; hoy llegó a tiempo
      { empleado_id: 3, tipo: 'entrada', hora: '2026-12-16T12:02:00Z' },
    ]]);
    const a = await avisosPonche(AHORA);
    expect(a.map((x) => [x.id, x.tipo, x.llego, x.minutos])).toEqual([
      ['ponche_1_2026-12-16', 'tarde', '08:40', 40],
      ['ponche_inc_2_2026-12-15', 'incompleta', '08:00', 0],
      ['ponche_2_2026-12-16', 'tarde', null, 45],
      ['ponche_falta_3_2026-12-15', 'falta', null, 0],
    ]);
  });

  it('A11: sin avisos de quien tiene una ausencia aprobada', async () => {
    db.sel.push(['FROM nomina.ausencias', [{ empleado_id: 2, desde: '2026-12-15', hasta: '2026-12-16' }, { empleado_id: 3, desde: '2026-12-15', hasta: '2026-12-16' }]]);
    db.sel.push(['FROM nomina.marcas m', [{ empleado_id: 1, tipo: 'entrada', hora: '2026-12-15T12:00:00Z' }, { empleado_id: 1, tipo: 'salida', hora: '2026-12-15T21:00:00Z' },
      { empleado_id: 1, tipo: 'entrada', hora: '2026-12-16T12:00:00Z' }]]);
    expect(await avisosPonche(AHORA)).toEqual([]);
  });

  it('A12: el CSV va por persona y día, y queda en la bitácora', async () => {
    const dias = [{ fecha: '2026-12-14', jornada: jornadaDe(oficina.dias[0]!), feriado: false, ausencia: false }];
    const r = calcularAsistencia({ dias, desde: '2026-12-14', hasta: '2026-12-14', marcas: [], reglas: { tolerancia_min: 10, nocturno_desde: '21:00', nocturno_hasta: '07:00', horas_semana: 44, horas_tramo1: 68 } });
    db.personas = [{ empleado_id: 1, nombre: '=Ana', r }];
    const q = { uid: 9, claims: { rol: 'rrhh', permisos: ['puede_ver_nomina'] } } as never;
    const res = await exportarAsistencia(q, new URLSearchParams({ desde: '2026-12-14', hasta: '2026-12-14' }), {} as never);
    const t = await res.text();
    expect(t).toContain(`"'=Ana","2026-12-14","Trabajo","",0.00,0,0.00,"Sí",""`);
    expect(db.log).toHaveBeenCalledWith(9, 'exportar_asistencia', 'nomina', expect.stringContaining('(1 filas)'), {}, { estricto: true });
    await expect(exportarAsistencia(q, new URLSearchParams({ desde: '2026-10-01', hasta: '2026-12-14' }), {} as never)).rejects.toMatchObject({ status: 400 });
  });
});
