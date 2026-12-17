import { constanciaHtml, liqHonorarioHtml, pagoLiqHtml, type ComprobantePagoLiq, type ConstanciaEntrada, type ConstanciaRetencion, type ImpresionLiqHonorario } from '@ecovita/shared';
import { urlArchivo, urlLogoPublico } from '@/lib/archivos';
import { imgLogo } from '@/lib/logoDoc';
import { imprimirDoc } from '../../agenda/imprimir';
import { impresionConstancia, impresionLiquidacion, impresionPagoLiquidacion } from './api';

/** El logo del grupo «Facturas y recibos», con sesión o en la página pública del médico (hon-3b2). */
const logo = (l: string | null, publico: boolean) => imgLogo((publico ? urlLogoPublico : urlArchivo)(l), 'facturas', 'media');
export const htmlLiq = (d: ImpresionLiqHonorario, publico = false) => liqHonorarioHtml(d, logo(d.clinica.logo, publico));
export const htmlPagoLiq = (d: ComprobantePagoLiq, publico = false) => pagoLiqHtml(d, logo(d.clinica.logo, publico));
export const htmlConstancia = (d: ConstanciaRetencion, publico = false) => constanciaHtml(d, logo(d.clinica.logo, publico));

/** Imprime (o guarda en PDF) la liquidación de honorarios, media carta (hon-3a, L12); la API la deja en la bitácora. */
export async function imprimirLiq(id: number) {
  imprimirDoc(htmlLiq(await impresionLiquidacion(id)));
}

/** Imprime el comprobante de pago con la constancia de retención (hon-3b2, L12); también queda en la bitácora. */
export async function imprimirPagoLiq(id: number) {
  imprimirDoc(htmlPagoLiq(await impresionPagoLiquidacion(id)));
}

/** Imprime la constancia anual de retención de un médico (hon-4a2, P6); queda en la bitácora. */
export async function imprimirConstancia(x: ConstanciaEntrada) {
  imprimirDoc(htmlConstancia(await impresionConstancia(x)));
}
