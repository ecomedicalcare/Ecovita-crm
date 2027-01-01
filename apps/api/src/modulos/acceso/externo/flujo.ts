import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { SignJWT, createRemoteJWKSet, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { env } from '@/lib/env';
import { cookieSegura } from '@/lib/auth/sesion';
import { ej } from '@/lib/pg';
import { config, identidadDe, type Identidad, type Proveedor } from './proveedores';

/**
 * acc-2/acc-3 · El viaje de ida y vuelta: Ecognia manda a la persona a Google o Microsoft con `state`, `nonce` y PKCE;
 * al volver se canjea el código (servidor a servidor, con el secreto) y se verifica la firma del id_token. Lo que hay
 * que recordar entre la ida y la vuelta va en una cookie firmada, httpOnly, de 10 minutos y de un solo uso.
 */
const COOKIE = 'eco_oidc';
const VIGENCIA_S = 600;
const clave = () => new TextEncoder().encode(`${env().JWT_ACCESS_SECRET}:oidc`);
const b64 = (b: Buffer) => b.toString('base64url');
const jwks = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

export const urlVuelta = (p: Proveedor, req: Request) => {
  const base = env().APP_URL || new URL(req.url).origin;
  return `${base.replace(/\/$/, '')}/api/auth/${p}/callback`;
};

/** res-2: permiso mínimo para la copia en OneDrive. Ecognia solo ve su propia carpeta (Aplicaciones/Ecognia), nada más. */
export const PERMISO_ONEDRIVE = 'Files.ReadWrite.AppFolder';

/** Ida: arma la dirección del proveedor y deja la cookie. `uid` = vincular a la cuenta con sesión (desde Mi perfil). */
export async function iniciar(p: Proveedor, req: Request, uid = 0, onedrive = false): Promise<string | null> {
  const c = config(p);
  if (!c) return null;
  // «od.» solo sirve para elegir la pantalla de vuelta si la cookie ya venció: no da ningún permiso
  const estado = (onedrive ? 'od.' : '') + b64(randomBytes(24));
  const nonce = b64(randomBytes(24));
  const verificador = b64(randomBytes(32));
  const token = await new SignJWT({ p, estado, nonce, verificador, uid, onedrive })
    .setProtectedHeader({ alg: 'HS256' })
    .setJti(randomUUID())
    .setExpirationTime(Math.floor(Date.now() / 1000) + VIGENCIA_S)
    .sign(clave());
  // Lax: tiene que viajar en la vuelta, que llega desde el sitio del proveedor
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: await cookieSegura(), sameSite: 'lax', path: `/api/auth/${p}`, maxAge: VIGENCIA_S });
  const u = new URL(c.autorizar);
  u.search = new URLSearchParams({
    client_id: c.clienteId,
    response_type: 'code',
    redirect_uri: urlVuelta(p, req),
    scope: onedrive ? `${c.alcance} offline_access https://graph.microsoft.com/${PERMISO_ONEDRIVE}` : c.alcance,
    state: estado,
    nonce,
    code_challenge: b64(createHash('sha256').update(verificador).digest()),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  return u.toString();
}

type Motivo = 'cancelado' | 'vencido' | 'fallo' | 'permiso';
/** Lo que hace falta para conectar OneDrive; solo viene cuando la ida fue para eso. */
export interface Permiso { cuenta: string; alcance: string; refresco: string }
export type Vuelta = { ok: true; identidad: Identidad; uid: number; permiso?: Permiso } | { ok: false; motivo: Motivo; uid?: number; onedrive?: boolean };

/** Vuelta: comprueba el estado, canjea el código y verifica el id_token. Gasta la cookie pase lo que pase. */
export async function completar(p: Proveedor, req: Request): Promise<Vuelta> {
  const q = new URL(req.url).searchParams;
  const jar = await cookies();
  const guardado = jar.get(COOKIE)?.value ?? '';
  jar.delete({ name: COOKIE, path: `/api/auth/${p}` });
  const c = config(p);
  if (!c) return { ok: false, motivo: 'fallo' };
  let s;
  try {
    s = (await jwtVerify(guardado, clave(), { algorithms: ['HS256'] })).payload as Record<string, unknown>;
  } catch {
    return { ok: false, motivo: 'vencido', onedrive: !!q.get('state')?.startsWith('od.') };
  }
  const uid = Number(s.uid) || 0, onedrive = s.onedrive === true;
  const mal = (motivo: Motivo) => ({ ok: false as const, motivo, uid, onedrive });
  // AADSTS65001/90094/90095: la organización exige que un administrador apruebe el permiso
  if (q.get('error')) return mal(onedrive && /AADSTS(65001|90094|90095)/.test(q.get('error_description') ?? '') ? 'permiso' : 'cancelado');
  if (s.p !== p || typeof s.estado !== 'string' || s.estado !== q.get('state') || !q.get('code')) return mal('vencido');
  // Un solo uso: la misma cookie no sirve dos veces aunque alguien la copie
  const n = await ej('INSERT INTO seguridad.tokens_gastados (jti, vence_en) VALUES (:j, to_timestamp(:v)) ON CONFLICT (jti) DO NOTHING', {
    j: String(s.jti),
    v: Number(s.exp),
  });
  if (n !== 1) return mal('vencido');
  try {
    const r = await fetch(c.token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: String(q.get('code')),
        redirect_uri: urlVuelta(p, req),
        client_id: c.clienteId,
        client_secret: c.secreto,
        code_verifier: String(s.verificador),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const t = (await r.json()) as { id_token?: string; refresh_token?: string; scope?: string };
    if (!r.ok || !t.id_token) return mal('fallo');
    if (!jwks.has(c.claves)) jwks.set(c.claves, createRemoteJWKSet(new URL(c.claves)));
    const { payload } = await jwtVerify(t.id_token, jwks.get(c.claves)!, { audience: c.clienteId, algorithms: ['RS256'], clockTolerance: 60 });
    if (payload.nonce !== s.nonce) return mal('fallo');
    const identidad = identidadDe(p, payload);
    if (!identidad) return mal('fallo');
    if (!onedrive) return { ok: true, identidad, uid };
    const cuenta = [payload.email, payload.preferred_username, payload.name].find((x) => typeof x === 'string' && x) as string | undefined;
    return { ok: true, identidad, uid, permiso: { cuenta: (cuenta ?? 'Cuenta de Microsoft').slice(0, 160), alcance: t.scope ?? '', refresco: t.refresh_token ?? '' } };
  } catch {
    return mal('fallo');
  }
}
