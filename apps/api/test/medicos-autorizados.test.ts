/** Emitir a nombre de un médico (Carlos, 1-ene-2027): solo esa persona, a quien autorizó y el superadministrador. */
import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({ dueno: 7, autorizados: new Set<number>(), escrito: [] as string[] }));
vi.mock('@/lib/http', () => import('../src/lib/http'));
vi.mock('@/lib/pg', () => ({
  sel: async () => [],
  ej: async (q: string, v: { u: number }) => {
    h.escrito.push(q);
    if (q.startsWith('INSERT')) { if (h.autorizados.has(v.u)) return 0; h.autorizados.add(v.u); return 1; }
    return h.autorizados.delete(v.u) ? 1 : 0;
  },
  uno: async (q: string, v: { uid?: number; u?: number }) => {
    if (q.includes('AS si')) return { nombre: 'Marta Ficticia', si: v.uid === h.dueno || h.autorizados.has(v.uid!) };
    return { nombre: 'Persona Ficticia' };
  },
}));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: async () => undefined }));
vi.mock('../src/modulos/medicos/acceso', () => ({
  esMio: async (q: { uid: number }) => q.uid === h.dueno,
  exigirVer: async () => undefined,
  exigir: (ok: boolean, m: string) => { if (!ok) throw Object.assign(new Error(m), { status: 403 }); },
}));

const { autorizar, desautorizar, exigirFirma } = await import('../src/modulos/medicos/autorizados');
const q = (uid: number, rol = 'editor') => ({ uid, claims: { rol, permisos: { puede_editar_medicos: true } } }) as unknown as Parameters<typeof autorizar>[0];
const p = {} as Parameters<typeof autorizar>[3];

describe('emitir a nombre de un médico', () => {
  beforeEach(() => { h.autorizados.clear(); h.escrito = []; });
  it('el propio médico y el superadministrador emiten; los demás reciben 403 con qué hacer', async () => {
    await expect(exigirFirma(q(7), 9001)).resolves.toBeUndefined();
    await expect(exigirFirma(q(1, 'superadmin'), 9001)).resolves.toBeUndefined();
    await expect(exigirFirma(q(8), 9001)).rejects.toMatchObject({ status: 403, codigo: 'firma_no_autorizada', message: expect.stringContaining('Marta Ficticia') });
  });
  it('autorizar deja emitir y quitar la autorización lo vuelve a frenar', async () => {
    await autorizar(q(7), 9001, 8, p);
    await expect(exigirFirma(q(8), 9001)).resolves.toBeUndefined();
    await desautorizar(q(7), 9001, 8, p);
    await expect(exigirFirma(q(8), 9001)).rejects.toMatchObject({ status: 403 });
    await expect(desautorizar(q(7), 9001, 8, p)).rejects.toMatchObject({ status: 404 });
  });
  it('nadie se autoriza a sí mismo, ni con «Editar médicos»', async () => {
    await expect(autorizar(q(8), 9001, 8, p)).rejects.toMatchObject({ status: 403 });
    expect(h.escrito).toEqual([]);
  });
  // Un camino nuevo que emita sin la regla pone esto en rojo: se agrega aquí y se le pone la revisión
  it.each([['certificados/escribir.ts', 4], ['certificados/emision.ts', 2], ['docmed/escribir.ts', 3], ['evaluaciones/guardar.ts', 1], ['notas/guardar.ts', 1],
    ['pacs/informe/guardar.ts', 1], ['pacs/informe/adenda.ts', 1], ['historia/consulta-escribir.ts', 1]])('%s revisa quién emite', (f, n) => {
    expect(readFileSync(new URL(`../src/modulos/${f}`, import.meta.url), 'utf8').match(/await exigirFirma\(/g)).toHaveLength(n);
  });
});
