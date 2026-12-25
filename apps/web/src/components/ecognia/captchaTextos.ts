/**
 * Textos, estados y carga del script de la verificación humana (Turnstile o reCAPTCHA), aparte de la pieza `Captcha`
 * para que cada archivo quede bajo 300 líneas. Los usan el login y la reserva pública (lim-3).
 */
export type Tipo = 'turnstile' | 'recaptcha';
export type Estado =
  'pendiente' | 'verificando' | 'ok' | 'vencida' | 'falta' | 'espera' | 'repetir' | 'fallo' | 'cargando' | 'error';

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, o: Record<string, unknown>) => string;
      getResponse: (id: string) => string;
      remove: (id: string) => void;
    };
    grecaptcha?: {
      render: (el: HTMLElement, o: Record<string, unknown>) => number;
      getResponse: (id: number) => string;
      reset: (id: number) => void;
    };
    auCaptchaListo?: () => void;
  }
}

export const TXT_TS: Record<Estado, [string, string]> = {
  pendiente: ['', 'La verificación de Cloudflare empieza sola. Luego pulsa «{b}».'],
  verificando: ['shield-check', 'Cloudflare está verificando. Si aparece la casilla, márcala.'],
  ok: ['circle-check', 'Verificado. Ya puedes pulsar «{b}».'],
  vencida: [
    'clock',
    'La verificación venció (dura 2 minutos). Cloudflare verifica otra vez; si aparece la casilla, márcala.',
  ],
  falta: ['triangle-alert', 'Primero completa la verificación de Cloudflare.'],
  espera: ['clock', 'Espera a que termine la verificación.'],
  repetir: ['shield-alert', 'Por seguridad, Cloudflare verifica otra vez. Si aparece la casilla, márcala.'],
  fallo: ['circle-alert', 'La verificación no se completó. Pulsa «Volver a verificar».'],
  cargando: ['clock', 'La verificación todavía está cargando. Espera un momento.'],
  error: ['circle-alert', 'No se pudo cargar la verificación. Revisa tu conexión y recarga la página.'],
};
export const TXT_RC: Partial<Record<Estado, [string, string]>> = {
  pendiente: ['', 'Marca «No soy un robot» y luego pulsa «{b}».'],
  ok: ['circle-check', 'Verificado. Ya puedes pulsar «{b}».'],
  vencida: ['clock', 'La verificación venció (dura 2 minutos). Vuelve a marcar la casilla.'],
  falta: ['triangle-alert', 'Primero marca la casilla «No soy un robot».'],
  repetir: ['shield-alert', 'Por seguridad, vuelve a marcar la casilla.'],
  cargando: ['clock', 'La verificación todavía está cargando. Espera un momento.'],
  error: ['circle-alert', 'No se pudo cargar la verificación. Revisa tu conexión y recarga la página.'],
};
export const CLASE: Partial<Record<Estado, string>> = { espera: 'cargando', fallo: 'error' };
/** Estados que piden atención (ámbar). */
export const AVISO = ['vencida', 'falta', 'repetir', 'cargando'];

/** Carga el script del proveedor una sola vez (render=explicit&onload=auCaptchaListo). */
let carga: Promise<void> | null = null;
export function cargarScript(tipo: Tipo): Promise<void> {
  carga ??= new Promise<void>((ok) => {
    window.auCaptchaListo = () => ok();
    const s = document.createElement('script');
    s.async = true;
    s.defer = true;
    s.src =
      tipo === 'turnstile'
        ? 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=auCaptchaListo'
        : 'https://www.google.com/recaptcha/api.js?hl=es&render=explicit&onload=auCaptchaListo';
    document.head.appendChild(s);
  });
  return carga;
}
