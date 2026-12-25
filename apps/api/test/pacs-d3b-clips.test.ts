/** pacs-d3b · los clips del ecógrafo en MP4: lo que arma el puente y lo que guarda Ecognia. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
// @ts-expect-error módulo .mjs sin tipos (corre en el mini PC con Node)
import * as L from '../../../tools/puente-pacs/logica.mjs';

const st = vi.hoisted(() => ({ guardados: [] as string[][], params: [] as Record<string, unknown>[] }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (sql: string, prm: Record<string, unknown>) => {
    st.params.push(prm ?? {});
    if (sql.includes('UNION ALL')) return undefined;
    if (sql.includes('FROM pacs.equipos')) return { id: 4, nombre: 'SonoScape E2' };
    if (sql.includes('upper(e.numero_estudio)')) return { id: 9, numero: 'ECO-2026-000123', paciente_id: 123, estado: 'solicitado', firmado: false };
    if (sql.includes('AS firmado, estado')) return { firmado: false, estado: 'solicitado' };
    if (sql.includes('INSERT INTO pacs.archivos')) return { id: 77 };
    return { id: 5 };
  }),
  ej: vi.fn(async () => 1),
  tx: vi.fn(async (fn: (c: unknown) => unknown) => fn({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string) { super(m); } } }));
vi.mock('@/lib/archivos', () => ({
  guardarArchivo: vi.fn(async (sub: string, _b: Buffer, o: { aceptar: string[] }) => { st.guardados.push(o.aceptar); const x = o.aceptar[0] === 'mp4' ? 'mp4' : 'png'; return { ruta: `${sub}/x.${x}`, ext: x, mime: x === 'mp4' ? 'video/mp4' : 'image/png' }; }),
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async () => undefined) }));
vi.mock('../src/modulos/pacs/imagenes/medidas', () => ({ medidas: () => ({ w: 800, h: 600 }) }));
const { recibirImagen } = await import('../src/modulos/pacs/puente/recibir');

const datos = { sop_uid: '1.2.3.4.5', accession: 'ECO-2026-000123', paciente_id: '123', paciente_nombre: 'PEREZ^JUAN', modalidad: 'US', estacion_ae: 'SONOE2',
  es_cine: true, fecha_nacimiento: '', sexo: '', fecha_estudio: '' };
beforeEach(() => Object.assign(st, { guardados: [], params: [] }));

describe('el puente arma el MP4', () => {
  it('toma los cuadros por segundo del DICOM y limita el largo', () => {
    expect(L.fpsDe({ CineRate: '30' })).toBe(30);
    expect(L.fpsDe({ FrameTime: '40' })).toBe(25);
    expect(L.fpsDe({})).toBe(25);
    expect(L.fpsDe({ CineRate: '500' })).toBe(60);
    expect(L.cuadrosDe({ NumberOfFrames: '5000' })).toBe(L.MAX_CUADROS);
    expect(L.argsFfmpeg(30, 'x.mp4')).toEqual(expect.arrayContaining(['libx264', 'yuv420p', '+faststart', 'x.mp4']));
  });
});

describe('Ecognia guarda el clip', () => {
  it('con video: guarda el primer cuadro y el MP4, y los une en el mismo archivo', async () => {
    const r = await recibirImagen({ id: 1, nombre: 'Clínica' }, datos as never, Buffer.from([0x89]), { ip: '1.1.1.1' } as never, Buffer.from('....ftypisom'));
    expect(r).toMatchObject({ resultado: 'unida' });
    expect(st.guardados).toEqual([['png', 'jpg'], ['mp4']]);
    expect(st.params.find((x) => 'vr' in x)).toMatchObject({ vr: 'pacs/9/x.mp4', cine: true });
  });
  it('sin video sigue igual que antes', async () => {
    await recibirImagen({ id: 1, nombre: 'Clínica' }, { ...datos, es_cine: false } as never, Buffer.from([0x89]), { ip: '1.1.1.1' } as never);
    expect(st.guardados).toEqual([['png', 'jpg']]);
    expect(st.params.find((x) => 'vr' in x)).toMatchObject({ vr: null });
  });
});
