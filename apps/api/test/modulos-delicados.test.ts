/** Módulos delicados y plazo de 7 días (Carlos, 1-ene-2027). Datos ficticios, sin base. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MODULOS_DELICADOS, delicadoDeApi, delicadoDeWeb } from '@ecovita/shared';

const s = vi.hoisted(() => ({ fila: {} as Record<string, unknown>, politica: 'administradores' }));
vi.mock('../src/lib/pg', () => ({ sel: vi.fn(async () => []), uno: vi.fn(async () => s.fila), ej: vi.fn(async () => 1), tx: vi.fn() }));
vi.mock('@/lib/pg', () => ({ sel: vi.fn(async () => []) }));
vi.mock('../src/lib/auth/jwt', () => ({ verificarAccess: vi.fn(async () => ({ sub: '42', fam: '00000000-0000-4000-8000-000000000001', rol: 'contador' })) }));
vi.mock('../src/lib/auth/estado', () => ({ estadoSesion: vi.fn(async () => ({ activo: true, famViva: true, rol: 'contador', permisos: ['puede_ver_contabilidad'] })) }));
vi.mock('../src/lib/alerta', () => ({ anotarLenta: vi.fn(), avisarError: vi.fn() }));
vi.mock('../src/modulos/acceso/politica', async (o) => ({ ...(await o<object>()), politica: vi.fn(async () => ({ dosFaObligatorio: s.politica })) }));
const { conAuth } = await import('../src/lib/auth/guard');
const { estadoDosPasos } = await import('../src/modulos/acceso/delicados');

const AHORA = Date.parse('2027-01-10T12:00:00Z'), dia = (n: number) => new Date(AHORA + n * 86400_000);
const u = (x: object) => ({ rol: 'contador', dosfa: false, plazo: dia(-1), puesto: null, entro: null, ...x });
const pol = (v: string) => ({ dosFaObligatorio: v }) as never;

describe('la lista', () => {
  it('cubre finanzas, usuarios y base de datos, y deja fuera el mostrador y la consulta', () => {
    for (const r of ['/contabilidad', '/tesoreria/conciliacion/3', '/compras', '/nomina', '/reportes', '/gestionar-usuarios', '/perfil/7', '/base-datos', '/configuracion/seguridad']) expect(delicadoDeWeb(r), r).toBeTruthy();
    for (const r of ['/', '/perfil', '/ventas', '/ventas/caja', '/agenda', '/pacientes', '/pacientes/3', '/gasto-express', '/mis-honorarios', '/configuracion/empresa']) expect(delicadoDeWeb(r), r).toBeUndefined();
    for (const r of ['/api/honorarios/reporte', '/api/usuarios', '/api/usuarios/3/permisos', '/api/respaldos/descargar', '/api/configuracion/bitacora_exportar']) expect(delicadoDeApi(r), r).toBeTruthy();
    for (const r of ['/api/mis-honorarios/estimado', '/api/perfil/2fa', '/api/ventas/lista', '/api/ecf/estado', '/api/configuracion/centro', '/api/reportesx']) expect(delicadoDeApi(r), r).toBeUndefined();
    expect(MODULOS_DELICADOS).toHaveLength(9);
  });
});

describe('estado de la sesión', () => {
  it('avisa durante el plazo y lo pide después; al entrar solo a los administradores', () => {
    expect(estadoDosPasos(u({ plazo: dia(6.2) }), pol('administradores'), AHORA)).toEqual({ estado: 'plazo', dias: 7, alEntrar: false });
    expect(estadoDosPasos(u({ plazo: dia(0.1), rol: 'admin' }), pol('administradores'), AHORA)).toEqual({ estado: 'plazo', dias: 1, alEntrar: true });
    expect(estadoDosPasos(u({}), pol('administradores'), AHORA)).toEqual({ estado: 'activar', alEntrar: false });
    expect(estadoDosPasos(u({ rol: 'superadmin' }), pol('administradores'), AHORA)).toEqual({ estado: 'activar', alEntrar: true });
  });
  it('a quien ya estaba dentro cuando venció no se le saca de lo que hace', () => {
    expect(estadoDosPasos(u({ rol: 'admin', entro: dia(-1.1) }), pol('administradores'), AHORA).alEntrar).toBe(false);
    expect(estadoDosPasos(u({ rol: 'admin', entro: dia(-0.5) }), pol('administradores'), AHORA).alEntrar).toBe(true);
  });
  it('con los dos pasos activos pide el código si esta sesión no lo puso o hace más de 12 horas', () => {
    expect(estadoDosPasos(u({ dosfa: true }), pol('administradores'), AHORA).estado).toBe('codigo');
    expect(estadoDosPasos(u({ dosfa: true, puesto: dia(-0.4) }), pol('administradores'), AHORA).estado).toBe('ok');
    expect(estadoDosPasos(u({ dosfa: true, puesto: dia(-0.6) }), pol('administradores'), AHORA).estado).toBe('codigo');
  });
  it('con «Nadie» no se pide en ninguna parte', () => expect(estadoDosPasos(u({}), pol('ninguno'), AHORA)).toEqual({ estado: 'ok' }));
});

describe('la API lo exige por su cuenta', () => {
  beforeEach(() => { s.politica = 'administradores'; s.fila = { rol: 'contador', dosfa: false, plazo: new Date(Date.now() - 1000), puesto: null, entro: null }; });
  const pedir = async (ruta: string) => {
    const accion = vi.fn(async () => new Response('{}'));
    const r = await conAuth('puede_ver_contabilidad', accion)(new Request(`http://local${ruta}`, { headers: { authorization: 'Bearer x' } }), { params: Promise.resolve({}) });
    return [r.status, ((await r.json()) as { codigo?: string }).codigo, accion.mock.calls.length];
  };
  it('sin activarlos no corre la acción, y fuera de la lista todo sigue igual', async () => {
    expect(await pedir('/api/contabilidad/resumen')).toEqual([403, 'activar_dos_pasos', 0]);
    expect(await pedir('/api/ventas/lista')).toEqual([200, undefined, 1]);
    s.fila.dosfa = true;
    expect(await pedir('/api/contabilidad/resumen')).toEqual([403, 'pedir_codigo', 0]);
    s.fila.puesto = new Date();
    expect(await pedir('/api/contabilidad/resumen')).toEqual([200, undefined, 1]);
  });
});
