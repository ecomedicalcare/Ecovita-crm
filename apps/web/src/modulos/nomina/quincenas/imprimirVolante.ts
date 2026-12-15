import { volanteHtml, type VolanteDatos } from '@ecovita/shared';
import { urlArchivo, urlLogoPublico } from '@/lib/archivos';
import { imgLogo } from '@/lib/logoDoc';
import { imprimirDoc } from '../../agenda/imprimir';
import { volante } from '../api';

/** El volante en HTML de media carta, con el logo del grupo «Facturas y recibos» (con sesión o en la página pública). */
export const htmlVolante = (d: VolanteDatos, publico = false) =>
  volanteHtml(d, imgLogo((publico ? urlLogoPublico : urlArchivo)(d.clinica.logo), 'facturas', 'media'));

/** Imprime (o guarda en PDF) el volante de un recibo desde Nómina; la descarga queda en la bitácora. */
export async function imprimirVolante(id: number) {
  imprimirDoc(htmlVolante(await volante(id)));
}
