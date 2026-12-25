import { randomBytes, randomInt } from 'node:crypto';
import { HttpError } from '@/lib/http';
import { permitir } from '@/lib/limites';
import { tx, uno } from '@/lib/pg';
import type { Peticion } from '../../acceso/registro';
import { registrarLog } from '../../perfil/registro';
import { err, exigir, log, puede, texto, type Entrada, type Quien } from '../comun';
import { hashClave } from './clave';

/**
 * pacs-d3 (Carlos 22-dic-2026, como su otro sistema): vincular el mini PC con un código que vale 10 minutos y una sola
 * vez, en vez de copiar la clave larga. El instalador pide el código; el puente lo canjea (POST /api/pacs/puente/vincular)
 * por su clave, que solo él guarda. Ecognia guarda el hash del código y el de la clave.
 */
const LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I/L, que se confunden al dictarlo
const normal = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '');

export async function crearCodigo(q: Quien, i: Entrada, p: Peticion) {
  exigir(puede(q, 'puede_cfg_pacs'), 'No tienes permiso para vincular el puente PACS.');
  const nombre = texto(i.nombre, 60) || 'Clínica principal';
  const crudo = Array.from({ length: 8 }, () => LETRAS[randomInt(LETRAS.length)]).join('');
  const r = (await uno<{ vence: string }>(`INSERT INTO pacs.puente_codigos (codigo_hash, nombre, vence_en, creado_por)
    VALUES (:h, :n, now() + interval '10 minutes', :u) RETURNING vence_en::text AS vence`, { h: hashClave(crudo), n: nombre, u: q.uid }))!;
  await log(q, 'pacs_puente_codigo', `Generó un código para vincular el puente PACS «${nombre}» (vale 10 minutos)`, p);
  return { codigo: `${crudo.slice(0, 4)}-${crudo.slice(4)}`, vence: r.vence, msg: 'Código listo: escríbelo en el instalador del mini PC antes de 10 minutos.' };
}

/** El puente canjea el código por su clave (una sola vez). Pública: la protege el código, el tiempo y el límite por IP. */
export async function canjearCodigo(codigo: unknown, version: unknown, p: Peticion) {
  if (!(await permitir(`pacs-puente-vincular:${p.ip}`, 10, 600))) throw new HttpError(429, 'Demasiados intentos: espera 10 minutos.', 'limite');
  const c = normal(String(codigo ?? ''));
  if (c.length !== 8) throw err('El código tiene 8 letras y números (por ejemplo K7Q2-M9XD).', 400, 'codigo');
  const clave = `ecp_${randomBytes(32).toString('base64url')}`;
  const r = await tx(async (cx) => {
    const k = await uno<{ id: number; nombre: string; creado_por: number | null }>(`UPDATE pacs.puente_codigos SET usado_en = now()
      WHERE codigo_hash = :h AND usado_en IS NULL AND vence_en > now() RETURNING id::int, nombre, creado_por::int AS creado_por`, { h: hashClave(c) }, cx);
    if (!k) return null;
    const pu = (await uno<{ id: number; vence_el: string }>(`INSERT INTO pacs.puentes (nombre, token_hash, vence_el, creado_por, version, ultima_ip)
      VALUES (:n, :t, (current_date + interval '12 months')::date, :u, :v, :ip) RETURNING id::int, vence_el::text`,
    { n: k.nombre, t: hashClave(clave), u: k.creado_por, v: texto(version, 40) || null, ip: p.ip }, cx))!;
    await uno('UPDATE pacs.puente_codigos SET puente_id = :pu WHERE id = :id RETURNING id', { pu: pu.id, id: k.id }, cx);
    return { ...pu, nombre: k.nombre };
  });
  if (!r) {
    await registrarLog(0, 'pacs_puente_rechazado', 'pacs', `Código de vinculación del puente PACS no válido o vencido desde ${p.ip}`, p);
    throw new HttpError(401, 'El código no es válido, ya se usó o pasaron los 10 minutos. Genera otro en Ecognia.', 'codigo');
  }
  await registrarLog(0, 'pacs_puente_vinculado', 'pacs', `Se vinculó el puente PACS «${r.nombre}» con un código desde ${p.ip}`, p, { referencia: r.id });
  return { clave, nombre: r.nombre, vence_el: r.vence_el };
}
