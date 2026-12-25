/** pacs-d3 · sin número: unir por el número escrito en el ID del paciente con «Confirmar paciente», y vincular con código. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { numeroDesdeIdEquipo } from '@ecovita/shared';

const st = vi.hoisted(() => ({
  sql: [] as string[], params: [] as Record<string, unknown>[], logs: [] as string[], estudio: null as null | Record<string, unknown>, codigoOk: true,
}));
const responder = async (sql: string, prm: Record<string, unknown> = {}) => {
  st.sql.push(sql); st.params.push(prm);
  if (sql.includes('UNION ALL')) return undefined;
  if (sql.includes('FROM pacs.equipos')) return { id: 4, nombre: 'SonoScape E2' };
  if (sql.includes('upper(e.numero_estudio)')) return prm.n === st.estudio?.numero ? st.estudio : undefined;
  if (sql.includes('AS firmado, estado')) return { firmado: false, estado: 'solicitado' };
  if (sql.includes('INSERT INTO pacs.archivos')) return { id: 77 };
  if (sql.includes('INSERT INTO pacs.sin_asignar')) return { id: 5 };
  if (sql.includes('UPDATE pacs.puente_codigos SET usado_en')) return st.codigoOk ? { id: 1, nombre: 'Clínica principal', creado_por: 1 } : undefined;
  if (sql.includes('INSERT INTO pacs.puentes')) return { id: 8, vence_el: '2027-12-22' };
  if (sql.includes('UPDATE pacs.estudios SET confirmar_paciente = false')) return { numero: 'ECO-2026-000003', pid: '00003' };
  return { id: 1 };
};
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (sql: string, prm: Record<string, unknown>) => responder(sql, prm)),
  sel: vi.fn(async () => []),
  ej: vi.fn(async (sql: string, prm: Record<string, unknown>) => { st.sql.push(sql); st.params.push(prm ?? {}); return 1; }),
  tx: vi.fn(async (fn: (c: unknown) => unknown) => fn({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
vi.mock('@/lib/limites', () => ({ permitir: vi.fn(async () => true) }));
vi.mock('@/lib/archivos', () => ({ guardarArchivo: vi.fn(async (sub: string) => ({ ruta: `${sub}/x.png`, ext: 'png', mime: 'image/png' })) }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgTexto: vi.fn(async () => '') }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async (_u: number, a: string) => { st.logs.push(a); }) }));
vi.mock('../src/modulos/pacs/imagenes/medidas', () => ({ medidas: () => ({ w: 800, h: 600 }) }));

const { recibirImagen } = await import('../src/modulos/pacs/puente/recibir');
const { canjearCodigo } = await import('../src/modulos/pacs/puente/codigo');
const { confirmarPaciente } = await import('../src/modulos/pacs/puente/confirmar');
const pu = { id: 1, nombre: 'Clínica principal' }, p = { ip: '10.0.0.5', ua: 'puente' } as never, png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const anio = new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 4);
const datos = (o: Record<string, unknown> = {}) => ({ sop_uid: '1.2.3.4.9', accession: '', paciente_id: '00003', paciente_nombre: 'PRUEBA^PACIENTE', modalidad: 'US',
  estacion_ae: 'SONOE2', es_cine: false, fecha_nacimiento: '', sexo: '', fecha_estudio: '', ...o });

beforeEach(() => Object.assign(st, { sql: [], params: [], logs: [], codigoOk: true,
  estudio: { id: 3, numero: `ECO-${anio}-000003`, paciente_id: 50, estado: 'solicitado', firmado: false } }));

describe('número de estudio escrito en el ID del paciente', () => {
  it('completa los dígitos con la modalidad y el año, o acepta el número completo', () => {
    expect(numeroDesdeIdEquipo('00003', 'US', '2026')).toBe('ECO-2026-000003');
    expect(numeroDesdeIdEquipo('3', 'CT', '2026')).toBe('TAC-2026-000003');
    expect(numeroDesdeIdEquipo('eco-2025-42', 'US', '2026')).toBe('ECO-2025-000042');
  });
  it('no confunde una cédula, un texto ni una modalidad desconocida', () => {
    expect(numeroDesdeIdEquipo('40212345678', 'US', '2026')).toBeNull();
    expect(numeroDesdeIdEquipo('JUAN', 'US', '2026')).toBeNull();
    expect(numeroDesdeIdEquipo('0', 'US', '2026')).toBeNull();
    expect(numeroDesdeIdEquipo('3', 'SR', '2026')).toBeNull();
  });
  it('sin número del equipo, se une por el ID y el estudio queda «Confirmar paciente»', async () => {
    expect(await recibirImagen(pu, datos() as never, png, p)).toMatchObject({ resultado: 'unida', estudio: `ECO-${anio}-000003` });
    const i = st.sql.findIndex((s) => s.includes('confirmar_paciente = confirmar_paciente OR'));
    expect(st.params[i]).toMatchObject({ cf: true, pid: '00003' });
  });
  it('con Worklist (número y ID que coinciden) no pide confirmar', async () => {
    st.estudio = { ...st.estudio!, paciente_id: 123 };
    await recibirImagen(pu, datos({ accession: `ECO-${anio}-000003`, paciente_id: '123' }) as never, png, p);
    const i = st.sql.findIndex((s) => s.includes('confirmar_paciente = confirmar_paciente OR'));
    expect(st.params[i]).toMatchObject({ cf: false });
  });
  it('si el ID no lleva a un estudio abierto, va a la bandeja', async () => {
    st.estudio = { ...st.estudio!, estado: 'cancelado' };
    expect(await recibirImagen(pu, datos() as never, png, p)).toEqual({ resultado: 'sin_asignar', motivo: 'sin_numero' });
  });
  it('confirmar el paciente pide permiso y queda en la bitácora', async () => {
    const sin = { uid: 2, claims: { rol: 'usuario', permisos: [] } } as never, med = { uid: 3, claims: { rol: 'usuario', permisos: ['puede_ver_pacs', 'puede_informar_pacs'] } } as never;
    await expect(confirmarPaciente(sin, { estudio_id: 3 }, p)).rejects.toMatchObject({ status: 403 });
    expect((await confirmarPaciente(med, { estudio_id: 3 }, p)).ok).toBe(true);
    expect(st.logs).toContain('pacs_confirmar_paciente');
  });
});

describe('vincular el puente con un código', () => {
  it('un código válido se canjea una vez por una clave nueva', async () => {
    const r = await canjearCodigo('k7q2-m9xd', 'pacs-d3', p);
    expect(r.clave).toMatch(/^ecp_/);
    expect(st.logs).toContain('pacs_puente_vinculado');
  });
  it('un código mal escrito, usado o vencido se rechaza', async () => {
    await expect(canjearCodigo('123', '', p)).rejects.toMatchObject({ status: 400 });
    st.codigoOk = false;
    await expect(canjearCodigo('K7Q2M9XD', '', p)).rejects.toMatchObject({ status: 401 });
    expect(st.logs).toContain('pacs_puente_rechazado');
  });
});
