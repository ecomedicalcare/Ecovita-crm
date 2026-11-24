import { TIPOS_PROV, k2, type CanalProv } from '@ecovita/shared';
import { env } from '@/lib/env';
import { cfgBool, cfgNum, cfgTexto } from '../acceso/config';

/**
 * Proveedores de cada canal (hub-3): la ranura 1 es la de siempre (Twilio, Wati y el SMTP de Configuraciones, mismas claves
 * del CRM) y las ranuras 2 y 3 son las nuevas (<canal><n>_*). Se devuelven en el orden elegido, solo los que están activos y
 * tienen sus datos; si el cambio automático está apagado, solo el primero.
 */
export interface Prov {
  canal: CanalProv; slot: number; tipo: string; nombre: string; activo: boolean; listo: boolean;
  cuenta: string; clave: string; origen: string; host: string; puerto: number; cifrado: string; plantilla: string; limite: number; periodo: 'dia' | 'mes';
}
const P = (c: CanalProv) => (c === 'whatsapp' ? 'wa' : c);
const nombreDe = (c: CanalProv, tipo: string) => TIPOS_PROV[c].find((t) => t.k === tipo)?.t ?? tipo;

/** ¿Tiene todo lo que pide su tipo? */
function completo(p: Omit<Prov, 'listo'>): boolean {
  const pide = TIPOS_PROV[p.canal].find((t) => t.k === p.tipo)?.campos ?? {};
  return (Object.keys(pide) as (keyof typeof pide)[]).filter((k) => k !== 'plantilla' && k !== 'puerto' && k !== 'cifrado').every((k) => String(p[k] ?? '').trim() !== '');
}

async function ranura1(c: CanalProv): Promise<Omit<Prov, 'listo'>> {
  const base = { canal: c, slot: 1, activo: true, host: '', puerto: 0, cifrado: '', plantilla: '', origen: '',
    limite: await cfgNum(`${P(c)}1_limite`, 0, 0, 10_000_000), periodo: ((await cfgTexto(`${P(c)}1_periodo`, 'dia')) === 'mes' ? 'mes' : 'dia') as 'dia' | 'mes' };
  if (c === 'sms') return { ...base, tipo: 'twilio', nombre: 'Twilio', cuenta: await cfgTexto('twilio_account_sid'), clave: await cfgTexto('twilio_auth_token'), origen: await cfgTexto('twilio_from_number') };
  if (c === 'whatsapp') {
    const crudo = await cfgTexto('whatsapp_phone_number_id');
    return { ...base, tipo: 'wati', nombre: 'Wati', cuenta: (crudo.match(/(\d{4,})/) ?? [])[1] ?? crudo.trim(), clave: (await cfgTexto('whatsapp_api_token')).trim().replace(/^Bearer\s+/i, ''),
      plantilla: (await cfgTexto('whatsapp_template_name')).trim() };
  }
  const e = env(), host = (await cfgTexto('smtp_host', e.MAIL_HOST)) || e.MAIL_HOST, user = (await cfgTexto('smtp_username', e.MAIL_USERNAME)) || e.MAIL_USERNAME;
  return { ...base, tipo: 'smtp', nombre: `SMTP principal${host ? ` (${host})` : ''}`, host, cuenta: user, puerto: await cfgNum('smtp_port', e.MAIL_PORT, 1, 65535),
    cifrado: (await cfgTexto('smtp_encryption', e.MAIL_ENCRYPTION)) || e.MAIL_ENCRYPTION || 'tls', clave: (await cfgTexto('smtp_password', e.MAIL_PASSWORD)) || e.MAIL_PASSWORD,
    origen: (await cfgTexto('smtp_from_email', e.MAIL_FROM_EMAIL || user)) || user };
}

async function ranura(c: CanalProv, n: number): Promise<Omit<Prov, 'listo'>> {
  const t = (k: string, d = '') => cfgTexto(k2(c, n, k), d), tipo = (await t('tipo', TIPOS_PROV[c][0]!.k)) || TIPOS_PROV[c][0]!.k;
  const propio = (await t('nombre')).trim();
  return { canal: c, slot: n, tipo, nombre: propio || `${nombreDe(c, tipo)} (${n})`, activo: await cfgBool(k2(c, n, 'activo'), false),
    cuenta: (await t('cuenta')).trim(), clave: (await t('clave')).trim().replace(/^Bearer\s+/i, ''), origen: (await t('origen')).trim(), host: (await t('host')).trim().replace(/^https?:\/\//, '').replace(/\/+$/, ''),
    puerto: await cfgNum(k2(c, n, 'puerto'), 587, 1, 65535), cifrado: (await t('cifrado', 'tls')) || 'tls', plantilla: (await t('plantilla')).trim(),
    limite: await cfgNum(k2(c, n, 'limite'), 0, 0, 10_000_000), periodo: (await t('periodo', 'dia')) === 'mes' ? 'mes' : 'dia' };
}

/** Las tres ranuras, sin filtrar (para la pantalla). */
export async function todas(c: CanalProv): Promise<Prov[]> {
  const r = [await ranura1(c), await ranura(c, 2), await ranura(c, 3)];
  return r.map((p) => ({ ...p, listo: completo(p) }));
}

export async function ajustesCanal(c: CanalProv) {
  const orden = (await cfgTexto(`${P(c)}_orden`, '1,2,3')).split(',').map(Number).filter((n) => n >= 1 && n <= 3);
  return { respaldo: await cfgBool(`${P(c)}_respaldo`, true), orden: [...new Set([...orden, 1, 2, 3])] };
}

/** Los que se usan para enviar, en orden: activos y con sus datos completos. */
export async function enOrden(c: CanalProv): Promise<{ lista: Prov[]; respaldo: boolean }> {
  const [ps, a] = await Promise.all([todas(c), ajustesCanal(c)]);
  const lista = a.orden.map((n) => ps.find((p) => p.slot === n)!).filter((p) => p.activo && p.listo);
  return { lista: a.respaldo ? lista : lista.slice(0, 1), respaldo: a.respaldo };
}
