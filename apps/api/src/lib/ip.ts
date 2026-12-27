import { isIP } from 'node:net';

/**
 * SEG-L-001 (auditoría 27-dic-2026): la IP del visitante sale de X-Forwarded-For, y lo que va a la izquierda lo puede
 * escribir el propio visitante para evadir el freno por red o ensuciar la bitácora. En SmarterASP iisnode
 * (enableXFF="true") AGREGA al final la IP real de la conexión. Se recorre la lista desde la derecha, saltando solo los
 * proxies de confianza (PROXIES_CONFIANZA: IP o rangos IPv4 /n, por ejemplo los de Cloudflare si algún día va delante),
 * y se toma la primera IP válida que no sea de ellos. Valores que no son una IP se descartan.
 */
function aNumero(ip: string): number | null {
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return ((p[0]! << 24) | (p[1]! << 16) | (p[2]! << 8) | p[3]!) >>> 0;
}

function enRango(ip: string, regla: string): boolean {
  const [base, bits] = regla.split('/');
  if (bits === undefined) return ip.toLowerCase() === base!.toLowerCase();
  const a = aNumero(ip), b = aNumero(base!), n = Number(bits);
  if (a === null || b === null || !Number.isInteger(n) || n < 0 || n > 32) return false;
  const mascara = n === 0 ? 0 : (~0 << (32 - n)) >>> 0;
  return (a & mascara) === (b & mascara);
}

/** Quita el puerto o el prefijo IPv4-mapeado que a veces trae el valor («1.2.3.4:5678», «::ffff:1.2.3.4»). */
function limpiar(v: string): string {
  let s = v.trim().replace(/^\[|\](:\d+)?$/g, '');
  if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(s)) s = s.slice(0, s.lastIndexOf(':'));
  if (/^::ffff:\d+\.\d+\.\d+\.\d+$/i.test(s)) s = s.slice(7);
  return s;
}

export function ipDeEncabezados(xff: string | null, confianza: readonly string[], respaldo: string | null = null): string | null {
  const lista = (xff ?? '').split(',').map(limpiar).filter(Boolean);
  for (let i = lista.length - 1; i >= 0; i--) {
    const ip = lista[i]!;
    if (!isIP(ip)) continue;
    if (confianza.some((r) => enRango(ip, r))) continue;
    return ip.slice(0, 45);
  }
  const r = respaldo ? limpiar(respaldo) : '';
  return r && isIP(r) ? r.slice(0, 45) : null;
}

let reglas: string[] | undefined;
export const proxiesConfianza = (): string[] =>
  (reglas ??= (process.env.PROXIES_CONFIANZA ?? '').split(',').map((s) => s.trim()).filter(Boolean));
