import type { SesionVisor } from '@ecovita/shared';
import { toast } from '@/kit';
import { enviar } from '../api';

/**
 * pacs-d6c · «Abrir en visor avanzado»: Ecognia crea la clave de 30 minutos de este estudio y el visor de la nube (OHIF)
 * se abre en una pestaña nueva. La pestaña se abre ANTES de pedir la clave para que el navegador no la bloquee como
 * ventana emergente; si algo falla, se cierra y se avisa. Sin acceso a esta pestaña desde la otra (opener = null).
 */
export async function abrirVisorAvanzado(estudioId: number) {
  const w = window.open('', '_blank');
  try {
    const s = await enviar<SesionVisor>('visor_sesion', { estudio_id: estudioId });
    if (!w) { window.location.assign(s.url); return; }
    w.opener = null;
    w.location.replace(s.url);
  } catch (x) {
    w?.close();
    toast('error', (x as Error).message);
  }
}
