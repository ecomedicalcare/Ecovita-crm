/** doc-1: plantillas del motor de documentos — validación, versión nueva al editar una publicada y bitácora. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { certificadoEjemplo } from '@ecovita/shared';

const db = vi.hoisted(() => ({ fila: null as Record<string, unknown> | null, sqls: [] as string[], logs: [] as string[] }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (s: string) => { db.sqls.push(s); if (s.includes('max(version)')) return { v: 3 }; if (s.startsWith('INSERT')) return { id: 9 }; return db.fila; }),
  sel: vi.fn(async () => []), ej: vi.fn(async (s: string) => { db.sqls.push(s); return 1; }), tx: vi.fn(async (fn: (c: unknown) => unknown) => fn({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public campo?: string) { super(m); } } }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async (_u: number, accion: string) => { db.logs.push(accion); }) }));
const { guardar, eliminar } = await import('../src/modulos/documentos-motor/servicio');

const P = { ip: '127.0.0.1', ua: 'prueba' } as never;
const base = { tipo: 'certificado', idioma: 'es', nombre: 'Certificado de prueba', contenido: certificadoEjemplo() };
const filaDe = (estado: string) => ({ id: 5, tipo: 'certificado', idioma: 'es', nombre: 'X', version: 2, estado, contenido: certificadoEjemplo(), actualizado_en: '', actualizado_por: null });

describe('doc-1 · plantillas del motor', () => {
  beforeEach(() => { db.fila = null; db.sqls = []; db.logs = []; });

  it('rechaza un contenido con HTML o bloques desconocidos', async () => {
    await expect(guardar({ uid: 1 }, { ...base, contenido: { ...base.contenido, cuerpo: [{ tipo: 'html', v: '<script>' }] } }, P)).rejects.toMatchObject({ status: 422 });
    expect(db.logs).toEqual([]);
  });
  it('una plantilla nueva nace en borrador con la versión siguiente y va a la bitácora', async () => {
    db.fila = filaDe('borrador');
    const r = await guardar({ uid: 1 }, base, P);
    expect(r.msg).toBe('Plantilla creada en borrador.');
    expect(db.sqls.some((s) => s.startsWith('INSERT INTO documentos.plantillas'))).toBe(true);
    expect(db.logs).toEqual(['crear_plantilla_doc']);
  });
  it('editar un borrador lo actualiza; editar una publicada crea otra versión', async () => {
    db.fila = filaDe('borrador');
    await guardar({ uid: 1 }, { ...base, id: 5 }, P);
    expect(db.sqls.some((s) => s.startsWith('UPDATE documentos.plantillas SET nombre'))).toBe(true);
    db.sqls = []; db.fila = filaDe('publicada');
    const r = await guardar({ uid: 1 }, { ...base, id: 5 }, P);
    expect(r.msg).toBe('Se creó una versión nueva en borrador.');
    expect(db.sqls.some((s) => s.startsWith('UPDATE documentos.plantillas SET nombre'))).toBe(false);
  });
  it('no borra la publicada', async () => {
    db.fila = filaDe('publicada');
    await expect(eliminar({ uid: 1 }, { id: 5 }, P)).rejects.toMatchObject({ status: 409 });
  });
});
