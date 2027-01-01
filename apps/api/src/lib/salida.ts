import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

/**
 * N3-12 y N8-04 (auditoría de seguridad) · Llamadas del servidor a una dirección que sale de Configuración. Si se conoce
 * de quién es, solo se acepta su dominio; si no (el proveedor de e-CF), cualquiera pública por https, nunca una de la red
 * interna. Las redirecciones no se siguen, salvo que se pidan, y entonces cada salto pasa por lo mismo.
 * SALIDA_LOCAL=1 deja llamar a 127.0.0.1: solo la ponen las pruebas, para su simulador.
 */
const internas = new BlockList();
for (const [r, n] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]] as const) internas.addSubnet(r, n, 'ipv4');
for (const [r, n] of [['::', 127], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['64:ff9b::', 96]] as const) internas.addSubnet(r, n, 'ipv6');

export const esInterna = (ip: string) => isIP(ip) === 0 || internas.check(ip, isIP(ip) === 6 ? 'ipv6' : 'ipv4');
const delDominio = (host: string, d: string) => host === d || host.endsWith(`.${d}`);

export async function exigirDestino(url: string | URL, dominios?: readonly string[]): Promise<URL> {
  let u: URL;
  try { u = new URL(url); } catch { throw new Error('La dirección no es válida.'); }
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (process.env.SALIDA_LOCAL === '1' && (host === '127.0.0.1' || host === 'localhost')) return u;
  if (u.protocol !== 'https:' || u.username || u.password) throw new Error('La dirección tiene que empezar con https://.');
  if (dominios) {
    if (!dominios.some((d) => delDominio(host, d))) throw new Error(`La dirección tiene que ser de ${dominios.join(' o ')}.`);
    return u;
  }
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map((x) => x.address);
  if (!ips.length || ips.some(esInterna)) throw new Error('La dirección no puede ser de la red interna.');
  return u;
}

export async function salir(url: string | URL, init: RequestInit = {}, o: { dominios?: readonly string[]; saltos?: number } = {}): Promise<Response> {
  let u = await exigirDestino(url, o.dominios);
  for (let quedan = o.saltos ?? 0; ; quedan--) {
    const r = await fetch(u, { ...init, redirect: 'manual' });
    const a = r.status >= 300 && r.status < 400 ? r.headers.get('location') : null;
    if (!a) return r;
    await r.body?.cancel().catch(() => undefined);
    if (quedan <= 0) throw new Error('La dirección respondió con una redirección.');
    u = await exigirDestino(new URL(a, u), o.dominios);
  }
}
