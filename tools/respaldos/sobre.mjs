// Abre el sobre de un respaldo (res-1). Mismo formato que apps/api/src/modulos/respaldos/sobre.ts, escrito aparte y sin
// dependencias, para poder abrir un respaldo aunque Ecognia ya no exista.
import { createDecipheriv, createHash, createPrivateKey, createPublicKey, diffieHellman, hkdfSync } from 'node:crypto';
import fs from 'node:fs';
import { StringDecoder } from 'node:string_decoder';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGunzip } from 'node:zlib';

const CABECERA = 8 + 32 + 32 + 12, SELLO = 16;
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const publicaDe = (b) => createPublicKey({ key: { kty: 'OKP', crv: 'X25519', x: b.toString('base64url') }, format: 'jwk' });
export const huellaDe = (cruda) => base32(createHash('sha256').update(cruda).digest()).slice(0, 8);

function base32(b) {
  let s = '', bits = 0, n = 0;
  for (const x of b) { n = (n << 8) | x; bits += 8; while (bits >= 5) { s += B32[(n >>> (bits - 5)) & 31]; bits -= 5; } n &= (1 << bits) - 1; }
  return bits ? s + B32[(n << (5 - bits)) & 31] : s;
}

/** Clave de recuperación escrita (con o sin guiones y espacios) → clave privada. Avisa si hay una letra mal copiada. */
export function leerClave(texto) {
  const t = texto.toUpperCase().replace(/[\s-]/g, '').replace(/0/g, 'O').replace(/1/g, 'I').replace(/8/g, 'B');
  if (!/^[A-Z2-7]{55}$/.test(t)) throw new Error('La clave de recuperación tiene 11 grupos de 5 letras: revisa que esté completa.');
  const b = Buffer.alloc(34);
  let bits = 0, n = 0, i = 0;
  for (const l of t) { n = (n << 5) | B32.indexOf(l); bits += 5; if (bits >= 8 && i < 34) { b[i++] = (n >>> (bits - 8)) & 255; bits -= 8; } n &= (1 << bits) - 1; }
  const d = b.subarray(0, 32);
  if (!createHash('sha256').update(d).digest().subarray(0, 2).equals(b.subarray(32))) throw new Error('La clave de recuperación tiene una letra equivocada.');
  return createPrivateKey({ key: Buffer.concat([Buffer.from('302e020100300506032b656e04220420', 'hex'), d]), format: 'der', type: 'pkcs8' });
}

/** Descifra y descomprime hacia `destino`. Lanza si la clave no es la suya o si el archivo cambió. */
export async function abrir(ruta, privada, destino) {
  const { size } = fs.statSync(ruta);
  if (size < CABECERA + SELLO) throw new Error('El archivo está incompleto.');
  const fd = fs.openSync(ruta, 'r'), cab = Buffer.alloc(CABECERA), sello = Buffer.alloc(SELLO);
  fs.readSync(fd, cab, 0, CABECERA, 0);
  fs.readSync(fd, sello, 0, SELLO, size - SELLO);
  fs.closeSync(fd);
  if (cab.subarray(0, 8).toString('latin1') !== 'ECORESP1') throw new Error('El archivo no es un respaldo de Ecognia.');
  const efimera = cab.subarray(8, 40), dueno = cab.subarray(40, 72), iv = cab.subarray(72);
  const mia = Buffer.from(createPublicKey(privada).export({ format: 'jwk' }).x, 'base64url');
  if (!mia.equals(dueno)) throw new Error(`Este respaldo se abre con la clave ${huellaDe(dueno)} y la que diste es la ${huellaDe(mia)}.`);
  const secreto = diffieHellman({ privateKey: privada, publicKey: publicaDe(efimera) });
  const d = createDecipheriv('aes-256-gcm', Buffer.from(hkdfSync('sha256', secreto, cab.subarray(8, 72), 'ecognia-respaldo-1', 32)), iv, { authTagLength: SELLO });
  d.setAAD(cab);
  d.setAuthTag(sello);
  const cuerpo = fs.createReadStream(ruta, { start: CABECERA, end: size - SELLO - 1 });
  const descifrar = new Transform({
    transform(b, _e, ok) { ok(null, d.update(b)); },
    flush(ok) { try { ok(null, d.final()); } catch { ok(new Error('El respaldo está dañado o fue alterado: no se puede usar.')); } },
  });
  await pipeline(cuerpo, descifrar, createGunzip(), destino);
}

/** Líneas separadas solo por «\n»: desde Node 24 readline también corta en U+2028 y U+2029, que sí salen en notas pegadas. */
async function* lineas(flujo) {
  const texto = new StringDecoder('utf8');
  let resto = [];
  for await (const b of flujo) {
    const partes = texto.write(b).split('\n');
    if (partes.length === 1) { resto.push(partes[0]); continue; }
    yield resto.join('') + partes[0];
    for (let i = 1; i < partes.length - 1; i++) yield partes[i];
    resto = [partes.at(-1)];
  }
  const fin = resto.join('') + texto.end();
  if (fin) yield fin;
}

/**
 * Lee un respaldo línea por línea: `usar(linea, texto)` recibe un objeto (cabecera, tabla, secuencias, fin) o un arreglo
 * (una fila). El sello se comprueba al final, así que quien escriba debe poder deshacerlo todo si esto lanza.
 */
export async function recorrer(ruta, privada, usar) {
  const { PassThrough } = await import('node:stream');
  const paso = new PassThrough();
  const abriendo = abrir(ruta, privada, paso);
  abriendo.catch((e) => paso.destroy(e));
  let fin = null, tabla = null;
  const cuenta = {};
  try {
    for await (const l of lineas(paso)) {
      if (!l) continue;
      const x = JSON.parse(l), v = Array.isArray(x) ? null : x;
      if (v?.tabla) cuenta[tabla = v.tabla] = 0;
      if (!v) cuenta[tabla]++;
      if (v?.fin) fin = v;
      await usar(v, l);
    }
  } finally {
    paso.resume();
  }
  await abriendo;
  if (!fin) throw new Error('El respaldo está cortado: le falta el final.');
  for (const [t, n] of Object.entries(fin.porTabla)) if (cuenta[t] !== n) throw new Error(`El respaldo no cuadra: ${t} debe traer ${n} filas y trae ${cuenta[t] ?? 0}.`);
  return fin;
}
