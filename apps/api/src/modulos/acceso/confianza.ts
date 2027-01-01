import { createHash, randomBytes } from 'node:crypto';
import { ej, uno } from '@/lib/pg';
import { cookieSegura, nombresCookie, nombresLeer } from '@/lib/auth/galletas';
import { politica } from './politica';
import type { Peticion } from './registro';

/**
 * Dispositivo de confianza = guardarDispositivoDeConfianza / dispositivoEsDeConfianza de auth.php: misma tabla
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
  // Con https lleva «__Host-»: solo este sitio la puede poner (N1-10)
  const valor = nombresLeer(COOKIE_CONFIANZA, await cookieSegura(), '__Host-').map((n) => leerCookie(req, n)).find(Boolean);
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
    const f = await uno<{ id: number }>(
      'SELECT id FROM seguridad.dispositivos_confianza WHERE usuario_id = :uid AND token_hash = :hash AND vence_en > now() LIMIT 1',
      { uid, hash: createHash('sha256').update(token).digest('hex') },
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
  await ej(
    'INSERT INTO seguridad.dispositivos_confianza (usuario_id, token_hash, nombre, ip, vence_en) VALUES (:uid, :hash, :device, :ip, now() + make_interval(days => :dias))',
    { uid, hash: createHash('sha256').update(token).digest('hex'), device: (p.ua || 'Navegador').slice(0, 255), ip: p.ip, dias },
  );
  const valor = Buffer.from(`${uid}:${token}`).toString('base64');
  const seguro = await cookieSegura();
  return `${nombresCookie(COOKIE_CONFIANZA, seguro, '__Host-')[0]}=${encodeURIComponent(valor)}; Max-Age=${86400 * dias}; Path=/; HttpOnly; SameSite=Lax${seguro ? '; Secure' : ''}`;
}
