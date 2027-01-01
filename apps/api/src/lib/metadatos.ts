/**
 * Quita de una foto lo que no es la imagen: ubicación GPS, equipo, hora, autor y miniaturas (EXIF, XMP, IPTC y textos).
 * N3-02 (auditoría, 1-ene-2027). No se recomprime nada: los píxeles quedan idénticos. Del JPG se conserva solo la
 * orientación, para que una foto de teléfono no quede acostada, y el perfil de color. Lo que no se entiende se deja igual.
 */
export function sinMetadatos(b: Buffer, ext: string): Buffer {
  try {
    if (ext === 'jpg') return jpg(b);
    if (ext === 'png') return png(b);
    if (ext === 'webp') return webp(b);
  } catch (e) {
    if (!(e instanceof RangeError)) throw e; // archivo recortado: se guarda como llegó
  }
  return b;
}

const EXIF = Buffer.from('Exif\0\0', 'latin1');

/** Orientación (1 a 8) que dice el bloque EXIF, o 1. */
function orientacion(seg: Buffer): number {
  const t = seg.subarray(6), ii = t.toString('latin1', 0, 2) === 'II';
  const u16 = (i: number) => (ii ? t.readUInt16LE(i) : t.readUInt16BE(i)), u32 = (i: number) => (ii ? t.readUInt32LE(i) : t.readUInt32BE(i));
  try {
    const d = u32(4), n = u16(d);
    for (let k = 0; k < n; k++) if (u16(d + 2 + k * 12) === 0x0112) { const o = u16(d + 2 + k * 12 + 8); return o >= 1 && o <= 8 ? o : 1; }
  } catch { /* EXIF dañado: sin orientación */ }
  return 1;
}

/** Bloque EXIF mínimo con una sola etiqueta: la orientación. */
function soloOrientacion(o: number): Buffer {
  const c = Buffer.from('4d4d002a00000008000101120003000000010000000000000000', 'hex');
  c.writeUInt16BE(o, 18);
  const largo = Buffer.alloc(2);
  largo.writeUInt16BE(2 + EXIF.length + c.length);
  return Buffer.concat([Buffer.from([0xff, 0xe1]), largo, EXIF, c]);
}

function jpg(b: Buffer): Buffer {
  const partes: Buffer[] = [];
  let i = 2, giro = 1;
  while (i + 4 <= b.length && b[i] === 0xff) {
    const m = b[i + 1]!;
    if (m === 0xda) break; // empieza la imagen: lo demás se copia tal cual
    const fin = i + 2 + b.readUInt16BE(i + 2), dato = b.subarray(i + 4, fin);
    if (fin > b.length) return b;
    const esExif = m === 0xe1 && dato.subarray(0, 6).equals(EXIF);
    if (esExif) giro = orientacion(dato);
    // APP1 (EXIF y XMP), APP2 de miniaturas múltiples (MPF), APP13 (IPTC) y comentarios
    const fuera = m === 0xe1 || m === 0xed || m === 0xfe || (m === 0xe2 && dato.toString('latin1', 0, 3) === 'MPF');
    if (!fuera) partes.push(b.subarray(i, fin));
    i = fin;
  }
  return Buffer.concat([b.subarray(0, 2), ...(giro > 1 ? [soloOrientacion(giro)] : []), ...partes, b.subarray(i)]);
}

const PNG_FUERA = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);
function png(b: Buffer): Buffer {
  const partes = [b.subarray(0, 8)];
  let i = 8;
  while (i + 12 <= b.length) {
    const fin = i + 12 + b.readUInt32BE(i), tipo = b.toString('latin1', i + 4, i + 8);
    if (fin > b.length) return b;
    if (!PNG_FUERA.has(tipo)) partes.push(b.subarray(i, fin));
    i = fin;
    if (tipo === 'IEND') return Buffer.concat(partes);
  }
  return b;
}

function webp(b: Buffer): Buffer {
  const partes: Buffer[] = [];
  let i = 12;
  while (i + 8 <= b.length) {
    const tipo = b.toString('latin1', i, i + 4), n = b.readUInt32LE(i + 4), fin = i + 8 + n + (n % 2);
    if (i + 8 + n > b.length) return b;
    if (tipo !== 'EXIF' && tipo !== 'XMP ') {
      const t = Buffer.from(b.subarray(i, fin));
      if (tipo === 'VP8X') t[8]! &= ~0x0c; // ya no hay EXIF ni XMP que anunciar
      partes.push(t);
    }
    i = fin;
  }
  const r = Buffer.concat([b.subarray(0, 12), ...partes]);
  r.writeUInt32LE(r.length - 8, 4);
  return r;
}
