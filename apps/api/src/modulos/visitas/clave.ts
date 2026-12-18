import { randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { ALFABETO_CLAVE, LARGO_CLAVE } from '@ecovita/shared';

/**
 * qr-2a (V2, Carlos, 18-dic-2026): la clave del ticket. Se genera al azar con el alfabeto sin letras confusas y solo se
 * guarda su huella scrypt con sal propia: nadie puede leerla después. Reimprimir genera una clave nueva.
 */
export function generarClave(): string {
  let c = '';
  for (let i = 0; i < LARGO_CLAVE; i++) c += ALFABETO_CLAVE[randomInt(ALFABETO_CLAVE.length)];
  return c;
}

const N = 16384, LARGO = 32;
/** Huella `s1$<sal>$<scrypt>` (hex). */
export function huellaClave(clave: string): string {
  const sal = randomBytes(16);
  return ['s1', sal.toString('hex'), scryptSync(clave, sal, LARGO, { N }).toString('hex')].join('$');
}

/** Compara en tiempo constante; false con una huella mal formada. */
export function claveCoincide(clave: string, huella: string | null | undefined): boolean {
  const [v, sal, h] = String(huella ?? '').split('$');
  if (v !== 's1' || !sal || !h) return false;
  const a = scryptSync(clave, Buffer.from(sal, 'hex'), LARGO, { N }), b = Buffer.from(h, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
