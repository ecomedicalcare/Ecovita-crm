/** hon-1a · acuerdos de honorarios: permiso, versiones por fecha (H6), RNC de la sociedad y bitácora con antes y después.
 * Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({ ej: [] as string[], uno: {} as Record<string, unknown>, log: vi.fn(async () => undefined) }));
vi.mock('@/lib/pg', () => ({
  tx: vi.fn(async (f: (c: unknown) => unknown) => f({})),
  ej: vi.fn(async (s: string) => { db.ej.push(s.replace(/\s+/g, ' ')); return 1; }),
  uno: vi.fn(async (s: string) => {
    for (const [k, v] of Object.entries(db.uno)) if (s.includes(k)) return v;
    return null;
  }),
}));
vi.mock('@/lib/http', () => ({
  HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } },
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: db.log }));

const { guardarAcuerdo, guardarRegla, quitarRegla } = await import('../src/modulos/honorarios/escribir');
const gestiona = { uid: 9, claims: { rol: 'admin', permisos: ['puede_ver_honorarios', 'puede_gestionar_honorarios'] } } as never;
const soloVer = { uid: 8, claims: { rol: 'admin', permisos: ['puede_ver_honorarios'] } } as never;
const p = {} as never;
const MEDICO = 'clinico.medicos';
const REGLA = 'FROM nomina.honorario_reglas';
const ACUERDO = 'FROM nomina.honorario_acuerdos';
const vigente = { id: 5, medico_id: null, alcance: 'todo', rol: 'realiza', modelo: 'porcentaje', porcentaje: 50, desde: '2026-12-01' };
const base = { alcance: 'todo', modelo: 'porcentaje', porcentaje: 55 };

describe('hon-1a: reglas y acuerdos de honorarios', () => {
  beforeEach(() => { db.ej = []; db.uno = { [MEDICO]: { n: 'Marta Prueba Ficticia' } }; db.log.mockClear(); });

  it('sin puede_gestionar_honorarios no cambia nada', async () => {
    await expect(guardarRegla(soloVer, { ...base, desde: '2026-12-16' }, p)).rejects.toMatchObject({ status: 403 });
    await expect(guardarAcuerdo(soloVer, { medico_id: 7, desde: '2026-12-16' }, p)).rejects.toMatchObject({ status: 403 });
    await expect(quitarRegla(soloVer, { id: 5 }, p)).rejects.toMatchObject({ status: 403 });
    expect(db.ej).toHaveLength(0);
  });

  it('una regla nueva se inserta y va a la bitácora', async () => {
    expect(await guardarRegla(gestiona, { ...base, desde: '2026-12-16' }, p)).toEqual({ mensaje: 'Regla guardada.' });
    expect(db.ej).toHaveLength(1);
    expect(db.ej[0]).toContain('INSERT INTO nomina.honorario_reglas');
    expect(db.log).toHaveBeenCalledWith(9, 'crear_regla_honorario', 'honorarios', expect.stringContaining('tabla de la clínica'), p, expect.anything());
  });

  it('el mismo día corrige la versión vigente', async () => {
    db.uno[REGLA] = vigente;
    await guardarRegla(gestiona, { ...base, id: 5, desde: '2026-12-01' }, p);
    expect(db.ej).toHaveLength(1);
    expect(db.ej[0]).toMatch(/^UPDATE nomina.honorario_reglas SET alcance/);
  });

  it('otra fecha cierra la vigente el día antes y crea otra (H6)', async () => {
    db.uno[REGLA] = vigente;
    const r = await guardarRegla(gestiona, { ...base, id: 5, desde: '2027-01-01' }, p);
    expect(r.mensaje).toContain('la anterior queda en el historial');
    expect(db.ej[0]).toContain('SET hasta = :d::date - 1');
    expect(db.ej[1]).toContain('INSERT INTO nomina.honorario_reglas');
    expect(db.log).toHaveBeenCalledWith(9, 'editar_regla_honorario', 'honorarios', expect.any(String), p,
      expect.objectContaining({ nuevos: expect.objectContaining({ antes: vigente }) }));
  });

  it('no se cambia hacia atrás ni una regla ya cerrada', async () => {
    db.uno[REGLA] = vigente;
    await expect(guardarRegla(gestiona, { ...base, id: 5, desde: '2026-11-01' }, p)).rejects.toMatchObject({ status: 409 });
    delete db.uno[REGLA];
    await expect(guardarRegla(gestiona, { ...base, id: 5, desde: '2027-01-01' }, p)).rejects.toMatchObject({ status: 404 });
    expect(db.ej).toHaveLength(0);
  });

  it('quitar: la que ya empezó termina el día antes; la futura se borra', async () => {
    db.uno[REGLA] = vigente;
    await quitarRegla(gestiona, { id: 5, desde: '2026-12-16' }, p);
    expect(db.ej[0]).toContain('SET hasta');
    db.uno[REGLA] = { ...vigente, desde: '2027-01-01' };
    await quitarRegla(gestiona, { id: 5, desde: '2026-12-16' }, p);
    expect(db.ej[1]).toContain('deleted_at = now()');
  });

  it('el acuerdo de una sociedad pide RNC y valida las ARS', async () => {
    await expect(guardarAcuerdo(gestiona, { medico_id: 7, persona: 'sociedad', desde: '2026-12-16' }, p)).rejects.toMatchObject({ status: 400 });
    db.uno['finanzas.ars'] = { n: 1 };
    await expect(guardarAcuerdo(gestiona, { medico_id: 7, ars_directas: [3, 4], desde: '2026-12-16' }, p)).rejects.toMatchObject({ status: 400 });
    expect(db.ej).toHaveLength(0);
  });

  it('el acuerdo nuevo ordena los tramos; otra fecha versiona', async () => {
    const tramos = [{ desde: 201, puntos: 8 }, { desde: 101, puntos: 5 }];
    await guardarAcuerdo(gestiona, { medico_id: 7, tramos, desde: '2026-12-16' }, p);
    expect(db.ej[0]).toContain('INSERT INTO nomina.honorario_acuerdos');
    db.uno[ACUERDO] = { id: 3, medico_id: 7, desde: '2026-12-01' };
    const r = await guardarAcuerdo(gestiona, { medico_id: 7, cobra: false, desde: '2027-01-01' }, p);
    expect(r.mensaje).toContain('el anterior queda en el historial');
    expect(db.ej[1]).toContain('SET hasta');
    await expect(guardarAcuerdo(gestiona, { medico_id: 7, desde: '2026-11-01' }, p)).rejects.toMatchObject({ status: 409 });
  });
});
