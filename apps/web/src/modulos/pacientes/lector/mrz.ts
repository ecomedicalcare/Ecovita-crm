import { leerMrz, type LecturaDoc } from '@ecovita/shared';
import { girar, lienzo, preparar, zona } from './imagen';
import { textoOcr } from './motor';

/**
 * Búsqueda de la zona de lectura (MRZ) sin depender del recorte (calibrado el 22-nov-2026 con un pasaporte dominicano
 * fotografiado al revés y en baja resolución, uno colombiano y una cédula escaneada en hoja carta; solo en local).
 * Se prueban franjas a distintas alturas, el documento al derecho y de cabeza (y de lado si es vertical) y, si la mejor
 * franja casi se lee, se endereza unos grados. Gana la lectura con más dígitos de control buenos.
 */
const MRZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<';
const ok = (l: LecturaDoc | null) => !!l && !l.dudosos.some((d) => d === 'pasaporte' || d === 'cedula' || d === 'fechaNacimiento');
const puntos = (l: LecturaDoc | null) => (l ? 10 - l.dudosos.length + Object.keys(l.datos).length : -1);

/** Gira unos grados (enderezar la MRZ de una foto torcida). */
export function inclinar(src: HTMLCanvasElement, grados: number): HTMLCanvasElement {
  const c = lienzo(src.width, src.height), x = c.getContext('2d')!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.translate(c.width / 2, c.height / 2); x.rotate((grados * Math.PI) / 180); x.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

/**
 * Inclinación del texto en grados (−6…6), sin OCR: se gira una copia pequeña en blanco y negro y gana el ángulo cuyas
 * filas quedan más «rayadas» (mayor varianza de la proyección horizontal: las líneas de texto alineadas).
 */
export function inclinacion(src: HTMLCanvasElement): number {
  const k = Math.min(1, 700 / src.width), chica = lienzo(src.width * k, src.height * k);
  chica.getContext('2d')!.drawImage(src, 0, 0, chica.width, chica.height);
  const bn = preparar(chica, true);
  let mejor = 0, maxV = -1, v0 = 0;
  for (let g = -6; g <= 6; g += 0.75) {
    const r = inclinar(bn, g), x = r.getContext('2d', { willReadFrequently: true })!, d = x.getImageData(0, 0, r.width, r.height).data;
    const filas = new Float64Array(r.height);
    for (let y = 0; y < r.height; y++) { let n = 0; for (let i = y * r.width * 4; i < (y + 1) * r.width * 4; i += 4) if (d[i]! < 128) n++; filas[y] = n; }
    const m = filas.reduce((a, b) => a + b, 0) / filas.length, v = filas.reduce((a, b) => a + (b - m) ** 2, 0);
    if (g === 0) v0 = v;
    if (v > maxV) (maxV = v), (mejor = g);
  }
  // En el borde del rango o con poca ganancia no es texto torcido (es la tapa, una sombra…): no se endereza
  return Math.abs(mejor) >= 6 || maxV < v0 * 1.1 ? 0 : mejor;
}

/** Una franja: primero en gris (lee mejor las fotos) y, si casi sale, en blanco y negro (mejor en escaneos). */
async function leerFranja(c: HTMLCanvasElement) {
  const t = await textoOcr(preparar(c), { permitidos: MRZ, psm: '6' });
  let l = leerMrz(t), menores = (t.match(/</g) ?? []).length;
  if (!ok(l) && menores >= 4) {
    const t2 = await textoOcr(preparar(c, true), { permitidos: MRZ, psm: '6' }), l2 = leerMrz(t2);
    if (puntos(l2) > puntos(l)) l = l2;
    menores = Math.max(menores, (t2.match(/</g) ?? []).length);
  }
  return { l, menores };
}

/** Franjas de abajo hacia arriba (la MRZ va al pie de la hoja de datos y del reverso de la cédula). */
const FRANJAS: [number, number][] = [[0.64, 0.36], [0.78, 0.22], [0.7, 0.2], [0.6, 0.2], [0.5, 0.2], [0.4, 0.2]];

export async function buscarMrz(original: HTMLCanvasElement, limite = 14): Promise<LecturaDoc | null> {
  const g0 = inclinacion(original), base = Math.abs(g0) >= 0.75 ? inclinar(original, g0) : original;
  const giros = [base, girar(girar(base))];
  if (base.height > base.width) giros.push(girar(base), girar(girar(girar(base))));
  let mejor: LecturaDoc | null = null, casi: { c: HTMLCanvasElement; z: [number, number]; n: number } | null = null, n = 0;
  for (const c of giros) {
    for (const [y, h] of FRANJAS) {
      if (++n > limite) break;
      const z = zona(c, [0, y, 1, h]), r = await leerFranja(z);
      if (puntos(r.l) > puntos(mejor)) mejor = r.l;
      if (ok(r.l)) return r.l;
      if (r.menores >= 8 && (!casi || r.menores > casi.n)) casi = { c, z: [y, h], n: r.menores };
    }
  }
  // La franja con más «<» casi se leyó: se prueba enderezándola
  if (casi) for (const g of [-2.5, 2.5, -5, 5, -1.2, 1.2]) {
    const r = await leerFranja(zona(inclinar(casi.c, g), [0, casi.z[0] - 0.04, 1, casi.z[1] + 0.08]));
    if (puntos(r.l) > puntos(mejor)) mejor = r.l;
    if (ok(r.l)) return r.l;
  }
  return mejor;
}
