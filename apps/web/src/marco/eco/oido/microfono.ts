/**
 * eco-13 · Graba lo que dice la persona hasta que se calla (o toca el botón). Lo grabado solo existe en memoria: se manda a pasar a
 * texto (`index.ts`) y se olvida.
 */
const CADA_MS = 60, CALLADO_MS = 1400, SIN_VOZ_MS = 7000, TOPE_MS = 25_000, HABLO_MS = 180, HZ = 16_000;
export interface Grabacion {
  /** Lo que se dijo, a 16 kHz; `null` si no se oyó a nadie o se canceló. */
  fin: Promise<Float32Array<ArrayBuffer> | null>;
  terminar: () => void;
  cancelar: () => void;
}

export async function grabar(alNivel: (n: number) => void): Promise<Grabacion> {
  const ctx = new AudioContext();
  let flujo: MediaStream;
  try { flujo = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
  catch (e) { void ctx.close(); throw e; }
  // Pase lo que pase, el micrófono no se queda abierto
  const soltar = () => { flujo.getTracks().forEach((p) => p.stop()); void ctx.close().catch(() => undefined); };
  try {
    // Algunos navegadores nunca contestan: no se espera más de un segundo
    await Promise.race([ctx.resume().catch(() => undefined), new Promise((r) => setTimeout(r, 1000))]);
    return escuchar(ctx, flujo, soltar, alNivel);
  } catch (e) { soltar(); throw e; }
}

function escuchar(ctx: AudioContext, flujo: MediaStream, soltar: () => void, alNivel: (n: number) => void): Grabacion {
  const oye = ctx.createAnalyser(), onda = new Float32Array(new ArrayBuffer(4 * 1024)), cinta = new MediaRecorder(flujo), partes: Blob[] = [];
  oye.fftSize = 1024;
  ctx.createMediaStreamSource(flujo).connect(oye);
  const t0 = performance.now();
  let piso = 0.02, hablo = 0, ultima = t0, antes = t0, vale = true;
  cinta.start();
  const parar = () => { if (cinta.state !== 'inactive') cinta.stop(); };
  const reloj = setInterval(() => {
    oye.getFloatTimeDomainData(onda);
    // En un equipo lento las revisiones llegan tarde: cuenta el tiempo que pasó, no cuántas fueron, o un «no» corto no se oye.
    // Con tope, para que un golpe suelto no pase por voz
    const t = performance.now(), paso = Math.min(t - antes, 2 * CADA_MS), f = Math.sqrt(onda.reduce((s, x) => s + x * x, 0) / onda.length);
    antes = t;
    // El ruido del cuarto: baja enseguida y sube despacio, para que una frase larga no pase por ruido
    piso = f < piso ? f : piso + (f - piso) * 0.01;
    // Sin permiso para medir (algunos Safari), termina con el toque
    if (ctx.state !== 'running') { hablo = HABLO_MS; ultima = t; } else if (f > Math.max(0.01, piso * 2.5)) { hablo += Math.max(paso, CADA_MS); ultima = t; }
    alNivel(Math.min(1, f * 8));
    if (t - t0 > TOPE_MS || (hablo >= HABLO_MS ? t - ultima > CALLADO_MS : t - t0 > SIN_VOZ_MS)) parar();
  }, CADA_MS);
  const fin = new Promise<Float32Array<ArrayBuffer> | null>((bien, mal) => {
    cinta.ondataavailable = ({ data }) => { if (data.size) partes.push(data); };
    cinta.onerror = () => parar();
    cinta.onstop = () => {
      clearInterval(reloj); alNivel(0);
      soltar();
      if (!vale || hablo < HABLO_MS || !partes.length) return bien(null);
      // Con `OfflineAudioContext` a 16 kHz el navegador lo convierte solo
      new Blob(partes, { type: cinta.mimeType }).arrayBuffer().then((b) => new OfflineAudioContext(1, 1, HZ).decodeAudioData(b)).then((a) => bien(a.getChannelData(0).slice()), mal);
    };
  });
  // Desconectaron el micrófono o le quitaron el permiso
  flujo.getTracks().forEach((p) => { p.onended = parar; });
  return { fin, terminar: parar, cancelar: () => { vale = false; parar(); } };
}
