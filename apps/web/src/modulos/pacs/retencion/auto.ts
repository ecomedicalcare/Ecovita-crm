import { api } from '@/lib/api';
import { toast } from '@/kit';

/**
 * Retención automática (purga_auto del CRM): al abrir PACS se le avisa al servidor, que corre UNA vez al día y solo si
 * está activa (quien gana la fecha, corre). En el navegador se pide una sola vez por sesión.
 */
let pedido = false;
export function purgaAuto(alMover: () => void) {
  let ya = pedido; try { ya ||= sessionStorage.getItem('pacsPurgaAuto') === '1'; sessionStorage.setItem('pacsPurgaAuto', '1'); } catch { /* sin almacenamiento */ }
  if (ya) return; pedido = true;
  void api<{ corrio: boolean; resultado?: { movidos: number } }>('/api/pacs/purga_auto', { method: 'POST', body: '{}' })
    .then((r) => { if (r.corrio && r.resultado?.movidos) { toast('info', `Retención: ${r.resultado.movidos === 1 ? '1 estudio viejo pasó' : `${r.resultado.movidos} estudios viejos pasaron`} a la papelera.`); alMover(); } }).catch(() => undefined);
}
