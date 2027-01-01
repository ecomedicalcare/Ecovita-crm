import { describe, expect, it } from 'vitest';
import { sinMetadatos } from '../src/lib/metadatos';

const seg = (m: number, d: Buffer) => { const l = Buffer.alloc(2); l.writeUInt16BE(d.length + 2); return Buffer.concat([Buffer.from([0xff, m]), l, d]); };
const SECRETO = 'GPS 18.4861 -69.9312';
/** EXIF «II» con la orientación y, detrás, el dato que no debe quedar. */
const exif = (o: number) => {
  const c = Buffer.alloc(26);
  c.write('II', 0, 'latin1'); c.writeUInt16LE(42, 2); c.writeUInt32LE(8, 4); c.writeUInt16LE(1, 8);
  c.writeUInt16LE(0x0112, 10); c.writeUInt16LE(3, 12); c.writeUInt32LE(1, 14); c.writeUInt16LE(o, 18);
  return Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), c, Buffer.from(SECRETO)]);
};
const SOI = Buffer.from([0xff, 0xd8]), ICC = seg(0xe2, Buffer.from('ICC_PROFILE\0color')), IMAGEN = Buffer.from([0xff, 0xda, 0, 4, 1, 2, 9, 9, 9, 0xff, 0xd9]);
const jpg = (o: number) => Buffer.concat([SOI, seg(0xe1, exif(o)), ICC, seg(0xe2, Buffer.from(`MPF\0${SECRETO}`)), seg(0xed, Buffer.from(SECRETO)), seg(0xfe, Buffer.from(SECRETO)), IMAGEN]);

const trozo = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); return Buffer.concat([l, Buffer.from(t, 'latin1'), d, Buffer.alloc(4)]); };
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const riff = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32LE(d.length); return Buffer.concat([Buffer.from(t, 'latin1'), l, d, Buffer.alloc(d.length % 2)]); };

describe('fotos sin metadatos (N3-02)', () => {
  it('JPG derecho: quita ubicación y textos; la imagen y el color quedan iguales', () => {
    expect(sinMetadatos(jpg(1), 'jpg')).toEqual(Buffer.concat([SOI, ICC, IMAGEN]));
  });
  it('JPG girado: conserva solo la orientación', () => {
    const r = sinMetadatos(jpg(6), 'jpg');
    expect(r.includes(SECRETO)).toBe(false);
    expect(r.includes(IMAGEN)).toBe(true);
    expect(sinMetadatos(r, 'jpg')).toEqual(r); // se vuelve a leer la misma orientación
    expect(r.length).toBeGreaterThan(sinMetadatos(jpg(1), 'jpg').length);
  });
  it('PNG: quita los textos y el EXIF', () => {
    const ok = [PNG, trozo('IHDR', Buffer.alloc(13))], fin = [trozo('IDAT', Buffer.from([1, 2])), trozo('IEND', Buffer.alloc(0))];
    expect(sinMetadatos(Buffer.concat([...ok, trozo('eXIf', Buffer.from(SECRETO)), trozo('tEXt', Buffer.from(SECRETO)), ...fin]), 'png')).toEqual(Buffer.concat([...ok, ...fin]));
  });
  it('WEBP: quita EXIF y XMP, corrige el tamaño y las marcas', () => {
    const cab = Buffer.from('RIFF\0\0\0\0WEBP', 'latin1'), x = Buffer.alloc(10); x[0] = 0x1c;
    const r = sinMetadatos(Buffer.concat([cab, riff('VP8X', x), riff('VP8 ', Buffer.from([1, 2, 3])), riff('EXIF', Buffer.from(SECRETO)), riff('XMP ', Buffer.from(SECRETO))]), 'webp');
    expect(r.includes(SECRETO)).toBe(false);
    expect(r.readUInt32LE(4)).toBe(r.length - 8);
    expect(r[20]).toBe(0x10);
  });
  it('un archivo recortado o de otro tipo se deja como llegó', () => {
    const roto = Buffer.concat([SOI, Buffer.from([0xff, 0xe1, 0xff, 0xff, 1, 2])]), pdf = Buffer.from('%PDF-1.7 hola');
    expect(sinMetadatos(roto, 'jpg')).toBe(roto);
    expect(sinMetadatos(pdf, 'pdf')).toBe(pdf);
  });
});
