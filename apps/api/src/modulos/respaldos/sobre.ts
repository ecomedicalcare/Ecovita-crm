import { createCipheriv, createHash, createPublicKey, diffieHellman, generateKeyPairSync, hkdfSync, randomBytes, type KeyObject } from 'node:crypto';
import { Transform } from 'node:stream';

/**
 * El sobre cifrado de un respaldo (res-1). El servidor solo tiene la clave PÚBLICA: por cada archivo crea una clave
 * efímera X25519, saca de las dos una clave AES-256 (HKDF-SHA256) y cifra en flujo con GCM. Sin la clave de recuperación
 * no se abre, ni desde el propio servidor. Lo abre tools/respaldos/sobre.mjs, que tiene el mismo formato:
 *   «ECORESP1» · pública efímera (32) · pública del respaldo (32) · iv (12) · datos cifrados · sello GCM (16)
 * La cabecera entra como AAD: si se cambia un solo byte del archivo, no abre.
 */
export const MAGIA = Buffer.from('ECORESP1', 'latin1');
/** Magia, pública efímera, pública del respaldo e iv; y el sello GCM del final. */
export const LARGO_CABECERA = 8 + 32 + 32 + 12, LARGO_SELLO = 16;
/** Lo que abre UN archivo. Solo para probarlo recién hecho (res-3): nunca se guarda ni se escribe en ningún lado. */
export interface Llave { clave: Buffer; iv: Buffer; cabecera: Buffer }
const INFO = 'ecognia-respaldo-1';
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

const cruda = (k: KeyObject) => Buffer.from(k.export({ format: 'jwk' }).x!, 'base64url');
const publicaDe = (b: Buffer) => createPublicKey({ key: { kty: 'OKP', crv: 'X25519', x: b.toString('base64url') }, format: 'jwk' });

export function base32(b: Buffer): string {
  let bits = 0, n = 0, s = '';
  for (const x of b) {
    n = (n << 8) | x;
    bits += 8;
    while (bits >= 5) { s += B32[(n >>> (bits - 5)) & 31]; bits -= 5; }
    n &= (1 << bits) - 1;
  }
  return bits ? s + B32[(n << (5 - bits)) & 31] : s;
}

/** 8 letras para reconocer una clave (en la pantalla, en el papel y en el archivo). */
export const huellaDe = (publica: string) => base32(createHash('sha256').update(Buffer.from(publica, 'base64url')).digest()).slice(0, 8);

/**
 * Pareja nueva. `recuperacion` = la privada (32 bytes) + 2 de control, en grupos de 5 letras para copiarla a mano. Se
 * enseña una vez y no se guarda.
 */
export function parejaNueva(): { publica: string; huella: string; recuperacion: string } {
  const { publicKey, privateKey } = generateKeyPairSync('x25519');
  const d = Buffer.from(privateKey.export({ format: 'jwk' }).d!, 'base64url');
  const control = createHash('sha256').update(d).digest().subarray(0, 2);
  const publica = cruda(publicKey).toString('base64url');
  return { publica, huella: huellaDe(publica), recuperacion: base32(Buffer.concat([d, control])).match(/.{1,5}/g)!.join('-') };
}

/** Transform que cifra lo que le llega para el dueño de `publica`. `alAbrir` recibe la llave de este archivo. */
export function cifrador(publica: string, alAbrir?: (l: Llave) => void): Transform {
  const destino = Buffer.from(publica, 'base64url');
  const ef = generateKeyPairSync('x25519'), efimera = cruda(ef.publicKey), iv = randomBytes(12);
  const secreto = diffieHellman({ privateKey: ef.privateKey, publicKey: publicaDe(destino) });
  const clave = Buffer.from(hkdfSync('sha256', secreto, Buffer.concat([efimera, destino]), INFO, 32));
  const cabecera = Buffer.concat([MAGIA, efimera, destino, iv]);
  const c = createCipheriv('aes-256-gcm', clave, iv);
  c.setAAD(cabecera);
  alAbrir?.({ clave, iv, cabecera });
  let abierto = false;
  const abrir = (t: Transform) => { if (!abierto) { abierto = true; t.push(cabecera); } };
  return new Transform({
    transform(b: Buffer, _e, listo) { abrir(this); listo(null, c.update(b)); },
    flush(listo) { abrir(this); this.push(c.final()); listo(null, c.getAuthTag()); },
  });
}
