import { env } from '../../../lib/env';

/**
 * acc-2/acc-3 · Proveedores de identidad (OpenID Connect por redirección, sin scripts de terceros en la página).
 * Cada uno dice dónde se pide el código, dónde se canjea, con qué claves se firma el id_token y cómo se lee la persona.
 */
export type Proveedor = 'google' | 'microsoft';
export const PROVEEDORES: Proveedor[] = ['google', 'microsoft'];
export const NOMBRE: Record<Proveedor, string> = { google: 'Google', microsoft: 'Microsoft' };
/** Columna de seguridad.usuarios con el identificador estable de la persona en cada proveedor. */
export const COLUMNA: Record<Proveedor, 'google_id' | 'microsoft_id'> = { google: 'google_id', microsoft: 'microsoft_id' };

export interface Config {
  clienteId: string;
  secreto: string;
  autorizar: string;
  token: string;
  claves: string;
  alcance: string;
}

/** Inquilino de Microsoft: un id (GUID o dominio) = solo la clínica; «organizations»/«common» = cualquiera. */
const tenant = () => env().MICROSOFT_TENANT || 'organizations';
export const tenantPropio = () => !['common', 'organizations', 'consumers'].includes(tenant().toLowerCase());

export function config(p: Proveedor): Config | null {
  const e = env();
  if (p === 'google') {
    if (!e.GOOGLE_CLIENT_ID || !e.GOOGLE_CLIENT_SECRET) return null;
    return {
      clienteId: e.GOOGLE_CLIENT_ID,
      secreto: e.GOOGLE_CLIENT_SECRET,
      autorizar: 'https://accounts.google.com/o/oauth2/v2/auth',
      token: 'https://oauth2.googleapis.com/token',
      claves: 'https://www.googleapis.com/oauth2/v3/certs',
      alcance: 'openid email profile',
    };
  }
  if (!e.MICROSOFT_CLIENT_ID || !e.MICROSOFT_CLIENT_SECRET) return null;
  const base = `https://login.microsoftonline.com/${tenant()}`, servidor = `${e.MICROSOFT_LOGIN_URL}/${tenant()}`;
  return {
    clienteId: e.MICROSOFT_CLIENT_ID,
    secreto: e.MICROSOFT_CLIENT_SECRET,
    autorizar: `${base}/oauth2/v2.0/authorize`,
    token: `${servidor}/oauth2/v2.0/token`,
    claves: `${servidor}/discovery/v2.0/keys`,
    alcance: 'openid email profile',
  };
}

export const configurados = () => Object.fromEntries(PROVEEDORES.map((p) => [p, config(p) !== null])) as Record<Proveedor, boolean>;

/** Quién es, según el id_token ya verificado. `correo` solo viene si el proveedor garantiza que es de esa persona. */
export interface Identidad {
  id: string;
  correo: string | null;
  nombre: string;
}

const MS_PERSONAL = '9188040d-6c67-4c5b-b112-36a304b66dad'; // cuentas personales de Microsoft (outlook.com, hotmail…)
const ISS_GOOGLE = ['https://accounts.google.com', 'accounts.google.com'];

/** Lee y valida lo que importa del id_token (la firma, la audiencia, el vencimiento y el nonce ya se revisaron). Puro. */
export function identidadDe(p: Proveedor, c: Record<string, unknown>, propio = tenantPropio(), tenantCfg = tenant()): Identidad | null {
  const nombre = typeof c.name === 'string' ? c.name.slice(0, 120) : '';
  if (p === 'google') {
    if (!ISS_GOOGLE.includes(String(c.iss)) || typeof c.sub !== 'string' || !c.sub) return null;
    const verificado = c.email_verified === true || c.email_verified === 'true';
    return { id: c.sub, correo: verificado && typeof c.email === 'string' ? c.email.toLowerCase() : null, nombre };
  }
  const tid = typeof c.tid === 'string' ? c.tid : '';
  const oid = typeof c.oid === 'string' ? c.oid : '';
  if (!tid || !oid || c.iss !== `https://login.microsoftonline.com/${tid}/v2.0`) return null;
  if (tid === MS_PERSONAL) return null; // solo cuentas de trabajo (Microsoft 365)
  if (propio && /^[0-9a-f-]{36}$/i.test(tenantCfg) && tid.toLowerCase() !== tenantCfg.toLowerCase()) return null;
  // El correo de Microsoft lo escribe el administrador de cada inquilino: solo se confía en el del inquilino propio
  const crudo = typeof c.email === 'string' ? c.email : typeof c.preferred_username === 'string' ? c.preferred_username : '';
  return { id: `${tid}:${oid}`, correo: propio && crudo.includes('@') ? crudo.toLowerCase() : null, nombre };
}
