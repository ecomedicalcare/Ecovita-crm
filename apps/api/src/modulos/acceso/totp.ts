import { createHmac, timingSafeEqual } from 'node:crypto';
import { QueryTypes } from 'sequelize';
import { sequelize } from '@/lib/db';
import { verificarPassword } from '@/lib/auth/password';

/**
 * Verificación en dos pasos = class TOTP (includes/totp.php) + seg_totp_verificar() de auth_seguridad.php:
 * códigos de 6 dígitos cada 30 s (HMAC-SHA1, secreto en base32), ventana de ±1 paso, y un código (o uno anterior)
 * no se acepta dos veces (admin_users.two_factor_ultimo_paso). Códigos de respaldo «XXXX-XXXX» guardados como hashes
 * bcrypt en JSON: cada uno sirve una vez.
 */
const ALFABETO = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Decode(b32: string): Buffer {
  const limpio = b32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (const c of limpio) bits += ALFABETO.indexOf(c).toString(2).padStart(5, '0');
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(Number.parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function codigoTotp(secreto: string, paso: number): string {
  const contador = Buffer.alloc(8);
  contador.writeUInt32BE(Math.floor(paso / 2 ** 32), 0);
  contador.writeUInt32BE(paso >>> 0, 4);
  const hash = createHmac('sha1', base32Decode(secreto)).update(contador).digest();
  const o = hash[19]! & 0xf;
  const n = (((hash[o]! & 0x7f) << 24) | ((hash[o + 1]! & 0xff) << 16) | ((hash[o + 2]! & 0xff) << 8) | (hash[o + 3]! & 0xff)) % 1_000_000;
  return String(n).padStart(6, '0');
}

const iguales = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

async function tieneColumnaUltimoPaso(): Promise<boolean> {
  try {
    const f = await sequelize().query("SHOW COLUMNS FROM admin_users LIKE 'two_factor_ultimo_paso'", { type: QueryTypes.SELECT });
    return f.length > 0;
  } catch {
    return false;
  }
}

/** seg_totp_verificar: valida y «gasta» el código. */
export async function verificarTotp(uid: number, secreto: string, codigoCrudo: string): Promise<boolean> {
  const codigo = codigoCrudo.replace(/\D/g, '');
  if (!secreto || codigo.length !== 6) return false;
  const actual = Math.floor(Date.now() / 1000 / 30);
  const conColumna = await tieneColumnaUltimoPaso();
  let ultimo: number | null = null;
  if (conColumna) {
    const [f] = await sequelize().query<{ p: number | null }>('SELECT two_factor_ultimo_paso AS p FROM admin_users WHERE id = :uid', {
      type: QueryTypes.SELECT,
      replacements: { uid },
    });
    ultimo = f?.p ?? null;
  }
  for (const off of [0, -1, 1]) {
    const paso = actual + off;
    if (!iguales(codigoTotp(secreto, paso), codigo)) continue;
    if (ultimo !== null && paso <= ultimo) return false; // ya usado
    if (conColumna) await sequelize().query('UPDATE admin_users SET two_factor_ultimo_paso = :paso WHERE id = :uid', { replacements: { paso, uid } });
    return true;
  }
  return false;
}

/** TOTP::verificarCodigoRespaldo: si coincide, devuelve el JSON de los hashes que quedan; si no, null. */
export async function verificarRespaldo(codigo: string, hashesJson: string): Promise<string | null> {
  let hashes: string[] = [];
  try {
    hashes = (JSON.parse(hashesJson) as string[]) || [];
  } catch {
    return null;
  }
  const c = codigo.trim().toUpperCase();
  for (let i = 0; i < hashes.length; i++) {
    if (await verificarPassword(c, hashes[i]!)) return JSON.stringify(hashes.filter((_, k) => k !== i));
  }
  return null;
}
