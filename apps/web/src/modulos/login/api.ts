import type { LoginResponse } from '@ecovita/shared';

/**
 * Llamadas de las pantallas de acceso. Responden siempre JSON con la forma del CRM,
 * así que aquí no se usa api (que lanza error con los códigos HTTP): se lee la respuesta tal cual.
 */
const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') ?? '';

export type Requisitos = Record<string, [string, number | boolean]>;
export interface ConfigAcceso {
  clinica: { nombre: string; logo: string; logoBlanco: string };
  registroAbierto: boolean;
  captcha: { tipo: 'turnstile' | 'recaptcha' | ''; sitekey: string };
  req: Requisitos;
  confianzaDias: number;
  form: string;
  recaptchaRecuperar: string;
  resetMinutos: number;
  /** acc-2/acc-3: proveedores con sus claves en el servidor (sin claves, su botón no aparece). */
  externos?: { google: boolean; microsoft: boolean };
}

export type RespuestaLogin =
  | ({ success: true; ir: string } & LoginResponse)
  | { success: false; requiere_2fa: true; pendiente: string; expira: number; ir: string }
  | { success: false; error: string; codigo?: string; captcha?: string; mensaje?: undefined };
export type RespuestaRegistro = { success: true; mensaje: string } | { success: false; error: string; codigo?: string; captcha?: string };
export type Respuesta2fa = ({ ok: true; ir: string } & LoginResponse) | { ok: false; ir: string } | { ok: false; error: string; quedan: number; ir?: undefined };

export async function enviar<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(`${BASE}${ruta}`, {
    method: cuerpo === undefined ? 'GET' : 'POST',
    credentials: 'include',
    headers: cuerpo === undefined ? { Accept: 'application/json' } : { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
  return (await r.json()) as T;
}

export const pedirConfig = () => enviar<ConfigAcceso>('/api/auth/acceso');
export const pedirLogin = (d: { usuario: string; password: string; captcha: string }) => enviar<RespuestaLogin>('/api/auth/login', d);
export const pedirRegistro = (d: Record<string, string>) => enviar<RespuestaRegistro>('/api/auth/registro', d);
/** Respuesta de las páginas simples (data-au-ajax de login.js). */
export interface RespuestaSimple {
  success: boolean;
  error?: string;
  mensaje?: string;
  ir?: string;
  boton?: string;
  ocultar?: boolean;
}
export const pedir2fa = (d: { pendiente: string; codigo: string; confiar: boolean }) => enviar<Respuesta2fa>('/api/auth/2fa', d);

/** El acceso pendiente del segundo paso vive en la pestaña (como la sesión PHP), 5 minutos como máximo. */
const CLAVE_2FA = 'au_2fa';
export function guardarPendiente(token: string, expira: number) {
  try {
    sessionStorage.setItem(CLAVE_2FA, JSON.stringify({ token, expira }));
  } catch {
    /* sin almacenamiento */
  }
}
export function leerPendiente(): { token: string; expira: number } | null {
  try {
    // acc-2/acc-3: al volver de Google o Microsoft el pendiente llega en el fragmento (#p=…&e=…); se guarda y se borra
    const h = new URLSearchParams(window.location.hash.slice(1));
    if (h.get('p') && h.get('e')) {
      guardarPendiente(h.get('p')!, Number(h.get('e')));
      history.replaceState(null, '', window.location.pathname);
    }
    const v = JSON.parse(sessionStorage.getItem(CLAVE_2FA) ?? 'null') as { token: string; expira: number } | null;
    return v && v.expira * 1000 > Date.now() ? v : null;
  } catch {
    return null;
  }
}
export function olvidarPendiente() {
  try {
    sessionStorage.removeItem(CLAVE_2FA);
  } catch {
    /* nada */
  }
}

/** Avisos que llegan por la URL (?ok= / ?error=): lista blanca, nunca se muestra texto de la URL ($MENSAJES). */
export const MENSAJES: Record<string, ['ok' | 'warn' | 'err', string]> = {
  logout: ['ok', 'Sesión cerrada correctamente.'],
  logout_sin_confirmar: ['warn', 'No pudimos confirmar el cierre de sesión con el servidor. Si usas un equipo compartido, vuelve a entrar con internet y cierra sesión otra vez.'],
  clave_actualizada: ['ok', 'Tu contraseña se actualizó. Ya puedes iniciar sesión.'],
  correo_verificado: ['ok', 'Correo confirmado. Te avisaremos cuando un administrador apruebe tu acceso.'],
  correo_cambiado: ['ok', 'Correo confirmado. Desde ahora los avisos y enlaces de tu cuenta llegan ahí.'],
  sesion_revocada: ['warn', 'Tu sesión fue cerrada desde otro dispositivo o por un administrador.'],
  sesion_expirada: ['warn', 'Tu sesión se cerró por inactividad. Vuelve a iniciar sesión.'],
  cuenta_inactiva: ['err', 'Tu cuenta fue desactivada. Contacta al administrador del sistema.'],
  google_unauthorized: ['err', 'Esta cuenta de Google no está autorizada para entrar al sistema.'],
  google_no_verificado: ['err', 'Tu correo de Google no está verificado.'],
  google_pendiente: ['warn', 'Tu solicitud de acceso todavía está pendiente de aprobación.'],
  google_verificar_correo: ['warn', 'Confirma primero tu correo con el enlace que te enviamos.'],
  google_inactiva: ['err', 'Tu cuenta está desactivada. Contacta al administrador del sistema.'],
  bloqueada: ['err', 'Por seguridad, el acceso está bloqueado temporalmente. Intenta más tarde.'],
  red_frenada: ['err', 'Demasiados intentos desde esta red. Espera unos minutos.'],
  demasiados_intentos_2fa: ['err', 'Demasiados códigos incorrectos. Vuelve a iniciar sesión.'],
  // acc-2/acc-3: vuelta de Google o Microsoft
  externo_sin_cuenta: ['err', 'No hay una cuenta de Ecognia con ese correo. Pide acceso con «Solicitar acceso» o entra con tu usuario.'],
  externo_cancelado: ['warn', 'Se canceló la entrada. Puedes intentarlo de nuevo o entrar con tu usuario.'],
  externo_vencido: ['warn', 'La solicitud venció. Vuelve a tocar el botón para intentarlo de nuevo.'],
  externo_fallo: ['err', 'No se pudo comprobar tu cuenta. Inténtalo de nuevo o entra con tu usuario.'],
  externo_no_configurado: ['warn', 'Esta forma de entrar todavía no está disponible. Entra con tu usuario y contraseña.'],
  externo_pendiente: ['warn', 'Tu solicitud de acceso todavía está pendiente de aprobación.'],
  externo_verificar_correo: ['warn', 'Confirma primero tu correo con el enlace que te enviamos.'],
  '2fa_expirado': ['warn', 'El tiempo para escribir el código terminó. Vuelve a iniciar sesión.'],
};

/** acc-1 · Entrar con una llave de acceso (passkey): opciones + reto, y luego la respuesta del equipo. */
export type RespuestaLlave = ({ ok: true; ir: string } & LoginResponse) | { ok: false; error: string };
export const pedirOpcionesLlave = () =>
  enviar<{ ok: true; opciones: import('@simplewebauthn/browser').PublicKeyCredentialRequestOptionsJSON; reto: string } | { ok: false; error: string }>('/api/auth/llave', { accion: 'opciones' });
export const pedirEntrarLlave = (reto: string, respuesta: unknown) => enviar<RespuestaLlave>('/api/auth/llave', { accion: 'entrar', reto, respuesta });
