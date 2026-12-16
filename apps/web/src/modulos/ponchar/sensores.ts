/** Ubicación y foto para marcar (pon-2a, D6 y D7). La foto se achica en el teléfono antes de subirla. */
export interface Ubicacion { lat: number; lng: number; precision_m: number }

export function ubicacion(): Promise<Ubicacion> {
  return new Promise((ok, mal) => {
    if (!('geolocation' in navigator)) { mal(new Error('Este navegador no da la ubicación: usa otro o pide una corrección.')); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, precision_m: p.coords.accuracy }),
      (e) => mal(new Error(e.code === 1 ? 'Permite la ubicación en el navegador para poder marcar.' : 'No se pudo leer la ubicación: sal a un lugar abierto y vuelve a intentarlo.')),
      { enableHighAccuracy: true, timeout: 20_000, maximumAge: 0 },
    );
  });
}

/** La foto en base64 (JPEG, lado mayor 640 px): unas decenas de KB, dentro del tope de la API. */
export async function fotoReducida(f: File): Promise<string> {
  const img = await createImageBitmap(f);
  const k = Math.min(1, 640 / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return c.toDataURL('image/jpeg', 0.7).split(',')[1]!;
}
