import { leerBarrasCedula, leerMrz, leerTextoCedula, unirLecturas, type LecturaDoc, type TipoDocLector } from '@ecovita/shared';
import { preparar, zona } from './imagen';
import { leerCodigos, motorOcr, textoOcr } from './motor';

/**
 * Orden de lectura (decisión de Carlos, 18-nov-2026): pasaporte → zona MRZ; cédula → código de barras del reverso y,
 * de respaldo, OCR del frente por zonas. Las zonas son relativas al recorte (que tiene el aspecto fijo del documento).
 * *Por calibrar con las fotos de ejemplo que enviará Carlos* (solo en local, nunca en el repositorio).
 */
const MRZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<';
/** Pasaporte: la franja inferior de la hoja de datos, donde van las 2 líneas MRZ. */
export const ZONA_MRZ = [0, 0.66, 1, 0.34] as const;
/** Cédula: franja superior derecha, donde va el número (respaldo del OCR completo). */
export const ZONA_NUM_CEDULA = [0.22, 0.1, 0.78, 0.26] as const;

export type Fase = 'motor' | 'barras' | 'mrz' | 'frente';
export const TEXTO_FASE: Record<Fase, string> = {
  motor: 'Preparando el lector (la primera vez se descarga; luego queda guardado)…',
  barras: 'Buscando el código de barras…',
  mrz: 'Leyendo la zona MRZ del pasaporte…',
  frente: 'Leyendo los datos del frente…',
};

const vacia = (l: LecturaDoc | null) => !l || !Object.keys(l.datos).filter((k) => k !== 'nacionalidad').length;

async function pasaporte(rec: HTMLCanvasElement, fase: (f: Fase) => void): Promise<LecturaDoc | null> {
  fase('mrz');
  const franja = await textoOcr(preparar(zona(rec, ZONA_MRZ), true), { permitidos: MRZ, psm: '6' });
  const r = leerMrz(franja);
  if (r && !r.dudosos.includes('pasaporte')) return r;
  // Recorte flojo: se prueba con la hoja entera
  const todo = leerMrz(await textoOcr(preparar(rec, true), { permitidos: MRZ, psm: '6' }));
  if (!r) return todo;
  return todo && todo.dudosos.length < r.dudosos.length ? todo : r;
}

async function cedula(rec: HTMLCanvasElement, fase: (f: Fase) => void): Promise<LecturaDoc | null> {
  fase('barras');
  const codigos = await leerCodigos(rec).catch(() => [] as string[]);
  const barras = codigos.map((c) => leerBarrasCedula(c)).find(Boolean) ?? null;
  fase('frente');
  const texto = await textoOcr(preparar(rec), { psm: '3' });
  const numero = await textoOcr(preparar(zona(rec, ZONA_NUM_CEDULA), true), { permitidos: '0123456789-', psm: '6' }).catch(() => '');
  const ocr = leerTextoCedula(texto, numero);
  // Cédula nueva (con chip): el reverso puede traer una zona MRZ de 3 líneas; se usa para nombres y fechas
  const mrz = leerMrz(texto);
  if (mrz) {
    delete mrz.datos.cedula;
    mrz.dudosos = mrz.dudosos.filter((d) => d !== 'cedula');
  }
  let r = unirLecturas(mrz ?? ocr, mrz ? ocr : null);
  if (barras) r = unirLecturas(barras, r);
  return vacia(r) ? null : r;
}

/** Lee el recorte. null si no se pudo sacar ningún dato (se ofrece escribirlos a mano). */
export async function leerDocumento(rec: HTMLCanvasElement, tipo: TipoDocLector, fase: (f: Fase) => void, avanceMotor?: (pct: number) => void): Promise<LecturaDoc | null> {
  fase('motor');
  await motorOcr(avanceMotor);
  return tipo === 'pasaporte' ? pasaporte(rec, fase) : cedula(rec, fase);
}
