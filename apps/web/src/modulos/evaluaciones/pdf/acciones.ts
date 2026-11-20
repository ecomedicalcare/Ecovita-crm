import { abrirMenu, toast, type ItemMenu } from '@/kit';
import { cargarDoc, descargarPdf, verPdf, type TipoPdf } from './archivo';
import type { IdiomaApt } from './aptitud';

/**
 * Los botones del PDF (lista, panel lateral y la evaluación): ver el expediente o el certificado de aptitud (español o
 * inglés) en su ventana imprimible y descargarlos. Cualquier error sale como aviso, sin dejar la ventana a medias.
 */
export const abrirPdf = (id: number, tipo: TipoPdf = 'expediente', idioma: IdiomaApt = 'es') =>
  verPdf(() => cargarDoc(id), tipo, idioma).catch((e: Error) => toast('error', e.message || 'No se pudo abrir el PDF.'));

export async function bajarPdf(id: number, tipo: TipoPdf = 'expediente', idioma: IdiomaApt = 'es') {
  toast('info', 'Preparando el PDF…');
  try { await descargarPdf(id, tipo, idioma); toast('ok', 'PDF descargado.'); }
  catch (e) { toast('error', (e as Error).message || 'No se pudo descargar el PDF.'); }
}

/** Las opciones de PDF de una evaluación (el certificado de aptitud solo si tiene conclusión de aptitud o es laboral). */
export const itemsPdf = (id: number, conAptitud = true): ItemMenu[] => [
  { ico: 'file-text', txt: 'Ver expediente (PDF)', fn: () => void abrirPdf(id) },
  { ico: 'file-down', txt: 'Descargar expediente', fn: () => void bajarPdf(id) },
  conAptitud && '-',
  conAptitud && { ico: 'badge-check', txt: 'Certificado de aptitud', fn: () => void abrirPdf(id, 'aptitud') },
  conAptitud && { ico: 'languages', txt: 'Certificado de aptitud (inglés)', fn: () => void abrirPdf(id, 'aptitud', 'en') },
  conAptitud && { ico: 'file-down', txt: 'Descargar certificado de aptitud', fn: () => void bajarPdf(id, 'aptitud') },
];
export const menuPdf = (btn: HTMLElement, id: number, conAptitud = true) => abrirMenu(btn, itemsPdf(id, conAptitud));
