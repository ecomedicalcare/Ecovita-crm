/** Auditoría de seguridad: N4-12 (confirmar el correo nuevo), N4-13 (tope diario de la IA) y N2-06 (perfil de médico propio). Todo ficticio. */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  u: { id: 7, email: 'viejo@ejemplo.test', nombre: 'Ana Ficticia', usuario: 'ana', password_hash: 'h1' }, otros: 0, sale: true,
  correos: [] as { para: string; url?: string }[], sql: [] as [string, Record<string, unknown>][], hoy: 0, hoyTodos: 0, medico: null as Record<string, unknown> | null, log: [] as string[],
}));
vi.mock('../src/lib/env', () => ({ env: () => ({ JWT_ACCESS_SECRET: 'secreto-ficticio-de-pruebas-123456', APP_URL: 'https://ejemplo.test' }) }));
vi.mock('@/lib/claves', () => import('../src/lib/claves'));
vi.mock('@/lib/http', () => import('../src/lib/http'));
vi.mock('@/lib/limites', () => ({ permitir: async () => true }));
vi.mock('@/lib/auth/estado', () => ({ olvidarEstado: () => undefined }));
vi.mock('@/lib/pg', () => ({
  num: async () => h.otros, sel: async () => [], tx: async (f: (t: unknown) => unknown) => f({}),
  uno: async (s: string) => {
    if (s.includes('FROM seguridad.usuarios WHERE id')) return { ...h.u };
    if (s.includes('AS hoy')) return { mes: 0, hoy: h.hoy, hoy_todos: h.hoyTodos };
    return { id: 5 };
  },
  ej: async (s: string, v: Record<string, unknown>) => {
    h.sql.push([s, v]);
    if (s.includes('SET email = :nuevo')) { if (h.u.email !== v.antes) return 0; h.u.email = String(v.nuevo); }
    return 1;
  },
}));
vi.mock('../src/modulos/acceso/correo', () => ({ urlApp: (r: string) => `https://ejemplo.test/${r}`, enviarCorreo: async (para: string, _n: string, _a: string, _t: string, _p: string[], b?: { url: string }) => { h.correos.push({ para, url: b?.url }); return h.sale; } }));
vi.mock('../src/modulos/acceso/politica', () => ({ politica: async () => ({ avisarCambios: true }) }));
vi.mock('../src/modulos/acceso/registro', () => ({ segLog: async () => undefined }));
vi.mock('../src/modulos/acceso/config', () => ({ cfgNum: async (_: string, d: number) => d, cfgTexto: async (_: string, d: string) => d }));
vi.mock('../src/modulos/perfil/registro', () => ({ registrarLog: async (_u: number, a: string) => void h.log.push(a) }));
vi.mock('../src/modulos/evaluaciones/ia', () => ({ deProveedor: async () => ({ clave: '' }) }));
vi.mock('../src/modulos/pacientes/filtros', () => ({ hayColumna: async () => true, hayTabla: async () => true, uno: async (s: string) => (s.startsWith('SELECT id, activo') ? h.medico : null) }));

const { pedirCambio, datosCambio, confirmarCambio, esCambio } = await import('../src/modulos/perfil/cambioCorreo');
const { apartar } = await import('../src/modulos/ia/uso');
const { crear, alternarActivo } = await import('../src/modulos/medicos/guardar');
const { clasificar } = await import('../src/modulos/avisos/reglas-seguridad');
const p = { ip: '10.0.0.1' } as never;
const enlace = async () => { expect(await pedirCambio(7, 'nuevo@ejemplo.test', p)).toBeNull(); return new URL(h.correos[0]!.url!).searchParams.get('t')!; };
beforeEach(() => { Object.assign(h, { otros: 0, sale: true, correos: [], sql: [], hoy: 0, hoyTodos: 0, medico: null, log: [] }); h.u.email = 'viejo@ejemplo.test'; h.u.password_hash = 'h1'; });

describe('cambiar el correo de la cuenta', () => {
  it('no cambia hasta abrir el enlace, que llega al nuevo; se avisa al anterior y vale una vez', async () => {
    const t = await enlace();
    expect(h.correos.map((c) => c.para)).toEqual(['nuevo@ejemplo.test', 'viejo@ejemplo.test']);
    expect(h.correos[1]!.url).toBeUndefined();
    expect(h.u.email).toBe('viejo@ejemplo.test');
    expect(esCambio(t)).toBe(true);
    expect(await datosCambio(t)).toMatchObject({ email: 'nuevo@ejemplo.test', cambio: true });
    expect(await confirmarCambio(t, p)).toBe(true);
    expect(h.u.email).toBe('nuevo@ejemplo.test');
    expect(await confirmarCambio(t, p)).toBe(false);
  });
  it('deja de valer si cambia la contraseña, si otra cuenta tomó el correo o si se altera', async () => {
    const t = await enlace();
    h.otros = 1;
    expect(await confirmarCambio(t, p)).toBe(false);
    h.otros = 0; h.u.password_hash = 'h2';
    expect(await confirmarCambio(t, p)).toBe(false);
    h.u.password_hash = 'h1';
    expect(await confirmarCambio(`${t.slice(0, -4)}AAAA`, p)).toBe(false);
    expect(h.u.email).toBe('viejo@ejemplo.test');
  });
  it('si el correo no sale, lo dice y no avisa de un cambio que no habrá', async () => {
    h.sale = false;
    expect(await pedirCambio(7, 'nuevo@ejemplo.test', p)).toContain('tu correo no cambió');
    expect(h.correos).toHaveLength(1);
  });
});

describe('tope diario de la IA', () => {
  const x = { uid: 7, modulo: 'eval' as const, proveedor: 'claude', modelo: 'm', costo: 0.01 };
  it('frena por persona o entre todos, antes de llamar', async () => {
    h.hoy = 2; h.hoyTodos = 50;
    await expect(apartar(x, { mes: 10, dia: 2 })).rejects.toMatchObject({ status: 429, codigo: 'ia_tope_dia' });
    await expect(apartar(x, { mes: 10, diaTodos: 50, dice: { dia: async () => 'Lleno.' } })).rejects.toMatchObject({ message: 'Lleno.' });
    await expect(apartar(x, { mes: 10, dia: 3, diaTodos: 51 })).resolves.toBe(5);
  });
});

describe('perfil de médico que cada quien crea para sí', () => {
  const quien = (rol: string, permisos: string[] = []) => ({ uid: 7, claims: { rol, permisos } }) as never;
  const datos = { nombre: 'Ana', apellido: 'Ficticia', sexo: 'F' };
  const permisosDados = () => h.sql.filter(([s]) => s.includes('usuario_permisos')).length;
  it('queda inactivo y sin permisos, y avisa al centro', async () => {
    const r = await crear(quien('editor'), datos, p);
    expect(r.success, JSON.stringify(r)).toBe(true);
    expect(permisosDados()).toBe(0);
    expect(h.log).toEqual(['crear_mi_perfil_medico']);
    expect(clasificar({ accion: h.log[0]!, hora: '10:00', dia: 1 }, '07:00', '20:00')?.titulo).toContain('por activar');
  });
  it('no lo activa su dueño; otra persona sí, y entonces recibe sus permisos', async () => {
    h.medico = { id: 5, activo: 0, nombre: 'Ana', apellido: 'Ficticia', usuario_id: 7 };
    const editor = quien('editor', ['puede_editar_medicos']);
    await expect(alternarActivo(editor, 5, p)).rejects.toMatchObject({ status: 403 });
    h.medico.usuario_id = 8;
    expect((await alternarActivo(editor, 5, p)).success).toBe(true);
    expect(permisosDados()).toBe(2);
  });
});
