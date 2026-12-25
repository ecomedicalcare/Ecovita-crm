import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * pacs-d5a · la salida de video del equipo (HDMI, VGA o S-Video) entra por una capturadora USB, que el navegador ve como
 * una cámara. Este hook abre la entrada elegida (se recuerda en este equipo), toma cuadros en PNG y graba clips en MP4.
 * Los clips solo se graban si el navegador sabe hacer MP4 (Chrome o Edge al día); los demás toman solo imágenes.
 */
const CLAVE = 'pacsCapturaEntrada', MAX_S = 60;
export const MIME_MP4 = typeof MediaRecorder === 'undefined' ? '' : ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4'].find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
const leer = () => { try { return localStorage.getItem(CLAVE) ?? ''; } catch { return ''; } };

export function useCaptura(abierto: boolean) {
  const video = useRef<HTMLVideoElement>(null), grabador = useRef<MediaRecorder | null>(null), tope = useRef(0);
  const [entradas, setEntradas] = useState<MediaDeviceInfo[]>([]), [entrada, setEntradaE] = useState(leer);
  const [stream, setStream] = useState<MediaStream | null>(null), [error, setError] = useState(''), [grabando, setGrabando] = useState(0);
  const setEntrada = (id: string) => { setEntradaE(id); try { localStorage.setItem(CLAVE, id); } catch { /* sin almacenamiento */ } };

  useEffect(() => {
    if (!abierto) return undefined;
    let vivo = true, s: MediaStream | null = null;
    setError('');
    (async () => {
      try {
        s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { ...(entrada ? { deviceId: { exact: entrada } } : {}), width: { ideal: 1920 }, height: { ideal: 1080 } } });
        if (!vivo) { s.getTracks().forEach((t) => t.stop()); return; }
        setStream(s);
        if (video.current) video.current.srcObject = s;
        setEntradas((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'));
      } catch (e) {
        const n = (e as DOMException).name;
        if (n === 'OverconstrainedError' && entrada) { setEntrada(''); return; } // la capturadora guardada ya no está
        setError(n === 'NotAllowedError' ? 'El navegador no tiene permiso para usar la capturadora. Permite la cámara para este sitio y vuelve a abrir.'
          : n === 'NotFoundError' ? 'No se encontró ninguna capturadora ni cámara. Conecta la capturadora USB y vuelve a abrir.'
          : 'No se pudo abrir la entrada de video. Revisa que otro programa no la esté usando.');
      }
    })();
    return () => { vivo = false; grabador.current?.state === 'recording' && grabador.current.stop(); s?.getTracks().forEach((t) => t.stop()); setStream(null); };
  }, [abierto, entrada]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (video.current && stream) video.current.srcObject = stream; }, [stream]);

  /** El cuadro que se ve ahora, en PNG sin pérdida, al tamaño real de la señal. */
  const cuadro = useCallback(() => new Promise<Blob | null>((ok) => {
    const v = video.current;
    if (!v || !v.videoWidth) return ok(null);
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d')?.drawImage(v, 0, 0);
    c.toBlob((b) => ok(b), 'image/png');
  }), []);

  /** Graba hasta que se detiene (o 60 s). Al terminar entrega el MP4 y su primer cuadro. */
  const grabar = useCallback(async (alTerminar: (clip: Blob, primero: Blob) => void) => {
    if (!stream || !MIME_MP4 || grabador.current?.state === 'recording') return;
    const primero = await cuadro();
    if (!primero) return;
    const partes: Blob[] = [], r = new MediaRecorder(stream, { mimeType: MIME_MP4, videoBitsPerSecond: 8_000_000 });
    r.ondataavailable = (e) => { if (e.data.size) partes.push(e.data); };
    r.onstop = () => { window.clearInterval(tope.current); setGrabando(0); if (partes.length) alTerminar(new Blob(partes, { type: 'video/mp4' }), primero); };
    r.start(1000); grabador.current = r; setGrabando(1);
    const t0 = Date.now();
    tope.current = window.setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000) + 1; setGrabando(s); if (s >= MAX_S) r.stop(); }, 1000);
  }, [stream, cuadro]);
  const detener = useCallback(() => { if (grabador.current?.state === 'recording') grabador.current.stop(); }, []);

  return { video, entradas, entrada, setEntrada, listo: !!stream, error, grabando, cuadro, grabar, detener, maxSegundos: MAX_S };
}
