import { liqHonorarioHtml } from '@ecovita/shared';
import { urlArchivo } from '@/lib/archivos';
import { imgLogo } from '@/lib/logoDoc';
import { imprimirDoc } from '../../agenda/imprimir';
import { impresionLiquidacion } from './api';

/** Imprime (o guarda en PDF) la liquidación de honorarios, media carta (hon-3a, L12); la API la deja en la bitácora. */
export async function imprimirLiq(id: number) {
  const d = await impresionLiquidacion(id);
  imprimirDoc(liqHonorarioHtml(d, imgLogo(urlArchivo(d.clinica.logo), 'facturas', 'media')));
}
