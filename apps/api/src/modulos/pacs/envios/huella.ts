import { createHash } from 'node:crypto';
import { esPdf } from './seleccion';

/**
 * pacs-m1 (PAC-5, invariantes I1 e I4): el PDF lo arma el navegador, así que el servidor comprueba que cada adjunto lleve
 * la marca del informe firmado vigente de uno de los estudios (`ecognia-pacs:<código del QR>`, en las propiedades del
 * PDF) y que estén todos, uno por estudio. Devuelve la huella SHA-256 (16 caracteres) de cada uno para la bitácora, o
 * null si algún PDF no corresponde o no es un PDF de verdad (PAC-12; quien llama responde 409).
 */
export function pdfDeCadaEstudio(pdfs: { content: Buffer }[], codigos: string[]): string[] | null {
  const usados = new Set<number>();
  for (const a of pdfs) {
    if (!esPdf(a.content)) return null;
    const txt = a.content.toString('latin1');
    const i = codigos.findIndex((c, n) => !!c && !usados.has(n) && txt.includes(`ecognia-pacs:${c}`));
    if (i < 0) return null;
    usados.add(i);
  }
  return pdfs.map((a) => createHash('sha256').update(a.content).digest('hex').slice(0, 16));
}
