/** doc-5a · Plantillas › Correos: permiso por sección, borrador encima de la publicada, publicar y bitácora. Datos ficticios. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { correoDeHoy, defCorreo } from '@ecovita/shared';

const db = vi.hoisted(() => ({ filas: [] as Record<string, unknown>[], sqls: [] as string[], logs: [] as string[] }));
vi.mock('@/lib/pg', () => ({
  uno: vi.fn(async (s: string) => { db.sqls.push(s); return s.startsWith('INSERT') ? { id: 9 } : null; }),
  sel: vi.fn(async () => db.filas), ej: vi.fn(async (s: string) => { db.sqls.push(s); return 1; }), tx: vi.fn(async (fn: (c: unknown) => unknown) => fn({})),
}));
vi.mock('@/lib/http', () => ({ HttpError: class extends Error { constructor(public status: number, m: string, public campo?: string) { super(m); } } }));
vi.mock('@/lib/limites', () => ({ permitir: vi.fn(async () => true) }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn(async (_u: number, accion: string) => { db.logs.push(accion); }) }));
vi.mock('../src/modulos/agenda/avisos/canales', () => ({ correo: vi.fn(async () => ({ ok: true })) }));
vi.mock('../src/modulos/correos-motor/hoy', () => ({ correoHoy: vi.fn() }));
vi.mock('../src/modulos/correos-motor/marca', () => ({ marcaCorreo: vi.fn(async () => ({ clinica: 'Clínica de Ejemplo', logo: null, telefono: '', direccion: '' })) }));
const { descartar, guardar, publicar, seccionesPermitidas } = await import('../src/modulos/correos-motor/servicio');

const P = { ip: '127.0.0.1', ua: 'prueba' } as never;
const quien = (permisos: string[], rol = 'usuario') => ({ uid: 1, claims: { permisos, rol } as never });
const soloCert = quien(['puede_editar_certificados']);
const contenido = correoDeHoy(defCorreo('certificado')!, { asunto: 'Su certificado {numero}', cuerpo: 'Hola {paciente}', whatsapp: '', adjunto: true });
const fila = (id: number, version: number, estado: string) => ({ id, clave: 'certificado', version, estado, contenido, actualizado_en: '' });

describe('doc-5a · correos', () => {
  beforeEach(() => { db.filas = []; db.sqls = []; db.logs = []; });

  it('cada sección sigue el permiso de su módulo', async () => {
    expect(seccionesPermitidas(soloCert)).toEqual(['certificados']);
    expect(seccionesPermitidas(quien([], 'superadmin'))).toEqual(['certificados', 'recetas', 'facturas', 'agenda', 'legales', 'pacs', 'evaluaciones', 'portal']);
    await expect(guardar(soloCert, { clave: 'factura', contenido }, P)).rejects.toMatchObject({ status: 403 });
    await expect(guardar(soloCert, { clave: 'otro', contenido }, P)).rejects.toMatchObject({ status: 422 });
  });
  it('rechaza un contenido con HTML', async () => {
    await expect(guardar(soloCert, { clave: 'certificado', contenido: { ...contenido, cuerpo: [{ tipo: 'html', v: '<script>' }] } }, P)).rejects.toMatchObject({ status: 422 });
    expect(db.logs).toEqual([]);
  });
  it('el primer guardado crea la versión 1 en borrador; el siguiente la actualiza', async () => {
    await guardar(soloCert, { clave: 'certificado', contenido }, P);
    expect(db.sqls.some((s) => s.startsWith('INSERT INTO documentos.plantillas'))).toBe(true);
    db.filas = [fila(9, 1, 'borrador')];
    await guardar(soloCert, { clave: 'certificado', contenido }, P);
    expect(db.sqls.some((s) => s.startsWith('UPDATE documentos.plantillas SET contenido'))).toBe(true);
    expect(db.logs).toEqual(['crear_plantilla_correo', 'editar_plantilla_correo']);
  });
  it('con una publicada, guardar crea un borrador encima (versión siguiente)', async () => {
    db.filas = [fila(4, 2, 'publicada')];
    await guardar(soloCert, { clave: 'certificado', contenido }, P);
    expect(db.sqls.some((s) => s.startsWith('INSERT INTO documentos.plantillas'))).toBe(true);
  });
  it('publicar pide un borrador y baja la publicada anterior', async () => {
    db.filas = [fila(4, 2, 'publicada')];
    await expect(publicar(soloCert, { clave: 'certificado' }, P)).rejects.toMatchObject({ status: 409 });
    db.filas = [fila(9, 3, 'borrador'), fila(4, 2, 'publicada')];
    const r = await publicar(soloCert, { clave: 'certificado' }, P);
    expect(r.ok).toBe(true);
    expect(db.sqls.filter((s) => s.includes("SET estado = 'borrador'")).length).toBe(1);
    expect(db.logs).toEqual(['publicar_plantilla_correo']);
  });
  it('descartar borra (suave) solo el borrador', async () => {
    db.filas = [fila(9, 3, 'borrador'), fila(4, 2, 'publicada')];
    await descartar(soloCert, { clave: 'certificado' }, P);
    expect(db.sqls.some((s) => s.includes('deleted_at = now()'))).toBe(true);
    expect(db.logs).toEqual(['descartar_plantilla_correo']);
  });
});
