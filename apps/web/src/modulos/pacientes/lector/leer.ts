import { leerBarrasCedula, leerMrz, leerTextoCedula, unirLecturas, type LecturaDoc, type TipoDocLector } from '@ecovita/shared';
import { preparar, recortar, zona, type Rect } from './imagen';
import { buscarMrz } from './mrz';
import { otrosDocumentos, ubicarDocumentos } from './ubicar';
import { leerCodigos, motorOcr, textoOcr } from './motor';

/**
 * Orden de lectura (decisión de Carlos, 18-nov-2026): pasaporte → zona MRZ; cédula → código de barras del reverso, la
 * zona MRZ del reverso (nueva y anterior) y el OCR del frente por zonas. Las zonas son relativas al recorte (que tiene el
 * aspecto fijo del documento). Calibrado el 21-nov-2026 con cédulas reales nuevas y anteriores (frente y reverso, foto y
 * escaneo; solo en local). 22-nov-2026: pasaporte dominicano (foto al revés, torcida y chica) y colombiano, y la cédula
 * escaneada con frente y reverso en una hoja: si el recorte no basta se busca la MRZ girando y enderezando, en los
 * documentos que se encuentren en la imagen original y en el reverso que venga en la misma hoja.
 */
const MRZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<';
/** Pasaporte: la franja inferior de la hoja de datos, donde van las 2 líneas MRZ. */
export const ZONA_MRZ = [0, 0.66, 1, 0.34] as const;
/** Cédula: franja superior derecha, donde va el número (respaldo del OCR completo). */
export const ZONA_NUM_CEDULA = [0.22, 0.1, 0.78, 0.26] as const;

export type Fase = 'motor' | 'barras' | 'mrz' | 'frente' | 'buscar';
export const TEXTO_FASE: Record<Fase, string> = {
  motor: 'Preparando el lector (la primera vez se descarga; luego queda guardado)…',
  barras: 'Buscando el código de barras…',
  mrz: 'Leyendo la zona MRZ del pasaporte…',
  frente: 'Leyendo los datos del frente…',
  buscar: 'Buscando la zona de lectura (probando orientaciones)…',
};
/** La imagen completa y el marco elegido: para buscar en el resto de la foto si el recorte no basta. */
export interface Contexto { original: HTMLCanvasElement; marco: Rect }
const bien = (l: LecturaDoc | null, campo: string) => !!l && !!l.datos[campo as keyof LecturaDoc['datos']] && !l.dudosos.includes(campo as never);

const vacia = (l: LecturaDoc | null) => !l || !Object.keys(l.datos).filter((k) => k !== 'nacionalidad').length;

async function pasaporte(rec: HTMLCanvasElement, fase: (f: Fase) => void, ctx?: Contexto): Promise<LecturaDoc | null> {
  fase('mrz');
  const franja = await textoOcr(preparar(zona(rec, ZONA_MRZ), true), { permitidos: MRZ, psm: '6' });
  let r = leerMrz(franja);
  if (bien(r, 'pasaporte')) return r;
  // Recorte flojo, foto torcida o al revés: se busca la MRZ en el recorte y, luego, en los documentos de la imagen completa
  fase('buscar');
  const candidatos = [() => rec, ...(ctx ? ubicarDocumentos(ctx.original).slice(0, 2).map((d) => () => recortar(ctx.original, d, 1800)) : []), ...(ctx ? [() => ctx.original] : [])];
  for (const c of candidatos) {
    const l = await buscarMrz(c());
    if (l && (!r || l.dudosos.length < r.dudosos.length)) r = l;
    if (bien(r, 'pasaporte')) break;
  }
  return r;
}

async function cedula(rec: HTMLCanvasElement, fase: (f: Fase) => void, ctx?: Contexto): Promise<LecturaDoc | null> {
  fase('barras');
  const codigos = await leerCodigos(rec).catch(() => [] as string[]);
  const barras = codigos.map((c) => leerBarrasCedula(c)).find(Boolean) ?? null;
  fase('frente');
  const img = preparar(rec);
  const texto = await textoOcr(img, { psm: '3' });
  const numero = await textoOcr(preparar(zona(rec, ZONA_NUM_CEDULA), true), { permitidos: '0123456789-', psm: '6' }).catch(() => '');
  let ocr = leerTextoCedula(texto, numero);
  // Segunda pasada en «texto disperso» si faltan datos: en las pruebas con cédulas reales recupera el nombre que la
  // primera pierde (frente escaneado en papel y el nombre de abajo de la cédula anterior). Manda la que tenga menos dudas.
  if (ocr.dudosos.some((d) => d === 'nombre' || d === 'apellido' || d === 'fechaNacimiento')) {
    const otra = leerTextoCedula(await textoOcr(img, { psm: '11' }), numero);
    ocr = otra.dudosos.length < ocr.dudosos.length ? unirLecturas(otra, ocr) : unirLecturas(ocr, otra);
  }
  // Reverso (cédula nueva y anterior): zona MRZ de 3 líneas con la cédula (validada con el dígito de la JCE), nombres,
  // fechas y sexo. Si la cédula del reverso no cuadra, manda la del frente.
  const mrz = leerMrz(texto);
  if (mrz?.dudosos.includes('cedula')) {
    delete mrz.datos.cedula;
    mrz.dudosos = mrz.dudosos.filter((d) => d !== 'cedula');
  }
  let r = unirLecturas(mrz ?? ocr, mrz ? ocr : null);
  if (barras) r = unirLecturas(barras, r);
  // Faltan datos: el reverso (zona MRZ) puede estar en la misma hoja (escaneo con los dos lados) o el recorte vino girado
  if (!bien(r, 'cedula') || !bien(r, 'nombre') || !bien(r, 'fechaNacimiento')) {
    fase('buscar');
    for (const c of [...(ctx ? otrosDocumentos(ctx.original, ctx.marco) : []), rec]) {
      const l = await buscarMrz(c, 8);
      if (l && !l.dudosos.includes('cedula')) { r = unirLecturas(l, r); break; }
    }
  }
  return vacia(r) ? null : r;
}

/** Lee el recorte. null si no se pudo sacar ningún dato (se ofrece escribirlos a mano). */
export async function leerDocumento(rec: HTMLCanvasElement, tipo: TipoDocLector, fase: (f: Fase) => void, avanceMotor?: (pct: number) => void, ctx?: Contexto): Promise<LecturaDoc | null> {
  fase('motor');
  await motorOcr(avanceMotor);
  return tipo === 'pasaporte' ? pasaporte(rec, fase, ctx) : cedula(rec, fase, ctx);
}
