import { useEffect, useRef, useState } from 'react';
import { Boton, Icono, Interruptor } from '@/kit';
import { cuadroVideo, nitidez } from './imagen';
import '@/kit/estilos/modulos/pacientes-lector.css';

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
      <div className="lec-cam lec-cam--error" role="alert">
        <Icono n="circle-alert" />
        <p>No se pudo abrir la cámara. Revisa el permiso del navegador o sube una foto del documento.</p>
        <Boton onClick={onCancelar}>Volver</Boton>
      </div>
    );
  }
  return (
    <div className="lec-cam">
      <div className="lec-cam__vista">
        <video ref={video} playsInline muted aria-label={`Vista de la cámara para fotografiar ${etiqueta}`} />
        <div className={`lec-cam__guia${nitido ? ' is-nitido' : ''}`} style={{ aspectRatio: String(aspecto) }} aria-hidden />
        <p className="lec-cam__estado" aria-live="polite">
          {estado === 'abriendo' ? 'Abriendo la cámara…' : nitido ? 'Nítido: quédate quieto…' : `Encaja ${etiqueta} en el marco, con buena luz y sin reflejos`}
        </p>
      </div>
      <div className="lec-rec__acc">
        <Interruptor etiqueta="Disparo automático" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
        <span className="lec-rec__esp" />
        <Boton onClick={onCancelar}>Cancelar</Boton>
        <Boton variante="primary" icono="camera" disabled={estado !== 'lista'} onClick={tomar}>Tomar foto</Boton>
      </div>
    </div>
  );
}
