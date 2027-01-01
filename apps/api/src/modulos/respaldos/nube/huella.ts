/**
 * quickXorHash, la huella que OneDrive calcula de cada archivo (Microsoft Graph, `file.hashes.quickXorHash`). Con ella se
 * comprueba que lo que llegó es exactamente lo que se mandó, sin volver a bajarlo. Son 160 bits: cada byte entra con XOR
 * 11 bits más adelante que el anterior y al final se mezcla el largo en los últimos 8 bytes.
 */
export class QuickXor {
  private h = new Uint8Array(20);
  private bit = 0;
  private largo = 0;

  sumar(b: Uint8Array): this {
    const h = this.h;
    let bit = this.bit;
    for (let i = 0; i < b.length; i++) {
      const en = bit >> 3, corre = bit & 7, x = b[i]! << corre;
      h[en]! ^= x & 255;
      if (corre) h[en === 19 ? 0 : en + 1]! ^= x >> 8;
      bit += 11;
      if (bit >= 160) bit -= 160;
    }
    this.bit = bit;
    this.largo += b.length;
    return this;
  }

  base64(): string {
    const fin = Buffer.from(this.h), n = Buffer.alloc(8);
    n.writeBigUInt64LE(BigInt(this.largo));
    for (let i = 0; i < 8; i++) fin[12 + i]! ^= n[i]!;
    return fin.toString('base64');
  }
}
