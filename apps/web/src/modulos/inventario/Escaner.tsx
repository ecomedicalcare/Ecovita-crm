import { useEffect, useRef, useState } from 'react';
import { Boton, Modal } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';

/**
 * Escáner con la cámara (mejora M7): lee códigos de barras de productos (EAN, UPC, Code 128/39, ITF, QR, DataMatrix) del video
 * en vivo con el mismo motor de Pacientes (zxing-wasm). El lector USB sigue funcionando: escribe en el campo y da Enter.
 */
const FORMATOS = ['EAN13', 'EAN8', 'UPCA', 'UPCE', 'Code128', 'Code39', 'ITF', 'QRCode', 'DataMatrix'] as const;
let listo = false;
async function leer(c: HTMLCanvasElement): Promise<string | null> {
  const z = await import('zxing-wasm/reader');
  if (!listo) {
    const wasm = (await import('zxing-wasm/reader/zxing_reader.wasm?url')).default;
    z.prepareZXingModule({ overrides: { locateFile: (p: string, pre: string) => (p.endsWith('.wasm') ? wasm : pre + p) }, fireImmediately: true });
    listo = true;
  }
  const d = c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height);
  const r = await z.readBarcodes(d, { formats: [...FORMATOS], tryHarder: true, maxNumberOfSymbols: 1 });
  return r.find((x) => x.isValid)?.text ?? null;
}
export const hayCamara = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

export function Escaner({ abierto, onCerrar, onCodigo }: { abierto: boolean; onCerrar: () => void; onCodigo: (c: string) => void }) {
  const video = useRef<HTMLVideoElement>(null), [estado, setEstado] = useState<'abriendo' | 'lista' | 'error'>('abriendo');
  useEffect(() => {
    if (!abierto) return;
    let flujo: MediaStream | null = null, vivo = true, t = 0;
    const c = document.createElement('canvas');
    setEstado('abriendo');
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false }).then((s) => {
      if (!vivo) return s.getTracks().forEach((x) => x.stop());
      flujo = s; const v = video.current!; v.srcObject = s;
      void v.play().then(() => setEstado('lista'));
      const ciclo = async () => {
        if (!vivo) return;
        if (v.videoWidth) {
          c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d', { willReadFrequently: true })!.drawImage(v, 0, 0);
          const x = await leer(c).catch(() => null);
          if (x && vivo) { navigator.vibrate?.(60); onCodigo(x); return; }
        }
        t = window.setTimeout(() => void ciclo(), 280);
      };
      void ciclo();
    }).catch(() => vivo && setEstado('error'));
    return () => { vivo = false; window.clearTimeout(t); flujo?.getTracks().forEach((x) => x.stop()); };
  }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Modal abierto={abierto} onCerrar={onCerrar} titulo="Escanear código de barras" subtitulo="Apunta la cámara al código del producto; se lee solo." icono="scan-barcode" tamano="sm"
      pie={<Boton variante="ghost" onClick={onCerrar}>Cancelar</Boton>}>
      {estado === 'error' ? <Vacio caso="error" icono="camera-off" titulo="No se pudo abrir la cámara" detalle="Revisa el permiso de la cámara en el navegador o usa el lector USB." />
        : <div className="relative grid aspect-4/3 place-items-center overflow-hidden rounded-lg bg-black">
          <video ref={video} playsInline muted className="size-full object-cover" /><span className="iv-marco-camara" aria-hidden="true" />
          {estado === 'abriendo' && <span className="absolute bottom-4 text-sm text-white">Abriendo la cámara…</span>}</div>}
    </Modal>
  );
}
