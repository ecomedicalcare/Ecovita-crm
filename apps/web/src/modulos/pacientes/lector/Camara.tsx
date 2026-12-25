import { useEffect, useRef, useState } from 'react';
import { Boton, Icono, Interruptor } from '@/kit';
import { cuadroVideo, nitidez } from './imagen';

/**
 * Cámara del celular (la trasera si hay) con marco guía del documento y disparo automático cuando la imagen está nítida
 * y quieta (varianza del laplaciano estable). También se puede disparar a mano.
 */
interface Props {
  aspecto: number;
  etiqueta: string;
  onFoto: (c: HTMLCanvasElement) => void;
  onCancelar: () => void;
}
export const hayCamara = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

export function Camara({ aspecto, etiqueta, onFoto, onCancelar }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [estado, setEstado] = useState<'abriendo' | 'lista' | 'error'>('abriendo');
  const [auto, setAuto] = useState(true);
  const [nitido, setNitido] = useState(false);
  const disparado = useRef(false);

  useEffect(() => {
    let flujo: MediaStream | null = null, vivo = true;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (!vivo) return s.getTracks().forEach((t) => t.stop());
        flujo = s;
        const v = video.current!;
        v.srcObject = s;
        void v.play().then(() => setEstado('lista'));
      })
      .catch(() => vivo && setEstado('error'));
    return () => { vivo = false; flujo?.getTracks().forEach((t) => t.stop()); };
  }, []);

  const tomar = () => {
    const v = video.current;
    if (!v?.videoWidth || disparado.current) return;
    disparado.current = true;
    onFoto(cuadroVideo(v));
  };

  // Disparo automático: tras 1,5 s, cuando la nitidez se mantiene cerca de la mejor vista durante 3 lecturas seguidas
  useEffect(() => {
    if (estado !== 'lista' || !auto) return;
    const tmp = document.createElement('canvas');
    let mejor = 0, seguidas = 0;
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const v = video.current;
      if (!v) return;
      const n = nitidez(v, tmp);
      mejor = Math.max(mejor, n);
      const ok = n > 60 && n >= mejor * 0.88;
      setNitido(ok);
      seguidas = ok ? seguidas + 1 : 0;
      if (performance.now() - t0 > 1500 && seguidas >= 3) tomar();
    }, 250);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado, auto]);

  if (estado === 'error') {
    return (
      <div role="alert" className="grid justify-items-center gap-3 px-4 py-6 text-center text-muted-foreground">
        <Icono n="circle-alert" className="size-8 text-destructive-texto" />
        <p className="m-0">No se pudo abrir la cámara. Revisa el permiso del navegador o sube una foto del documento.</p>
        <Boton onClick={onCancelar}>Volver</Boton>
      </div>
    );
  }
  return (
    <div className="grid min-w-0 gap-3">
      <div className="lec-lienzo relative aspect-4/3 w-full overflow-hidden rounded-2xl bg-black">
        <video ref={video} playsInline muted className="block size-full object-cover" aria-label={`Vista de la cámara para fotografiar ${etiqueta}`} />
        <div data-nitido={nitido ? '1' : undefined} style={{ aspectRatio: String(aspecto) }} aria-hidden className="lec-guia absolute left-1/2 max-h-4/5 w-4/5 -translate-1/2 rounded-xl border-3 border-white/90 transition-colors" />
        <p aria-live="polite" className="absolute inset-x-2.5 bottom-2.5 m-0 rounded-xl bg-black/60 px-2.5 py-1.5 text-center text-xs font-bold text-white">
          {estado === 'abriendo' ? 'Abriendo la cámara…' : nitido ? 'Nítido: quédate quieto…' : `Encaja ${etiqueta} en el marco, con buena luz y sin reflejos`}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Interruptor etiqueta="Disparo automático" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
        <span className="flex-1 max-sm:hidden" />
        <Boton onClick={onCancelar}>Cancelar</Boton>
        <Boton variante="primary" icono="camera" disabled={estado !== 'lista'} onClick={tomar}>Tomar foto</Boton>
      </div>
    </div>
  );
}
