/**
 * Cierre del Consultorio · permisos de cada acción de /api/consultorio con la ruta y `conAuth` reales: mirar pide `puede_ver_consultorio`,
 * y escribir pide además `puede_atender_consultorio` y poder registrar consultas. Sesión y base simuladas, datos FICTICIOS.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const s = vi.hoisted(() => ({ rol: 'editor', permisos: [] as string[], sql: [] as string[] }));
vi.mock('@/lib/pg', () => {
  const nada = (r: unknown) => vi.fn(async (q: string) => { s.sql.push(q); return r; });
  return { sel: nada([]), uno: nada(null), ej: nada(0), tx: vi.fn(), num: vi.fn(async () => 0) };
});
vi.mock('@/lib/http', async () => await import('../src/lib/http'));
vi.mock('../src/lib/alerta', () => ({ anotarLenta: vi.fn(), avisarError: vi.fn() }));
vi.mock('../src/lib/auth/jwt', () => ({ verificarAccess: vi.fn(async () => ({ sub: '42', fam: 'f', rol: s.rol, permisos: s.permisos })) }));
vi.mock('../src/lib/auth/estado', () => ({ estadoSesion: vi.fn(async () => ({ activo: true, famViva: true, rol: s.rol, permisos: s.permisos })) }));
vi.mock('@/lib/auth/guard', async () => await import('../src/lib/auth/guard'));
vi.mock('../src/modulos/acceso/config', () => ({ cfgBool: vi.fn(async () => true), cfg: vi.fn(async () => '') }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: vi.fn() }));
vi.mock('../src/modulos/agenda/comun', () => ({ nombreMedico: () => null, pagada: () => true }));
vi.mock('../src/modulos/agenda/escribir', () => ({ cambiarEstado: vi.fn(), flujo: vi.fn() }));
vi.mock('../src/modulos/historia/buscar', () => ({ consulta: vi.fn() }));
vi.mock('../src/modulos/historia/consulta-escribir', () => ({ consultaGuardar: vi.fn(), consultaEliminar: vi.fn() }));
vi.mock('../src/modulos/historia/escribir', () => ({ crearHc: vi.fn() }));
vi.mock('../src/modulos/historia/expediente', () => ({ expediente: vi.fn() }));
vi.mock('../src/modulos/certificados/leer', () => ({ DESDE_MED: '', SQL_MEDICO: '', pacientes: vi.fn() }));
vi.mock('../src/modulos/certificados/detalle', () => ({ TIPO: {} }));
vi.mock('../src/modulos/docmed/tipos', () => ({ tiposDoc: vi.fn(async () => []) }));
// La ruta importa con «@/»: se le dan los archivos reales
vi.mock('@/lib/cuerpo', async () => await import('../src/lib/cuerpo'));
vi.mock('@/lib/esquema', async () => await import('../src/lib/esquema'));
vi.mock('@/modulos/consultorio/esquemas', async () => await import('../src/modulos/consultorio/esquemas'));
vi.mock('@/modulos/acceso/peticion', async () => await import('../src/modulos/acceso/peticion'));
vi.mock('@/modulos/historia/comun', async () => await import('../src/modulos/historia/comun'));
vi.mock('@/modulos/consultorio/atender', async () => await import('../src/modulos/consultorio/atender'));
vi.mock('@/modulos/consultorio/bandeja', async () => await import('../src/modulos/consultorio/bandeja'));
vi.mock('@/modulos/consultorio/documentos', async () => await import('../src/modulos/consultorio/documentos'));
vi.mock('@/modulos/consultorio/evaluacion', async () => await import('../src/modulos/consultorio/evaluacion'));
vi.mock('../src/modulos/evaluaciones/guardar', () => ({ codigoNuevo: vi.fn() }));
const { GET, POST } = await import('../src/app/api/consultorio/[accion]/route');

const VER = 'puede_ver_consultorio', ATENDER = 'puede_atender_consultorio', CREAR = 'puede_crear_historia_clinica', EDITAR = 'puede_editar_historia_clinica';
const MIRAR = ['bandeja', 'documentos', 'consulta'], ESCRIBIR = ['atender', 'guardar', 'finalizar', 'descartar'];
async function pedir(metodo: 'GET' | 'POST', accion: string, permisos: string[], { token = 'Bearer ficticio', cuerpo = '{"id":5,"cita_id":11}' } = {}) {
  s.permisos = permisos;
  const req = new Request(`http://local/api/consultorio/${accion}?id=5&consulta=5`, { method: metodo, headers: token ? { authorization: token } : {}, ...(metodo === 'POST' && { body: cuerpo }) });
  const r = await (metodo === 'GET' ? GET : POST)(req, { params: Promise.resolve({ accion }) });
  const c = await r.json();
  return { estado: r.status, codigo: c.codigo as string | undefined, cache: r.headers.get('cache-control') };
}
beforeEach(() => { s.rol = 'editor'; s.sql = []; });

const TODAS = [...MIRAR.map((a) => ['GET', a] as const), ...ESCRIBIR.map((a) => ['POST', a] as const)];
it.each(TODAS)('%s %s: sin sesión 401 y sin «ver consultorio» 403, sin tocar la base', async (metodo, a) => {
  expect(await pedir(metodo, a, [VER, ATENDER, CREAR], { token: '' })).toMatchObject({ estado: 401, codigo: 'sin_token' });
  // Atender e historia clínica no abren el consultorio por sí solos
  expect(await pedir(metodo, a, [ATENDER, CREAR, EDITAR, 'puede_ver_historia_clinica', 'puede_ver_citas'])).toMatchObject({ estado: 403, codigo: 'sin_permiso' });
  expect(s.sql).toEqual([]);
});

describe('mirar', () => {
  it('con «ver consultorio» basta: la bandeja responde y lo que no existe es 404, no 403', async () => {
    expect(await pedir('GET', 'bandeja', [VER])).toMatchObject({ estado: 200, cache: 'no-store, private' });
    for (const a of ['documentos', 'consulta']) expect(await pedir('GET', a, [VER]), a).toMatchObject({ estado: 404, codigo: 'no_encontrada' });
  });
});

describe('escribir', () => {
  it.each(ESCRIBIR)('%s pide atender y además poder registrar consultas', async (a) => {
    for (const permisos of [[VER], [VER, CREAR, EDITAR], [VER, ATENDER]]) expect(await pedir('POST', a, permisos), permisos.join()).toMatchObject({ estado: 403, codigo: 'sin_permiso' });
    expect(s.sql.some((q) => /hc_consultas|agenda\.citas/.test(q))).toBe(false);
    // Con el permiso pasa y ya busca la cita o la consulta (que aquí no existe)
    for (const permisos of [[VER, ATENDER, CREAR], [VER, ATENDER, EDITAR]]) expect(await pedir('POST', a, permisos)).toMatchObject({ estado: 404, codigo: 'no_encontrada' });
    s.rol = 'superadmin';
    expect((await pedir('POST', a, [])).estado).toBe(404);
  });
  it('un cuerpo que no es JSON no tumba la ruta', async () => {
    for (const cuerpo of ['', 'null', '{mal']) expect((await pedir('POST', 'guardar', [VER, ATENDER, CREAR], { cuerpo })).estado).toBe(404);
  });
});

it('no se escribe por GET ni se lee por POST, y una acción inventada es 404', async () => {
  const todo = [VER, ATENDER, CREAR, EDITAR];
  for (const a of [...ESCRIBIR, 'borrar']) expect(await pedir('GET', a, todo), a).toMatchObject({ estado: 404, codigo: 'accion' });
  for (const a of [...MIRAR, 'borrar']) expect(await pedir('POST', a, todo), a).toMatchObject({ estado: 404, codigo: 'accion' });
});
