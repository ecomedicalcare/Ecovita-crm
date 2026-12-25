import { env } from '@/lib/env';

/**
 * Verificación humana del login = login_captcha_tipo / login_captcha_revisar de login.php (Rondas 21 y 21b):
 * Turnstile si hay sus dos claves; si no, reCAPTCHA; si no, ninguna. La marca vale 2 minutos y una sola vez, debe ser
 * de este sitio y, con Turnstile, de la misma acción (login | registro). Devuelve '' si está bien o el motivo.
 */
export type TipoCaptcha = 'turnstile' | 'recaptcha' | '';
export type MotivoCaptcha = '' | 'falta' | 'vencida' | 'red' | 'invalida';

export function tipoCaptcha(): TipoCaptcha {
  const e = env();
  if (e.TURNSTILE_SITE_KEY && e.TURNSTILE_SECRET_KEY) return 'turnstile';
  return e.RECAPTCHA_SITE_KEY && e.RECAPTCHA_SECRET_KEY ? 'recaptcha' : '';
}

export function claveSitio(): string {
  const t = tipoCaptcha();
  return t === 'turnstile' ? env().TURNSTILE_SITE_KEY : t === 'recaptcha' ? env().RECAPTCHA_SITE_KEY : '';
}

/** Dominio sin puerto ni «www.» (login_host_base). */
const hostBase = (h: string) => h.trim().toLowerCase().replace(/:\d+$/, '').replace(/^www\./, '');

/**
 * `host` puede ser una lista: la reserva pública (lim-3) acepta la marca hecha en Ecognia o en la página web de la clínica
 * (los dominios de WEB_RESERVA_ORIGENES).
 */
export async function revisarCaptcha(token: string, accion: 'login' | 'registro' | 'reserva', ip: string, host: string | string[]): Promise<MotivoCaptcha> {
  const tipo = tipoCaptcha();
  if (tipo === '') return '';
  const t = token.trim();
  if (t === '') return 'falta';
  if (t.length > 4000) return 'invalida';
  const url = tipo === 'turnstile' ? 'https://challenges.cloudflare.com/turnstile/v0/siteverify' : 'https://www.google.com/recaptcha/api/siteverify';
  const secreto = tipo === 'turnstile' ? env().TURNSTILE_SECRET_KEY : env().RECAPTCHA_SECRET_KEY;
  type Respuesta = { success?: boolean; 'error-codes'?: string[]; hostname?: string; action?: string; challenge_ts?: string };
  let json: Respuesta | null = null;
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret: secreto, response: t, remoteip: ip }),
      signal: AbortSignal.timeout(5000), // 5 s en total, como el cURL del CRM
    });
    json = (await r.json()) as Respuesta;
  } catch (e) {
    console.error(`[login] ${tipo} sin respuesta:`, (e as Error).message);
    return 'red';
  }
  if (!json || typeof json !== 'object') return 'red';
  if (!json.success) return (json['error-codes'] ?? []).includes('timeout-or-duplicate') ? 'vencida' : 'invalida';
  const de = hostBase(json.hostname ?? '');
  const aqui = (Array.isArray(host) ? host : [host]).map(hostBase).filter(Boolean);
  if (aqui.length && de && !aqui.includes(de)) return 'invalida';
  if (tipo === 'turnstile' && json.action && json.action !== accion) return 'invalida';
  const ts = json.challenge_ts ? Date.parse(json.challenge_ts) : NaN;
  if (!Number.isNaN(ts) && Date.now() - ts > 125_000) return 'vencida';
  return '';
}

/** Textos del aviso según el motivo ($CAPTCHA_MSG de login.php). */
export function mensajeCaptcha(m: Exclude<MotivoCaptcha, ''>): string {
  const ts = tipoCaptcha() === 'turnstile';
  const textos: Record<Exclude<MotivoCaptcha, ''>, string> = ts
    ? {
        falta: 'Pulsa «Verificar que soy humano» y vuelve a intentarlo.',
        vencida: 'La verificación venció (dura 2 minutos). Vuelve a pulsar «Verificar que soy humano».',
        red: 'No pudimos confirmar la verificación con Cloudflare. Espera unos segundos y vuelve a verificar.',
        invalida: 'La verificación no es válida. Vuelve a pulsar «Verificar que soy humano».',
      }
    : {
        falta: 'Marca la casilla «No soy un robot» y vuelve a intentarlo.',
        vencida: 'La verificación venció (dura 2 minutos). Vuelve a marcar la casilla.',
        red: 'No pudimos confirmar la verificación con Google. Espera unos segundos y vuelve a marcar la casilla.',
        invalida: 'La verificación no es válida. Vuelve a marcar la casilla.',
      };
  return textos[m];
}
