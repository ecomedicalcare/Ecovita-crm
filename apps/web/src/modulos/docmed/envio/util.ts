import type { CanalEnvio, EnvioUltimo } from '@ecovita/shared';

/** Canales del envío (Envio.CANAL de indicaciones.js) y avisos para abrir el envío o el ZIP desde cualquier parte. */
export const CANAL: Record<CanalEnvio, { ico: string; txt: string; col: string }> = {
  email: { ico: 'mail', txt: 'Correo', col: '#2563eb' },
  whatsapp: { ico: 'message-circle', txt: 'WhatsApp', col: '#16a34a' },
  sms: { ico: 'smartphone', txt: 'SMS', col: '#7c3aed' },
};

/** «hace 5 min», «hace 2 h», «ayer», «12/03/2026». */
export function hace(f: string) {
  const t = new Date(f.replace(' ', 'T')).getTime();
  if (Number.isNaN(t)) return f;
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 60) return 'hace un momento';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  if (s < 86400) return `hace ${Math.floor(s / 3600)} h`;
  if (s < 172800) return 'ayer';
  return new Date(t).toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
export const resumenEnvio = (e: EnvioUltimo | null | undefined) => (e ? `Enviado por ${CANAL[e.canal]?.txt ?? e.canal} · ${hace(e.fecha)}${e.n > 1 ? ` · ${e.n} envíos` : ''}` : '');

export const abrirEnvio = (id: number) => window.dispatchEvent(new CustomEvent('dm-enviar', { detail: id }));
export const abrirZip = (ids: number[]) => window.dispatchEvent(new CustomEvent('dm-zip', { detail: ids }));
/** Abre el visor del PDF con uno o varios documentos (los emitidos juntos). */
export const verPdf = (ids: number[], i = 0) => window.dispatchEvent(new CustomEvent('dm-visor', { detail: { ids, i } }));
