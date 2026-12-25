import { zipSync } from 'fflate';
import { ZIP_DESDE_PACS, esModoImagenesPacs, pesoPacs, planAdjuntosPacs, type ArchivoEnvioPacs, type ModoImagenesPacs } from '@ecovita/shared';
import { uno } from '@/lib/pg';
import { leerArchivo } from '@/lib/archivos';
import type { Adjunto } from '../../agenda/avisos/canales';
import { err, s, type Entrada } from '../comun';
import { MAX_MB } from './datos';
import { elegirArchivos, extDe } from './seleccion';

/**
 * pacs-e1: las imágenes del correo según lo elegido en «Imágenes que acompañan el informe». Calidad original (el archivo
 * tal cual se subió), nombres legibles y, si se pidió con más de ZIP_DESDE_PACS archivos, un solo .zip. Si todo pasa del
 * tope y no se eligió «por el enlace seguro», responde 413 con el peso: nunca se corta en silencio (I11). Devuelve los
 * ids enviados y los omitidos (con su motivo) para la bitácora.
 */
type Est = { id: number; numero: string; collages: ArchivoEnvioPacs[]; imagenes: ArchivoEnvioPacs[] };
/** PAC-19: lo que lee el paciente cuando sus imágenes van por el enlace y no adjuntas. */
export const NOTA_ENLACE = 'Sus imágenes no van adjuntas por su tamaño: descárguelas a calidad original desde el enlace de abajo.';
const MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

/** El modo pedido; las pantallas de antes de pacs-e1 mandaban `collages: true`. */
export const modoDe = (i: Entrada): ModoImagenesPacs => (esModoImagenesPacs(i.modo) ? i.modo : i.collages === true ? 'collages' : 'ninguna');

export async function imagenesDelCorreo(est: Est[], i: Entrada, pdfBytes: number) {
  const modo = modoDe(i), pedidos = Array.isArray(i.archivos) ? i.archivos.map(Number) : null;
  const { elegidos, ajenos, quitados } = elegirArchivos(est, modo, pedidos);
  if (ajenos.length) throw err('Alguna imagen elegida ya no pertenece al informe firmado vigente. Cierra el envío y vuelve a abrirlo.', 409, 'archivo_ajeno');
  const plan = planAdjuntosPacs(pdfBytes, elegidos.map((e) => e.archivo), MAX_MB), porEnlace = i.por_enlace === true;
  const avisos: string[] = [], enviados: number[] = [], omitidos: string[] = quitados.map((x) => `#${x} (no elegida)`);
  if (!elegidos.length) return { modo, adjuntos: [] as Adjunto[], enviados, omitidos, avisos, zip: false, nota: '' };
  if (!plan.cabe && !porEnlace) {
    throw err(`Con los informes, las ${plan.n} imágenes pesan ${pesoPacs(plan.total)} y el correo admite ${MAX_MB} MB. Elige menos o mándalas por el enlace seguro.`, 413, 'pesa_mucho');
  }
  if (porEnlace) {
    avisos.push(`${plan.n === 1 ? 'La imagen va' : `Las ${plan.n} imágenes van`} por el enlace seguro del correo, a calidad original.`);
    return { modo, adjuntos: [] as Adjunto[], enviados, omitidos: [...omitidos, ...elegidos.map((e) => `#${e.archivo.id} (enlace)`)], avisos, zip: false, nota: NOTA_ENLACE };
  }
  const leidos: { nombre: string; b: Buffer; x: string; id: number }[] = [];
  let total = pdfBytes;
  for (const e of elegidos) {
    const f = await uno<Record<string, unknown>>('SELECT ruta_relativa FROM pacs.archivos WHERE id = :id AND deleted_at IS NULL', { id: e.archivo.id });
    const b = f && s(f.ruta_relativa) ? await leerArchivo(s(f.ruta_relativa)).catch(() => null) : null;
    // PAC-20: un archivo elegido que no está en el servidor detiene el envío: nada sale a medias sin que se decida
    if (!b) throw err(`No se encontró «${e.archivo.nombre}» en el servidor. Quítala del envío o mándalas por el enlace seguro.`, 409, 'archivo_falta');
    total += b.length; leidos.push({ nombre: e.nombre, b, x: extDe(e.nombre), id: e.archivo.id });
  }
  // El peso guardado puede no coincidir con el archivo real: si al leerlos pasa del tope, se avisa y van por el enlace.
  if (total > MAX_MB * 1048576) {
    avisos.push(`Las imágenes pesan ${pesoPacs(total)} con los informes (más de ${MAX_MB} MB): van por el enlace seguro del correo.`);
    return { modo, adjuntos: [] as Adjunto[], enviados, omitidos: [...omitidos, ...leidos.map((l) => `#${l.id} (enlace)`)], avisos, zip: false, nota: NOTA_ENLACE };
  }
  enviados.push(...leidos.map((l) => l.id));
  if (i.zip === true && leidos.length > ZIP_DESDE_PACS) {
    const z = zipSync(Object.fromEntries(leidos.map((l) => [l.nombre, [new Uint8Array(l.b), { level: 0 }]])) as Parameters<typeof zipSync>[0]);
    const base = elegidos[0]!.nombre.split('_')[0] ?? 'estudio';
    return { modo, adjuntos: [{ filename: `${base}_${modo === 'collages' ? 'collages' : 'imagenes'}.zip`, content: Buffer.from(z), contentType: 'application/zip' }], enviados, omitidos, avisos, zip: true, nota: '' };
  }
  return { modo, adjuntos: leidos.map((l) => ({ filename: l.nombre, content: l.b, contentType: MIME[l.x] ?? 'application/octet-stream' })), enviados, omitidos, avisos, zip: false, nota: '' };
}
