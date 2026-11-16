import { useEffect } from 'react';
import { api } from '@/lib/api';
import { toast } from '@/kit';
import { cierre, claveCierre, type AutoCierre } from '../api';
import { imprimirCierre } from '../imprimir';

/**
 * El cierre automático del CRM: con la Agenda abierta en el equipo marcado como «caja», a la hora configurada se imprime
 * solo el cierre del día, una vez por día (se recuerda en este navegador).
 */
export const esCaja = () => { try { return localStorage.getItem('ag-cierre-caja') === '1'; } catch { return false; } };
export const ponerCaja = (on: boolean) => { try { localStorage.setItem('ag-cierre-caja', on ? '1' : '0'); } catch { /* sin almacenamiento */ } };
const hoyRd = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 10);
const ahoraMin = () => { const d = new Date(Date.now() - 4 * 3600_000); return d.getUTCHours() * 60 + d.getUTCMinutes(); };

export function useCierreAuto(abrir: (f: string) => void) {
  useEffect(() => {
    let cfg: AutoCierre | null = null;
    const revisar = async () => {
      if (document.hidden || !esCaja()) return;
      try { cfg = cfg ?? await api<AutoCierre>('/api/agenda/cierre_auto_estado'); } catch { return; }
      if (!cfg.activo || !esCaja()) return;
      const [h = 18, m = 0] = cfg.hora.split(':').map(Number), hoy = hoyRd(), clave = `ag-cierre-auto-${hoy}`;
      if (ahoraMin() < h * 60 + m) return;
      try { if (localStorage.getItem(clave)) return; localStorage.setItem(clave, '1'); } catch { return; }
      const k = claveCierre({ p: 'dia', f: hoy, desde: hoy, hasta: hoy, metodo: 0, medico: 0, nombres: true, excluir: [] });
      imprimirCierre(await cierre(k), { carta: false, montos: cfg.montos, detalle: true });
      toast('info', `Cierre del día impreso (automático, ${cfg.hora}).`, { ms: 12000, accion: { txt: 'Ver', fn: () => abrir(hoy) } });
    };
    const t = window.setInterval(() => void revisar(), 30_000), t0 = window.setTimeout(() => void revisar(), 4000);
    return () => { window.clearInterval(t); window.clearTimeout(t0); };
  }, [abrir]);
}
