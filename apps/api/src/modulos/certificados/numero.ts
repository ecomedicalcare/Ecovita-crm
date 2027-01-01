import { randomInt } from 'node:crypto';
import { sel, uno, type Cliente } from '@/lib/pg';
import { cfgNum, cfgTexto } from '../acceso/config';

/**
 * Numeración de Configuración › Certificados: cert_prefijo, cert_formato_numero
 * ({PREFIJO} {YYYY} {YY} {MM} y un correlativo {NNN…}), cert_numero_inicio. Siguiente = máximo existente + 1 sin choques.
 */
const DEF = '{PREFIJO}-{YYYY}-{NNNNNN}';
export async function prefijo() {
  const p = (await cfgTexto('cert_prefijo', 'CERT')).toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return p ? p.slice(0, 10) : 'CERT';
}
function partes(f: string, pre: string, d = new Date()): [string, string, number] {
  const y = String(d.getFullYear()), m = String(d.getMonth() + 1).padStart(2, '0');
  const t = f.replaceAll('{PREFIJO}', pre).replaceAll('{YYYY}', y).replaceAll('{YY}', y.slice(2)).replaceAll('{MM}', m);
  const r = /\{(N{3,8})\}/.exec(t);
  if (!r) return [`${t}-`, '', 6];
  return [t.slice(0, r.index), t.slice(r.index + r[0].length), r[1]!.length];
}
export async function formato() {
  let f = (await cfgTexto('cert_formato_numero', DEF)).trim();
  if (!f || f === '{PREFIJO}-{YYYY}-{NNNNN}') return DEF;
  f = f.replace(/[^A-Za-z0-9\-_/.{}]/g, '');
  if (!/\{N{3,8}\}/.test(f)) f = `${f.replace(/-+$/, '')}-{NNNNNN}`;
  if ((f.match(/\{N{3,8}\}/g) ?? []).length > 1) return DEF;
  if (/\{(?!PREFIJO\}|YYYY\}|YY\}|MM\}|N{3,8}\})[^}]*\}/.test(f)) return DEF;
  const [p, s, pad] = partes(f, 'XXXXXXXXXX');
  return p.length + pad + s.length <= 30 ? f : DEF;
}
export async function siguienteNumero(c?: Cliente) {
  const [p, s, pad] = partes(await formato(), await prefijo());
  const inicio = await cfgNum('cert_numero_inicio', 1, 1, 99_999_999);
  let max = 0;
  for (const r of await sel<{ n: string }>(`SELECT numero_certificado AS n FROM documentos.certificados WHERE numero_certificado LIKE :l`, { l: `${p.replace(/[%_\\]/g, '\\$&')}%${s.replace(/[%_\\]/g, '\\$&')}` }, c)) {
    const medio = r.n.slice(p.length, r.n.length - s.length);
    if (/^\d+$/.test(medio)) max = Math.max(max, Number(medio));
  }
  for (let n = Math.max(max + 1, inicio), v = 0; v < 500; v++, n++) {
    const num = `${p}${String(n).padStart(pad, '0')}${s}`;
    if (!(await uno(`SELECT 1 FROM documentos.certificados WHERE numero_certificado = :n LIMIT 1`, { n: num }, c))) return num;
  }
  return `${p}${String(Math.max(max + 1, inicio)).padStart(pad, '0')}${s}`;
}
/** Código corto de 7 letras (sin 0, O, 1, I, L) y único. */
export async function codigoCorto(c?: Cliente) {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < 10; i++) {
    const k = Array.from({ length: 7 }, () => A[randomInt(A.length)]).join('');
    if (!(await uno(`SELECT 1 FROM documentos.certificados WHERE codigo_corto = :k LIMIT 1`, { k }, c))) return k;
  }
  throw new Error('No se encontró un código corto libre.'); // 10 choques seguidos entre 27 mil millones: algo anda mal
}
