/** Auditoría de seguridad de Eco y la recepcionista (27-dic-2026): lo que entra de fuera no tumba ni inunda nada. Sin base ni red. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/env', () => ({ env: () => ({ APP_URL: 'https://clinica.ejemplo' }) }));
vi.mock('@/lib/http', () => ({ resumenError: String, HttpError: class extends Error { constructor(public status: number, m: string, public codigo?: string) { super(m); } } }));
const base = vi.hoisted(() => ({ filas: [] as { id: number; clave: string }[], n: 0, pendiente: true, canal: 'whatsapp' }));
const tarda = vi.hoisted(() => () => new Promise((ok) => { setTimeout(ok, 1); }));
const pgFalso = vi.hoisted(() => () => ({
  sel: vi.fn(async () => []), tx: vi.fn(),
  // La cuenta es la del momento en que se pide; la respuesta tarda
  num: vi.fn(async (sql: string, r: { k?: string }) => { const n = sql.includes('seguridad.limites') ? base.filas.filter((f) => f.clave === r.k).length : 0; await tarda(); return n; }),
  uno: vi.fn(async (sql: string, r: { k?: string }) => {
    await tarda();
    if (sql.includes('INSERT INTO seguridad.limites')) { base.filas.push({ id: ++base.n, clave: r.k! }); return { id: base.n }; }
    return sql.includes('sistema.conversaciones') ? { id: 1, canal: base.canal, contacto: '18095550100', nombre: 'Ana Ficticia', estado: 'auto', pendiente: base.pendiente, avisada: true, contexto: {}, persona_en: null } : { id: 1 };
  }),
  ej: vi.fn(async (sql: string, r: { id?: number; k?: string }) => {
    if (sql.includes('INSERT INTO seguridad.limites')) base.filas.push({ id: ++base.n, clave: r.k! });
    if (sql.includes('DELETE FROM seguridad.limites WHERE id')) base.filas = base.filas.filter((f) => f.id !== r.id);
    return 1;
  }),
}));
vi.mock('@/lib/pg', pgFalso);
vi.mock('../src/lib/pg', pgFalso);
vi.mock('../src/lib/http', () => import('@/lib/http'));
vi.mock('@/lib/claves', () => import('../src/lib/claves'));
vi.mock('@/lib/limites', () => import('../src/lib/limites'));
vi.mock('@/lib/cuerpo', () => import('../src/lib/cuerpo'));
vi.mock('@/modulos/conversaciones/ajustes', () => import('../src/modulos/conversaciones/ajustes'));
vi.mock('@/modulos/conversaciones/atender', () => import('../src/modulos/conversaciones/atender'));
vi.mock('@/modulos/conversaciones/webhook', () => import('../src/modulos/conversaciones/webhook'));
vi.mock('../src/modulos/agenda/web/publico', () => ({ configReserva: vi.fn() }));
vi.mock('../src/modulos/marco/contadores', () => ({ olvidarContadores: vi.fn() }));
vi.mock('../src/modulos/recepcion/responder', () => ({ contestar: vi.fn() }));
vi.mock('../src/modulos/recepcion/mensaje', () => ({ tareaRecepcion: vi.fn() }));
vi.mock('../src/modulos/recepcion/ajustes', () => ({ quienRecibe: vi.fn(async () => 7), citasEnChat: vi.fn(async () => false), iaRecepcion: vi.fn(async () => null) }));
vi.mock('../src/modulos/recepcion/uso', () => ({ anotarUso: vi.fn() }));
vi.mock('../src/modulos/conversaciones/citas', () => ({ atenderCita: vi.fn(), empezarMiCita: vi.fn() }));
vi.mock('../src/modulos/conversaciones/meta', () => ({ enviarA: vi.fn(async () => ({ ok: true, id: 'x' })), nombreInstagram: vi.fn(), nombreMessenger: vi.fn() }));
vi.mock('../src/modulos/conversaciones/ajustes', () => ({ cuentaDe: vi.fn(async () => ({ canal: 'whatsapp', cuenta: '1', token: 't' })), enviadosMes: vi.fn(async () => 0), topeMes: vi.fn(async () => 1000), claveVerificar: vi.fn(async () => 'clave-de-prueba'), secretos: vi.fn(async () => ['s']) }));
const { idDe } = await import('@ecovita/shared');
const { leerObjeto, leerTexto } = await import('../src/lib/cuerpo');
const { permitir } = await import('../src/lib/limites');
const { nombrados } = await vi.importActual<typeof import('../src/lib/pg')>('../src/lib/pg');
const { atender } = await import('../src/modulos/conversaciones/atender');
const { tareaRecepcion } = await import('../src/modulos/recepcion/mensaje');
const { GET, POST } = await import('../src/app/api/publico/meta/route');
beforeEach(() => { base.canal = 'whatsapp'; base.filas = []; base.pendiente = true; vi.mocked(tareaRecepcion).mockClear(); });

/** Un cuerpo que llega por partes y sin decir cuánto mide; cuenta lo que se llegó a leer. */
const porPartes = (partes: number, bytes: number) => {
  const leido = { n: 0 };
  const cuerpo = new ReadableStream({ pull(c) { if (leido.n >= partes) return c.close(); leido.n += 1; c.enqueue(new Uint8Array(bytes).fill(97)); } }, { highWaterMark: 0 });
  return { leido, req: new Request('http://x/', { method: 'POST', body: cuerpo, duplex: 'half' } as RequestInit) };
};
describe('el cuerpo de una petición pública', () => {
  it('se corta al pasarse, aunque no diga cuánto mide', async () => {
    const { req, leido } = porPartes(100, 1000);
    await expect(leerTexto(req, 5000)).rejects.toMatchObject({ status: 413 });
    expect(leido.n).toBeLessThan(10);
  });
  it('lo normal pasa entero y lo que no es un objeto queda vacío', async () => {
    const de = (body: string) => new Request('http://x/', { method: 'POST', body });
    expect(await leerObjeto(de('{"texto":"¿Dónde están?"}'))).toEqual({ texto: '¿Dónde están?' });
    for (const x of ['', 'no', '[1]', 'null', '3']) expect(await leerObjeto(de(x))).toEqual({});
  });
  it('el webhook de Meta también lo corta', async () => { const { req, leido } = porPartes(40, 100_000); expect((await POST(req)).status).toBe(413); expect(leido.n).toBeLessThan(15); });
});
it('la clave de verificación de Meta: solo la buena, y una rara no rompe nada', async () => {
  const pide = (k: string) => GET(new Request(`http://x/?hub.mode=subscribe&hub.challenge=123&hub.verify_token=${encodeURIComponent(k)}`));
  expect((await pide('clave-de-prueba')).status).toBe(200);
  for (const k of ['', 'clave-de-pruebA', 'ñ'.repeat('clave-de-prueba'.length)]) expect((await pide(k)).status).toBe(403);
});
it('un id de fuera es un entero positivo o 0', () => {
  expect([1, '25'].map(idDe)).toEqual([1, 25]);
  expect([0, -1, 1.5, 1e30, '99999999999999999999', 'Infinity', "1' or '1'='1", null, {}, undefined].map(idDe)).toEqual(Array(10).fill(0));
});
it('el carácter nulo no llega a PostgreSQL, ni suelto ni en una lista', () => expect(nombrados('SELECT :a, :b, :c', { a: 'ho\0la', b: ['x\0', 1], c: null })[1]).toEqual(['hola', ['x', 1], null]));
it('muchas peticiones a la vez no pasan del límite', async () => {
  base.n = 0;
  const r = await Promise.all(Array.from({ length: 60 }, () => permitir('p', 5, 60)));
  expect(r.filter(Boolean).length).toBeLessThanOrEqual(5);
  expect(base.n).toBeGreaterThan(0);
  expect(base.filas.length).toBeLessThanOrEqual(5);
  base.filas = [];
  const seguidas: boolean[] = [];
  for (let i = 0; i < 7; i++) seguidas.push(await permitir('s', 5, 60));
  expect(seguidas).toEqual([true, true, true, true, true, false, false]);
});
describe('emergencias repetidas', () => {
  const e = (texto: string) => ({ canal: 'whatsapp' as const, externo: 'e', contacto: '18095550100', meta: null, nombre: 'Ana', texto, boton: null, adjunto: false, en: new Date() });
  it('una tarea y no una por mensaje, pero siempre se le contesta', async () => {
    const { enviarA } = await import('../src/modulos/conversaciones/meta');
    vi.mocked(enviarA).mockClear();
    for (let i = 0; i < 5; i++) await atender(1, e('tengo dolor de pecho'));
    expect(tareaRecepcion).toHaveBeenCalledTimes(1);
    expect(enviarA).toHaveBeenCalledTimes(5);
    await atender(1, e('me quiero morir'));
    expect(tareaRecepcion).toHaveBeenCalledTimes(2);
  });
  it('si la clínica ya la había atendido, la siguiente vuelve a avisar', async () => {
    base.pendiente = false;
    for (let i = 0; i < 2; i++) await atender(1, e('tengo dolor de pecho'));
    expect(tareaRecepcion).toHaveBeenCalledTimes(2);
  });
  it('en una conversación nueva, el 911 sale antes de preguntarle el nombre a Meta', async () => {
    const { enviarA, nombreMessenger } = await import('../src/modulos/conversaciones/meta');
    base.canal = 'messenger'; vi.mocked(enviarA).mockClear();
    await atender(1, { ...e('tengo dolor de pecho'), canal: 'messenger', contacto: '88' }, true);
    expect(vi.mocked(enviarA).mock.invocationCallOrder[0]!).toBeLessThan(vi.mocked(nombreMessenger).mock.invocationCallOrder[0]!);
  });
});
