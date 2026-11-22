import type { CentroInv, ComprobanteInv, OrdenCompraDet, ReporteInv, TipoRepInv } from '@ecovita/shared';
import { api } from '@/lib/api';
import { activarDoc } from '@/lib/ventanaDoc';
import { guardar, htmlABytes } from '../../docmed/pdf/bytes';
import { CARTA } from '../../evaluaciones/pdf/hoja';
import { esperarImagenes, paginar } from '../../evaluaciones/pdf/paginar';
import { B, qs } from '../api';
import { documentoComprobante } from './comprobante';
import { documentoReporte } from './reportes';
import { documentoOrden } from './orden';

/**
 * PDF del Inventario armados en el navegador (como Evaluación y Notas): ver en una ventana imprimible o descargar.
 * La API deja cada reporte en la bitácora.
 */
export interface FiltrosRepInv { categoria: string; area: string; ubicacion: string; q: string; desde: string; hasta: string; ciego: boolean; almacen: number }
const hoy = () => new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10);

async function enVentana(html: () => Promise<string>) {
  const w = window.open('', '_blank');
  if (!w) throw new Error('El navegador bloqueó la ventana. Permite las ventanas emergentes para este sitio.');
  w.document.write('<p style="font:14px system-ui;padding:2rem;color:#475569">Preparando el PDF…</p>');
  try { const x = await html(); w.document.open(); w.document.write(x); w.document.close(); await esperarImagenes(w.document); paginar(w.document); activarDoc(w.document); }
  catch (e) { w.close(); throw e; }
}
const bajar = async (html: string, nombre: string) => guardar(new Blob([(await htmlABytes(html, ...CARTA, undefined, paginar)) as Uint8Array<ArrayBuffer>], { type: 'application/pdf' }), nombre);

const pedirReporte = (tipo: TipoRepInv, f: Partial<FiltrosRepInv>) => api<ReporteInv>(`${B}reporte?${qs({ tipo, ...f })}`, { cache: 'no-store' });
export const verReporte = (tipo: TipoRepInv, f: Partial<FiltrosRepInv>) => enVentana(async () => documentoReporte(await pedirReporte(tipo, f)));
export const descargarReporte = async (tipo: TipoRepInv, f: Partial<FiltrosRepInv>) => bajar(documentoReporte(await pedirReporte(tipo, f)), `inventario_${tipo}_${hoy()}.pdf`);

const pedirComprobante = (numero: string) => api<{ centro: CentroInv; doc: ComprobanteInv }>(`${B}comprobante?${qs({ numero })}`, { cache: 'no-store' });
export const verComprobante = (numero: string) => enVentana(async () => { const r = await pedirComprobante(numero); return documentoComprobante(r.centro, r.doc); });
export const descargarComprobante = async (numero: string) => { const r = await pedirComprobante(numero); await bajar(documentoComprobante(r.centro, r.doc), `${numero}.pdf`); };

const pedirOrden = (id: number) => api<{ centro: CentroInv; orden: OrdenCompraDet }>(`${B}orden_pdf?${qs({ id })}`, { cache: 'no-store' });
export const verOrden = (id: number) => enVentana(async () => { const r = await pedirOrden(id); return documentoOrden(r.centro, r.orden); });
export const descargarOrden = async (id: number) => { const r = await pedirOrden(id); await bajar(documentoOrden(r.centro, r.orden), `${r.orden.numero}.pdf`); };
