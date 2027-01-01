/** El dictado del navegador: lo usan Gasto Express y el micrófono de Eco. El audio lo entiende el servicio del propio navegador (Google o Apple). */
type Res = { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> };
type SR = { new (): { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; abort: () => void; onresult: (e: Res) => void; onstart: () => void; onend: () => void; onerror: (e: { error: string }) => void } };
const W = globalThis as unknown as { SpeechRecognition?: SR; webkitSpeechRecognition?: SR };
export const hayDictado = () => Boolean(W.SpeechRecognition ?? W.webkitSpeechRecognition);

/** Empieza a escuchar en español dominicano; devuelve cómo pararlo. Con `seguido: false` termina solo cuando la persona se calla. */
export function escuchar(alTexto: (t: string, final: boolean) => void, alTerminar: (error?: string, codigo?: string) => void, { seguido = true, alEmpezar }: { seguido?: boolean; /** Ya tiene permiso y escucha. */ alEmpezar?: () => void } = {}) {
  const R = W.SpeechRecognition ?? W.webkitSpeechRecognition;
  if (!R) { alTerminar('Este navegador no permite dictar. Usa «Escribir» (el micrófono del teclado también sirve).'); return { parar: () => undefined, cancelar: () => undefined }; }
  const r = new R();
  let fin = '', error: string | undefined, codigo: string | undefined;
  r.lang = 'es-DO'; r.continuous = seguido; r.interimResults = true;
  r.onresult = (e) => {
    let parcial = '';
    for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]!; if (x.isFinal) fin += `${x[0].transcript} `; else parcial += x[0].transcript; }
    alTexto(`${fin}${parcial}`.trim(), !parcial);
  };
  r.onerror = (e) => { codigo = e.error; error = e.error === 'not-allowed' ? 'No hay permiso para usar el micrófono.' : e.error === 'no-speech' ? 'No se escuchó nada.' : undefined; };
  r.onstart = () => alEmpezar?.();
  r.onend = () => alTerminar(error, codigo);
  r.start();
  return { parar: () => r.stop(), cancelar: () => { r.onend = () => undefined; r.abort(); } };
}
