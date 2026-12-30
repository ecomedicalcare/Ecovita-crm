import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/**
 * Notificación en el celular (av-2): registra sw-avisos.js (alcance /en-vivo, aparte del POS), pide permiso al navegador
 * y manda la suscripción a la API. En iPhone solo funciona con Ecognia instalada en la pantalla de inicio (iOS 16.4+).
 */
export type EstadoPush = 'no-soportado' | 'instalar-iphone' | 'bloqueado' | 'activo' | 'inactivo';
const ALCANCE = '/en-vivo';

const esIphone = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const instalada = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

export async function estadoPush(): Promise<EstadoPush> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !window.isSecureContext) return esIphone() && !instalada() ? 'instalar-iphone' : 'no-soportado';
  if (Notification.permission === 'denied') return 'bloqueado';
  const reg = await navigator.serviceWorker.getRegistration(ALCANCE);
  return (await reg?.pushManager.getSubscription()) ? 'activo' : 'inactivo';
}

const aBytes = (b64: string) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

/** `serviceWorker.ready` no sirve: la página (p. ej. /perfil) queda fuera del alcance /en-vivo. Se espera al worker. */
const activo = (reg: ServiceWorkerRegistration) => reg.active ? Promise.resolve() : new Promise<void>((listo) => {
  const w = reg.installing ?? reg.waiting;
  if (!w) { listo(); return; }
  w.addEventListener('statechange', () => { if (w.state === 'activated') listo(); });
});

export async function activarPush(): Promise<EstadoPush> {
  if ((await Notification.requestPermission()) !== 'granted') return 'bloqueado';
  const reg = await navigator.serviceWorker.register('/sw-avisos.js', { scope: ALCANCE });
  await activo(reg);
  const { clave } = await api<{ clave: string }>('/api/avisos/push_clave');
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: aBytes(clave) }));
  await api('/api/avisos/push_suscribir', { method: 'POST', body: JSON.stringify(sub.toJSON()) });
  invalidar('/api/avisos/');
  return 'activo';
}

export async function desactivarPush(): Promise<EstadoPush> {
  const reg = await navigator.serviceWorker.getRegistration(ALCANCE);
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api('/api/avisos/push_quitar', { method: 'POST', body: JSON.stringify({ endpoint: sub.endpoint }) });
    await sub.unsubscribe();
  }
  invalidar('/api/avisos/');
  return 'inactivo';
}
