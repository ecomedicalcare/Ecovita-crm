/**
 * Preparar una imagen en el navegador antes de subirla (lim-5): recorte y tamaño máximo, para que al servidor llegue
 * algo liviano (menos de 1 MB) y con la forma correcta.
 * - Foto: recorte cuadrado al centro, 600 px, JPG (no necesita transparencia y pesa poco).
 * - Firma y sello: sin recorte, lado mayor 900 px, PNG (conserva el fondo transparente para los PDF).
 */
export type FormaImagen = 'foto' | 'firma' | 'sello';
const MAX_ENTRADA = 15 * 1024 * 1024,
  MAX_SALIDA = 1_000_000;
export const TIPOS_IMAGEN = 'image/png,image/jpeg,image/webp';

export async function prepararImagen(f: File, forma: FormaImagen): Promise<string> {
  if (!/^image\/(png|jpeg|webp)$/.test(f.type)) throw new Error('Elige una imagen PNG, JPG o WEBP.');
  if (f.size > MAX_ENTRADA) throw new Error('La imagen pasa de 15 MB. Elige una más liviana.');
  const bm = await createImageBitmap(f).catch(() => {
    throw new Error('No se pudo leer la imagen. Prueba con otra.');
  });
  const foto = forma === 'foto';
  const lado = Math.min(bm.width, bm.height);
  const [sx, sy, sw, sh] = foto
    ? [(bm.width - lado) / 2, (bm.height - lado) / 2, lado, lado]
    : [0, 0, bm.width, bm.height];
  let max = foto ? 600 : 900;
  try {
    for (;;) {
      const k = Math.min(1, max / Math.max(sw, sh));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(sw * k));
      c.height = Math.max(1, Math.round(sh * k));
      c.getContext('2d')!.drawImage(bm, sx, sy, sw, sh, 0, 0, c.width, c.height);
      const b64 = c.toDataURL(foto ? 'image/jpeg' : 'image/png', 0.86).split(',')[1]!;
      if ((b64.length * 3) / 4 <= MAX_SALIDA || max <= 200) return b64;
      max = Math.round(max * 0.75); // todavía pesada: se achica un poco más
    }
  } finally {
    bm.close();
  }
}
