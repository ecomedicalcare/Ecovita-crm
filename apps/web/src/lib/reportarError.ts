import { api, tokens } from './api';

/**
 * Avisa a la API de un error de la web (auditoría de carga #5): una pantalla rota (RedPantalla) o un error global del
 * navegador. Solo con sesión abierta, sin repetir el mismo mensaje y como mucho 5 por pestaña; nunca rompe nada.
 */
const vistos = new Set<string>();
export function reportarError(tipo: 'pantalla' | 'global' | 'promesa', e: unknown) {
  try {
    if (!tokens.hay() || vistos.size >= 5) return;
    const err = e instanceof Error ? e : new Error(typeof e === 'string' ? e : 'Error sin mensaje');
    const llave = `${tipo}|${err.message}`;
    if (vistos.has(llave)) return;
    vistos.add(llave);
    const cuerpo = { tipo, ruta: location.pathname, mensaje: err.message, pila: (err.stack ?? '').split('\n').slice(0, 6).join('\n'), version: document.documentElement.dataset.version ?? '' };
    void api('/api/marco/error', { method: 'POST', body: JSON.stringify(cuerpo), keepalive: true }).catch(() => undefined);
  } catch { /* el aviso nunca debe romper nada */ }
}

/** Escucha los errores que no atrapa React (scripts, promesas sin `catch`). */
export function escucharErroresGlobales() {
  window.addEventListener('error', (ev) => { if (ev.error) reportarError('global', ev.error); });
  window.addEventListener('unhandledrejection', (ev) => {
    const r = ev.reason;
    if (r && typeof r === 'object' && 'status' in r) return; // errores de la API: ya los maneja cada pantalla y el servidor
    reportarError('promesa', r);
  });
}
