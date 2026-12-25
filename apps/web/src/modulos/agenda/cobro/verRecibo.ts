import { toast } from '@/kit';
import { recibo } from '../api';
import { imprimirRecibo } from '../imprimir';

/** Abre el recibo de una cita cobrada (aparte del modal de cobro, que se baja solo al abrirlo). */
export async function verRecibo(id: number) {
  try {
    imprimirRecibo(await recibo(id));
  } catch (e) {
    toast('error', e instanceof Error ? e.message : 'No se pudo abrir el recibo.');
  }
}
