import type { ComprobantePagoLiq, ConstanciaRetencion, DetalleMiLiq, ImpresionLiqHonorario, MiEstimado, MisConstancias, MisLiquidaciones, ObjetarMiaEntrada } from '@ecovita/shared';
import { api } from '@/lib/api';
import { invalidar } from '@/lib/consulta';

/** Portal «Mis honorarios» (hon-4b): solo lo del médico vinculado al usuario conectado. Las escrituras invalidan el portal. */
export const CLAVE_ESTIMADO = '/api/mis-honorarios/estimado';
export const estimado = () => api<MiEstimado>(CLAVE_ESTIMADO);
export const CLAVE_LIQUIDACIONES = '/api/mis-honorarios/liquidaciones';
export const liquidaciones = () => api<MisLiquidaciones>(CLAVE_LIQUIDACIONES);
export const claveLiquidacion = (id: number) => `/api/mis-honorarios/liquidacion?id=${id}`;
export const liquidacion = (clave: string) => api<DetalleMiLiq>(clave);
export const CLAVE_CONSTANCIAS = '/api/mis-honorarios/constancias';
export const constancias = () => api<MisConstancias>(CLAVE_CONSTANCIAS);

// Lo que se imprime queda en la bitácora en la API: nunca de la caché
export const impresionLiq = (id: number) => api<ImpresionLiqHonorario>(`/api/mis-honorarios/imprimir-liquidacion?id=${id}`, { cache: 'no-store' });
export const impresionPago = (id: number) => api<ComprobantePagoLiq>(`/api/mis-honorarios/imprimir-pago?id=${id}`, { cache: 'no-store' });
export const impresionConstancia = (anio: number) => api<ConstanciaRetencion>(`/api/mis-honorarios/imprimir-constancia?anio=${anio}`, { cache: 'no-store' });

type Respuesta = { mensaje: string };
async function escribir(accion: string, cuerpo: unknown): Promise<Respuesta> {
  const r = await api<Respuesta>(`/api/mis-honorarios/${accion}`, { method: 'POST', body: JSON.stringify(cuerpo) });
  invalidar('/api/mis-honorarios/');
  invalidar('/api/honorarios/');
  return r;
}
export const objetar = (x: ObjetarMiaEntrada) => escribir('objetar', x);
export const conforme = (id: number) => escribir('conforme', { id });
