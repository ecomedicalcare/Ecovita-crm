/** pacs-d1 · lo que manda el puente PACS: une por número E ID del paciente, lo dudoso a la bandeja y repetir no duplica. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const st = vi.hoisted(() => ({
  repetida: false, equipo: true as boolean, estudio: null as null | Record<string, unknown>, firmadoAlUnir: false,
  insertArchivo: true, sql: [] as string[], carpetas: [] as string[], logs: [] as string[],
}));
const responder = async (sql: string) => {
  st.sql.push(sql);
  if (sql.includes('UNION ALL')) return st.repetida ? { '?column?': 1 } : undefined;
  if (sql.includes('FROM pacs.equipos')) return st.equipo ? { id: 4, nombre: 'Ecógrafo 1' } : undefined;
  if (sql.includes('upper(e.numero_estudio)')) return st.estudio ?? undefined;
  if (sql.includes('AS firmado, estado')) return { firmado: st.firmadoAlUnir, estado: 'solicitado' };
  if (sql.includes('INSERT INTO pacs.archivos')) return st.insertArchivo ? { id: 77 } : undefined;
  if (sql.includes('INSERT INTO pacs.sin_asignar')) return { id: 5 };
  return undefined;
};
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (sql: string) => responder(sql)),
  ej: vi.fn(async (sql: string) => { st.sql.push(sql); return 1; }),
  tx: vi.fn(async (fn: (c: unknown) => unknown) => fn({})),
}));
vi.mock('@/lib/archivos', () => ({
  guardarArchivo: vi.fn(async (sub: string) => { st.carpetas.push(sub); return { ruta: `${sub}/2026-12/x.png`, ext: 'png', mime: 'image/png' }; }),
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async (_u: number, accion: string) => { st.logs.push(accion); }) }));
vi.mock('../src/modulos/pacs/imagenes/medidas', () => ({ medidas: () => ({ w: 800, h: 600 }) }));

const { recibirImagen } = await import('../src/modulos/pacs/puente/recibir');
const pu = { id: 1, nombre: 'Clínica principal' }, p = { ip: '10.0.0.5', ua: 'puente' };
const datos = (o: Record<string, unknown> = {}) => ({
  sop_uid: '1.2.3.4.5', study_uid: '1.2.3', series_uid: '1.2.3.4', numero_serie: 1, numero_instancia: 3, accession: 'eco-2026-000123',
  paciente_id: '123', paciente_nombre: 'PEREZ^JUAN', fecha_nacimiento: '19900407', sexo: 'M', modalidad: 'US', estacion_ae: 'ECO1',
  fecha_estudio: '20261222', es_cine: false, ...o,
});
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47]);

beforeEach(() => {
  Object.assign(st, { repetida: false, equipo: true, firmadoAlUnir: false, insertArchivo: true, sql: [], carpetas: [], logs: [],
    estudio: { id: 9, numero: 'ECO-2026-000123', paciente_id: 123, estado: 'solicitado', firmado: false } });
});

describe('pacs-d1 · recibir del puente', () => {
  it('une al estudio cuando coinciden número e ID, y lo pasa a «En proceso»', async () => {
    expect(await recibirImagen(pu, datos(), png, p)).toEqual({ resultado: 'unida', estudio: 'ECO-2026-000123', archivo_id: 77 });
    expect(st.carpetas).toEqual(['pacs/9']);
    expect(st.sql.some((s) => s.includes("WHEN estado = 'solicitado' THEN 'en_proceso'"))).toBe(true);
    expect(st.logs).toEqual(['pacs_puente_imagen']);
  });
  it('busca el número sin distinguir mayúsculas ni espacios', async () => {
    await recibirImagen(pu, datos({ accession: '  eco-2026-000123 ' }), png, p);
    expect(st.sql.find((s) => s.includes('upper(e.numero_estudio)'))).toBeDefined();
  });
  it('repetir el envío no duplica', async () => {
    st.repetida = true;
    expect(await recibirImagen(pu, datos(), png, p)).toEqual({ resultado: 'repetida' });
    expect(st.carpetas).toEqual([]);
  });
  it('otro ID del paciente va a la bandeja, nunca al estudio', async () => {
    expect(await recibirImagen(pu, datos({ paciente_id: '555' }), png, p)).toEqual({ resultado: 'sin_asignar', motivo: 'paciente_distinto' });
    expect(st.carpetas).toEqual(['pacs/sin-asignar']);
    expect(st.sql.some((s) => s.includes('INSERT INTO pacs.archivos'))).toBe(false);
    expect(st.logs).toEqual(['pacs_puente_sin_asignar']);
  });
  it('un equipo sin dar de alta va a la bandeja', async () => {
    st.equipo = false;
    expect(await recibirImagen(pu, datos(), png, p)).toEqual({ resultado: 'sin_asignar', motivo: 'equipo_desconocido' });
  });
  it('si el informe se firmó mientras llegaba la imagen, va a la bandeja', async () => {
    st.firmadoAlUnir = true;
    expect(await recibirImagen(pu, datos(), png, p)).toEqual({ resultado: 'sin_asignar', motivo: 'firmado' });
  });
  it('si la misma imagen llegó dos veces a la vez, la segunda responde «repetida»', async () => {
    st.insertArchivo = false;
    expect(await recibirImagen(pu, datos(), png, p)).toEqual({ resultado: 'repetida' });
  });
});
