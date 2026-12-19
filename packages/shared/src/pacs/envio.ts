/**
 * Envío del informe al paciente (enviar_informe / enviar_informe_lote del CRM, rehechos): todos los estudios firmados del
 * mismo día del paciente en un solo envío, con sus informes en PDF y las imágenes que se elijan a calidad nativa.
 *
 * pacs-e1 (Carlos, 19-dic-2026): «Imágenes que acompañan el informe» tiene tres modos —los collages (todos, uno por uno),
 * todas las imágenes originales (JPG/PNG tal cual se subieron) o solo el informe—. Nunca se corta en silencio (I11): si
 * lo elegido pasa del tope del correo se avisa antes y se ofrece mandarlo por el enlace seguro. DICOM nunca va adjunto.
 */
export type CanalEnvioPacs = 'email' | 'whatsapp' | 'ambos';
export const MODOS_IMAGENES_PACS = ['collages', 'imagenes', 'ninguna'] as const;
export type ModoImagenesPacs = (typeof MODOS_IMAGENES_PACS)[number];
export const esModoImagenesPacs = (x: unknown): x is ModoImagenesPacs => MODOS_IMAGENES_PACS.includes(x as ModoImagenesPacs);

/** Tope único de los adjuntos de un correo (PDF + imágenes). Lo que pase va por el enlace seguro. */
export const MAX_MB_ENVIO_PACS = 20;
/** Desde cuántos archivos se ofrece juntarlos en un solo .zip. */
export const ZIP_DESDE_PACS = 10;

export interface ArchivoEnvioPacs { id: number; nombre: string; bytes: number }
export interface EstudioEnvioPacs {
  id: number; numero: string; modalidad: string; tipo: string; fecha: string;
  /** Collages de la versión firmada vigente. */
  collages: ArchivoEnvioPacs[];
  /** Imágenes originales (JPG, PNG o WebP) de la versión firmada; sin collages ni DICOM. */
  imagenes: ArchivoEnvioPacs[];
  entregado: string | null;
}
export interface DatosEnvioPacs {
  paciente: { id: number; nombre: string; apellido: string; email: string; telefono: string };
  /** Estudios con informe firmado del mismo día que el pedido (el pedido primero). */
  estudios: EstudioEnvioPacs[];
  asunto: string; cuerpo: string; whatsappApi: boolean; modoImagenes: ModoImagenesPacs; maxMb: number;
}
/** `confirmarWhatsapp`: se abrió wa.me (sin API); la entrega se registra solo cuando quien envía confirma (PAC-17). */
export interface RespEnvioPacs { ok: boolean; msg: string; abrir: string | null; avisos: string[]; confirmarWhatsapp?: { estudios: number[]; telefono: string } | null }
export interface LoteEnvioPacs {
  omitidos: number; modoImagenes: ModoImagenesPacs; whatsappApi: boolean; maxMb: number;
  pacientes: { id: number; nombre: string; email: string; telefono: string; estudios: EstudioEnvioPacs[] }[];
}

/** Los archivos de un estudio según el modo (collages, imágenes o ninguno). */
export const archivosDelModo = (e: Pick<EstudioEnvioPacs, 'collages' | 'imagenes'>, modo: ModoImagenesPacs): ArchivoEnvioPacs[] =>
  modo === 'collages' ? e.collages : modo === 'imagenes' ? e.imagenes : [];

export interface PlanAdjuntosPacs { total: number; imagenes: number; n: number; tope: number; cabe: boolean; zip: boolean }
/**
 * Peso del correo antes de enviarlo: los PDF más las imágenes elegidas, contra el tope. `cabe` falso obliga a elegir el
 * enlace seguro (nada se recorta solo); `zip` dice si se ofrece juntarlas (más de ZIP_DESDE_PACS archivos).
 */
export function planAdjuntosPacs(pdfBytes: number, archivos: { bytes: number }[], maxMb = MAX_MB_ENVIO_PACS): PlanAdjuntosPacs {
  const imagenes = archivos.reduce((s, a) => s + Math.max(0, Number(a.bytes) || 0), 0), tope = maxMb * 1048576, total = Math.max(0, pdfBytes) + imagenes;
  return { total, imagenes, n: archivos.length, tope, cabe: total <= tope, zip: archivos.length > ZIP_DESDE_PACS };
}

/** Nombre legible del adjunto: `ESTUDIO-0012_img-03.jpg` / `ESTUDIO-0012_collage-01.png` (sin tildes ni espacios). */
export function nombreAdjuntoPacs(numero: string, clase: 'img' | 'collage', n: number, ext: string): string {
  const base = (numero || 'estudio').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'estudio';
  const x = (ext || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  return `${base}_${clase}-${String(n).padStart(2, '0')}.${x === 'jpeg' ? 'jpg' : x}`;
}

/** «12,4 MB» / «850 KB» para mostrar el peso. */
export const pesoPacs = (b: number) => (b <= 0 ? '0 KB' : b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(b < 10485760 ? 1 : 0).replace('.', ',')} MB`);
