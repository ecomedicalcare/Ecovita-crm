/** Auditoría de seguridad (1-ene-2027): claves por uso con rotación (N2-07), salidas (N3-12, N8-04), cuerpo sin peso declarado (N3-09) y permisos negados (N8-01). */
import { createHmac } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';

const UNO = 'a'.repeat(40), DOS = 'b'.repeat(40);
const { e, guardado } = vi.hoisted(() => ({ e: {} as Record<string, string | number>, guardado: [] as Record<string, unknown>[] }));
const ENV = vi.hoisted(() => () => ({ env: () => e }));
vi.mock('@/lib/env', ENV); vi.mock('../src/lib/env', ENV);
vi.mock('@/lib/http', () => import('../src/lib/http'));
vi.mock('@/lib/claves', () => import('../src/lib/claves'));
vi.mock('../src/lib/alerta', () => ({ avisarError: () => undefined }));
vi.mock('../src/lib/pg', () => ({ ej: async (_s: string, r: Record<string, unknown>) => { guardado.push(r); return 1; } }));

const { claveDe } = await import('../src/lib/claves');
const { firmarAccess, firmarPaseImagen, firmarRefresh, verificarAccess, verificarPaseImagen, verificarRefresh } = await import('../src/lib/auth/jwt');
const { idDeToken, tokenCita } = await import('../src/modulos/agenda/web/enlace');
const { esInterna, exigirDestino, salir } = await import('../src/lib/salida');
const { conTope, topeDe } = await import('../src/lib/cuerpo');
const { anotarRechazo } = await import('../src/lib/auth/rechazos');

const poner = (x: Record<string, string>) => {
  for (const k of Object.keys(e)) delete e[k];
  Object.assign(e, { JWT_ACCESS_SECRET: UNO, JWT_REFRESH_SECRET: UNO, JWT_ISSUER: 'x', JWT_ACCESS_TTL: 900, JWT_REFRESH_TTL: 900, JWT_ACCESS_SECRET_ANTERIOR: '',
    JWT_REFRESH_SECRET_ANTERIOR: '', MI_CITA_SECRET: '', MI_CITA_SECRET_ANTERIOR: '', ...x });
};
const rotado = { JWT_ACCESS_SECRET: DOS, JWT_REFRESH_SECRET: DOS };
const conAnterior = { ...rotado, JWT_ACCESS_SECRET_ANTERIOR: UNO, JWT_REFRESH_SECRET_ANTERIOR: UNO };

describe('N2-07 · una clave por uso y cambio sin cortar a nadie', () => {
  it('cada uso tiene su clave y el pase de imágenes no sirve de acceso', async () => {
    poner({});
    expect(claveDe('acceso')).not.toEqual(claveDe('imagenes'));
    const img = await firmarPaseImagen({ sub: '1', rol: 'x', fam: 'f' });
    expect((await verificarPaseImagen(img)).fam).toBe('f');
    await expect(verificarAccess(img)).rejects.toThrow();
  });
  it('al cambiar el secreto, lo firmado antes vale solo mientras esté el anterior', async () => {
    poner({});
    const acceso = await firmarAccess({ sub: '1', rol: 'x' } as never), { token } = await firmarRefresh('1', 'f'), cita = tokenCita(5);
    poner(conAnterior);
    expect((await verificarAccess(acceso)).sub).toBe('1');
    expect((await verificarRefresh(token)).fam).toBe('f');
    expect(idDeToken(cita)).toBe(5);
    poner(rotado);
    await expect(verificarAccess(acceso)).rejects.toThrow();
    await expect(verificarRefresh(token)).rejects.toThrow();
    expect(() => idDeToken(cita)).toThrow();
  });
  it('los enlaces «Mi cita» ya enviados siguen abriendo', () => {
    const viejo = (id: number, k: string) => `${id}-${createHmac('sha256', k).update(`mi-cita:${id}`).digest('hex').slice(0, 32)}`;
    poner({});
    expect(idDeToken(viejo(7, UNO))).toBe(7);
    poner({ MI_CITA_SECRET: DOS });
    expect(idDeToken(viejo(7, DOS))).toBe(7);
    expect(() => idDeToken(viejo(7, UNO))).toThrow();
    expect(() => idDeToken(`8-${viejo(7, DOS).slice(2)}`)).toThrow();
  });
});

describe('N3-12 y N8-04 · a dónde puede llamar el servidor', () => {
  afterEach(() => { delete process.env.SALIDA_LOCAL; });
  it('reconoce las direcciones internas', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1']) expect(esInterna(ip), ip).toBe(true);
    for (const ip of ['8.8.8.8', '2606:4700::1111']) expect(esInterna(ip), ip).toBe(false);
  });
  it('solo https y, si se sabe de quién es, solo su dominio', async () => {
    const d = ['dgii.gov.do'];
    await expect(exigirDestino('https://ecf.dgii.gov.do/x', d)).resolves.toBeInstanceOf(URL);
    for (const u of ['http://dgii.gov.do', 'https://dgii.gov.do.otro.test', 'https://otrodgii.gov.do', 'https://a:b@dgii.gov.do', 'nada']) await expect(exigirDestino(u, d), u).rejects.toThrow();
    for (const u of ['https://169.254.169.254/', 'https://[::1]/', 'https://2130706433/']) await expect(exigirDestino(u), u).rejects.toThrow('red interna');
  });
  it('no sigue una redirección si no se le pide, y revisa cada salto', async () => {
    process.env.SALIDA_LOCAL = '1';
    const s = createServer((q, r) => { if (q.url === '/fin') r.end('ok'); else r.writeHead(302, { location: q.url === '/fuera' ? 'https://10.0.0.1/' : '/fin' }).end(); });
    await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok));
    const b = `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
    try {
      await expect(salir(`${b}/ir`)).rejects.toThrow('redirección');
      expect(await (await salir(`${b}/ir`, {}, { saltos: 1 })).text()).toBe('ok');
      await expect(salir(`${b}/fuera`, {}, { saltos: 1 })).rejects.toThrow('red interna');
    } finally { s.close(); }
  });
});

describe('N3-09 · peticiones que no dicen cuánto pesan', () => {
  const con = (n: number) => new Request('http://x/api/y', { method: 'POST', duplex: 'half', body: new ReadableStream({
    start(c) { for (let i = 0; i < n; i++) c.enqueue(new Uint8Array(1024 * 1024)); c.close(); } }) } as RequestInit);
  it('se corta al pasar el tope y la que cabe llega entera', async () => {
    await expect(conTope(con(16), '/api/y')).rejects.toMatchObject({ status: 413 });
    expect((await (await conTope(con(2), '/api/y')).arrayBuffer()).byteLength).toBe(2 * 1024 * 1024);
    expect(topeDe('/api/pacs/collage')).toBeGreaterThan(topeDe('/api/y'));
  });
  it('la que sí lo dice no se toca', async () => {
    const r = new Request('http://x', { method: 'POST', body: 'a', headers: { 'content-length': '1' } });
    expect(await conTope(r, '/api/y')).toBe(r);
  });
});

describe('N8-01 · permisos negados en la bitácora', () => {
  it('una vez por ruta cada 10 minutos, y avisa si choca con muchas', () => {
    const t = 1_000_000, pedir = (r: string, ahora = t) => anotarRechazo(9, r, 'puede_x', null, 'ua', ahora);
    expect(pedir('GET /a')).toEqual(['permiso_negado']);
    expect(pedir('GET /a')).toEqual([]);
    for (let i = 0; i < 8; i++) pedir(`GET /${i}`);
    expect(pedir('GET /z')).toEqual(['permiso_negado', 'muchos_rechazos']);
    expect(pedir('GET /a', t + 600_000)).toEqual(['permiso_negado']);
    expect(JSON.stringify(guardado)).toContain('sin el permiso puede_x');
  });
});
