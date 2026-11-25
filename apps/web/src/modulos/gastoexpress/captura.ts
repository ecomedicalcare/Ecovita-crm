import { motorOcr } from '../pacientes/lector/motor';

/**
 * Captura de Gasto Express (gasto-express.js del CRM): la foto se reduce en el teléfono a JPG de 2000 px como máximo (se
 * pierde el EXIF con la ubicación GPS y pesa poco al subir); si no hay IA, se lee aquí mismo con Tesseract (el mismo motor
 * del lector de cédulas, sin CDN) y ese texto va a «interpretar». El dictado usa el reconocimiento de voz del navegador.
 */
export async function reducirFoto(f: File): Promise<{ blob: Blob; nombre: string; lienzo: HTMLCanvasElement | null }> {
  if (f.type === 'application/pdf') return { blob: f, nombre: f.name || 'comprobante.pdf', lienzo: null };
  const bmp = await createImageBitmap(f).catch(() => null);
  if (!bmp) return { blob: f, nombre: f.name || 'comprobante.jpg', lienzo: null };
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.82));
  return { blob: blob ?? f, nombre: 'comprobante.jpg', lienzo: c };
}

/** Texto de la foto con el OCR local (español). */
export async function ocrLocal(c: HTMLCanvasElement, avance?: (pct: number) => void): Promise<string> {
  const w = await motorOcr(avance);
  await w.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '4' as never, preserve_interword_spaces: '1' });
  return (await w.recognize(c)).data.text;
}

type Res = { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> };
type SR = { new (): { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; abort: () => void; onresult: (e: Res) => void; onend: () => void; onerror: (e: { error: string }) => void } };
const W = window as unknown as { SpeechRecognition?: SR; webkitSpeechRecognition?: SR };
export const hayDictado = () => Boolean(W.SpeechRecognition ?? W.webkitSpeechRecognition);

/** Empieza a escuchar en español dominicano; devuelve cómo pararlo. */
export function escuchar(alTexto: (t: string, final: boolean) => void, alTerminar: (error?: string) => void) {
  const R = W.SpeechRecognition ?? W.webkitSpeechRecognition;
  if (!R) { alTerminar('Este navegador no permite dictar. Usa «Escribir» (el micrófono del teclado también sirve).'); return { parar: () => undefined, cancelar: () => undefined }; }
  const r = new R();
  let fin = '', error: string | undefined;
  r.lang = 'es-DO'; r.continuous = true; r.interimResults = true;
  r.onresult = (e) => {
    let parcial = '';
    for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]!; if (x.isFinal) fin += `${x[0].transcript} `; else parcial += x[0].transcript; }
    alTexto(`${fin}${parcial}`.trim(), !parcial);
  };
  r.onerror = (e) => { error = e.error === 'not-allowed' ? 'No hay permiso para usar el micrófono.' : e.error === 'no-speech' ? 'No se escuchó nada.' : undefined; };
  r.onend = () => alTerminar(error);
  r.start();
  return { parar: () => r.stop(), cancelar: () => { r.onend = () => undefined; r.abort(); } };
}
