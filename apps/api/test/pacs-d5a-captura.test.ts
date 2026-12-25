/** pacs-d5a · «Capturar desde el equipo»: el clip MP4 se guarda con su primer cuadro en la misma subida. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const st = vi.hoisted(() => ({ guardados: [] as string[][], params: [] as Record<string, unknown>[] }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (sql: string, prm: Record<string, unknown>) => {
    st.params.push(prm ?? {});
    if (sql.includes('FROM pacs.estudios WHERE id')) return { id: 9, estado: 'en_proceso', numero: 'ECO-2026-000123' };
    if (sql.includes('INSERT INTO pacs.archivos')) return { id: 77, orden: 3 };
    return undefined;
  }),
  ej: vi.fn(async () => 1), tx: vi.fn(async (fn: (c: unknown) => unknown) => fn({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string) { super(m); } } }));
vi.mock('@/lib/archivos', () => ({
  guardarArchivo: vi.fn(async (sub: string, _b: Buffer, o: { aceptar: string[] }) => { st.guardados.push(o.aceptar); const x = o.aceptar[0] === 'mp4' ? 'mp4' : 'png'; return { ruta: `${sub}/x.${x}`, ext: x, mime: x === 'mp4' ? 'video/mp4' : 'image/png' }; }),
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async () => undefined) }));
vi.mock('../src/modulos/pacs/imagenes/medidas', () => ({ medidas: () => ({ w: 1920, h: 1080 }) }));
vi.mock('../src/modulos/pacs/estudio/candado', () => ({ exigirSinFirma: vi.fn(async () => undefined) }));
vi.mock('../src/modulos/acceso/config', () => ({ tienePermiso: () => true }));
const { subir } = await import('../src/modulos/pacs/imagenes/subir');

const q = { uid: 1, claims: { permisos: ['puede_editar_pacs'], rol: 'admin' } } as never, p = { ip: '1.1.1.1' } as never;
const archivo = (n: string, t: string) => new File([new Uint8Array([1, 2, 3])], n, { type: t });
beforeEach(() => Object.assign(st, { guardados: [], params: [] }));

describe('subir con clip', () => {
  it('guarda el cuadro y el MP4 en el mismo archivo del estudio', async () => {
    const r = await subir(q, 9, archivo('Captura.png', 'image/png'), '', false, p, archivo('Captura.mp4', 'video/mp4'));
    expect(st.guardados).toEqual([['jpg', 'png', 'gif', 'webp', 'pdf'], ['mp4']]);
    expect(st.params.find((x) => 'vr' in x)).toMatchObject({ vr: 'pacs/9/x.mp4', cine: true });
    expect(r.archivo.video).toBe(true);
  });
  it('sin clip sigue igual que antes', async () => {
    const r = await subir(q, 9, archivo('foto.png', 'image/png'), '', false, p);
    expect(st.guardados).toHaveLength(1);
    expect(st.params.find((x) => 'vr' in x)).toMatchObject({ vr: null, cine: false });
    expect(r.archivo.video).toBe(false);
  });
});
