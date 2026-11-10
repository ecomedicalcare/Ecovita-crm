import { createHash, randomBytes } from 'node:crypto';
import { QueryTypes } from 'sequelize';
import { sequelize } from '@/lib/db';
import { env } from '@/lib/env';
import { politica } from './politica';
import type { Peticion } from './registro';

/**
 * Dispositivo de confianza = guardarDispositivoDeConfianza() / dispositivoEsDeConfianza() de auth.php: misma tabla
 * dispositivos_confianza (se guarda solo el hash del token) y misma cookie «ecomed_trusted_device» = base64(uid:token),
 * httpOnly, Lax, por los días de la política (0 = apagado). La cookie es de este dominio: el CRM tiene la suya.
 */
export const COOKIE_CONFIANZA = 'ecomed_trusted_device';

function leerCookie(req: Request, nombre: string): string | null {
  const c = req.headers.get('cookie') ?? '';
  for (const parte of c.split(';')) {
    const [k, ...v] = parte.trim().split('=');
    if (k === nombre) return decodeURIComponent(v.join('='));
  }
  return null;
}

export async function esDeConfianza(req: Request, uid: number): Promise<boolean> {
  if ((await politica()).confianzaDias <= 0) return false;
  const valor = leerCookie(req, COOKIE_CONFIANZA);
  if (!valor) return false;
  let decodificado = '';
  try {
    decodificado = Buffer.from(valor, 'base64').toString('utf8');
  } catch {
    return false;
  }
  const i = decodificado.indexOf(':');
  if (i < 0) return false;
  const cUid = Number(decodificado.slice(0, i));
  const token = decodificado.slice(i + 1);
  if (cUid !== uid || !/^[a-f0-9]{64}$/.test(token)) return false;
  try {
    const [f] = await sequelize().query<{ id: number }>(
      'SELECT id FROM dispositivos_confianza WHERE admin_user_id = :uid AND token_hash = :hash AND expires_at > NOW() LIMIT 1',
      { type: QueryTypes.SELECT, replacements: { uid, hash: createHash('sha256').update(token).digest('hex') } },
    );
    return !!f;
  } catch {
    return false;
  }
}

/** Guarda el dispositivo y devuelve el encabezado Set-Cookie (o null si la política lo tiene apagado). */
export async function guardarConfianza(uid: number, p: Peticion): Promise<string | null> {
  const dias = (await politica()).confianzaDias;
  if (dias <= 0) return null;
  const token = randomBytes(32).toString('hex');
  await sequelize().query(
    'INSERT INTO dispositivos_confianza (admin_user_id, token_hash, device_name, ip_address, expires_at) VALUES (:uid, :hash, :device, :ip, DATE_ADD(NOW(), INTERVAL :dias DAY))',
    { replacements: { uid, hash: createHash('sha256').update(token).digest('hex'), device: (p.ua || 'Navegador').slice(0, 255), ip: p.ip, dias } },
  );
  const valor = Buffer.from(`${uid}:${token}`).toString('base64');
  const seguro = env().COOKIE_SECURE ? '; Secure' : '';
  return `${COOKIE_CONFIANZA}=${encodeURIComponent(valor)}; Max-Age=${86400 * dias}; Path=/; HttpOnly; SameSite=Lax${seguro}`;
}
