import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as PE, type KeyboardEvent as KE } from 'react';
import { Boton } from '@/kit';
import type { Rect } from './imagen';
import { sugerirMarco } from './ubicar';

import { FOCO } from '../clases';

/**
 * «Ajusta el recorte del documento»: marco con el aspecto fijo del documento (mejora la lectura: cada dato cae en su
 * zona) que se arrastra y se ajusta por las esquinas. Funciona con el dedo (sin depender del mouse) y con el teclado:
 * flechas mueven, + / − cambian el tamaño (Mayús = pasos grandes). El marco arranca sobre el documento que se encuentre en
 * la imagen (ubicar.ts): en un escaneo de hoja carta ya no queda en la parte en blanco.
 */
interface Props {
  img: HTMLCanvasElement;
  aspecto: number;
  etiqueta: string;
  onGirar: () => void;
  onCancelar: () => void;
  onListo: (r: Rect) => void;
}
type Arrastre = { modo: 'mover' | 'nw' | 'ne' | 'sw' | 'se'; x0: number; y0: number; r0: Rect };

/** Marco inicial si no se encontró el documento en la imagen: el más grande que cabe al 90 %, centrado. */
function inicial(W: number, H: number, a: number): Rect {
  let w = W * 0.9, h = w / a;
  if (h > H * 0.9) (h = H * 0.9), (w = h * a);
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

export function Recorte({ img, aspecto, etiqueta, onGirar, onCancelar, onListo }: Props) {
  const caja = useRef<HTMLDivElement>(null);
  const [url, setUrl] = useState('');
  const [esc, setEsc] = useState(1); // píxeles de pantalla por píxel de imagen
  const [r, setR] = useState<Rect>(() => sugerirMarco(img, aspecto) ?? inicial(img.width, img.height, aspecto));
  const arr = useRef<Arrastre | null>(null);
  const W = img.width, H = img.height, MIN = Math.min(W, H) * 0.2;

  useEffect(() => {
    setR(sugerirMarco(img, aspecto) ?? inicial(W, H, aspecto));
    let u = '';
    img.toBlob((b) => b && setUrl((u = URL.createObjectURL(b))), 'image/jpeg', 0.9);
    return () => { if (u) URL.revokeObjectURL(u); };
  }, [img, W, H, aspecto]);
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setEsc(el.clientWidth / W));
    ro.observe(el);
    return () => ro.disconnect();
  }, [W]);

  const limitar = (n: Rect): Rect => {
    let { w, h } = n;
    if (w > W) (w = W), (h = w / aspecto);
    if (h > H) (h = H), (w = h * aspecto);
    if (w < MIN) (w = MIN), (h = w / aspecto);
    return { w, h, x: Math.min(Math.max(0, n.x), W - w), y: Math.min(Math.max(0, n.y), H - h) };
  };
  const bajar = (modo: Arrastre['modo']) => (e: PE) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    arr.current = { modo, x0: e.clientX, y0: e.clientY, r0: r };
  };
  const mover = (e: PE) => {
    const a = arr.current;
    if (!a) return;
    const dx = (e.clientX - a.x0) / esc, dy = (e.clientY - a.y0) / esc, o = a.r0;
    if (a.modo === 'mover') return setR(limitar({ ...o, x: o.x + dx, y: o.y + dy }));
    // Esquinas: la contraria queda fija; manda el desplazamiento mayor (en proporción) y el alto sigue al aspecto
    const izq = a.modo === 'nw' || a.modo === 'sw', arriba = a.modo === 'nw' || a.modo === 'ne';
    const dw = Math.abs(dx) >= Math.abs(dy * aspecto) ? (izq ? -dx : dx) : (arriba ? -dy : dy) * aspecto;
    let w = Math.max(MIN, o.w + dw), h = w / aspecto;
    const maxW = Math.min(izq ? o.x + o.w : W - o.x, (arriba ? o.y + o.h : H - o.y) * aspecto);
    if (w > maxW) (w = maxW), (h = w / aspecto);
    setR({ w, h, x: izq ? o.x + o.w - w : o.x, y: arriba ? o.y + o.h - h : o.y });
  };
  const soltar = () => { arr.current = null; };
  const tecla = (e: KE) => {
    const p = (e.shiftKey ? 0.05 : 0.01) * W;
    const m: Record<string, () => Rect> = {
      ArrowLeft: () => ({ ...r, x: r.x - p }), ArrowRight: () => ({ ...r, x: r.x + p }),
      ArrowUp: () => ({ ...r, y: r.y - p }), ArrowDown: () => ({ ...r, y: r.y + p }),
      '+': () => ({ x: r.x - p / 2, y: r.y - p / 2 / aspecto, w: r.w + p, h: (r.w + p) / aspecto }),
      '-': () => ({ x: r.x + p / 2, y: r.y + p / 2 / aspecto, w: r.w - p, h: (r.w - p) / aspecto }),
    };
    const f = m[e.key === '=' ? '+' : e.key];
    if (f) (e.preventDefault(), setR(limitar(f())));
    if (e.key === 'Enter') (e.preventDefault(), onListo(r));
  };

  return (
    <div className="grid min-w-0 gap-3">
      <p className="m-0 text-center text-sm text-muted-foreground">Encaja el marco en los bordes de {etiqueta}. Arrástralo y ajústalo por las esquinas; si está de lado, gíralo.</p>
      <div ref={caja} className="lec-lienzo relative mx-auto w-full touch-none overflow-hidden rounded-2xl bg-black select-none" style={{ aspectRatio: `${W} / ${H}`, ['--lec-asp' as string]: W / H }} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}>
        {url ? <img src={url} alt="" draggable={false} className="pointer-events-none block size-full object-fill" /> : <span className="absolute inset-0 grid place-items-center text-sm text-white/80">Cargando imagen…</span>}
        <div role="slider" className={`lec-marco absolute cursor-move touch-none rounded-xl border-2 border-white ${FOCO}`} tabIndex={0} aria-label={`Marco del recorte de ${etiqueta}`}
          aria-valuetext={`${Math.round((r.w / W) * 100)} % del ancho`} aria-valuenow={Math.round((r.w / W) * 100)} aria-valuemin={20} aria-valuemax={100}
          style={{ left: r.x * esc, top: r.y * esc, width: r.w * esc, height: r.h * esc }} onPointerDown={bajar('mover')} onKeyDown={tecla}>
          {(['nw', 'ne', 'sw', 'se'] as const).map((q) => <span key={q} data-q={q} className="lec-asa absolute size-7 touch-none" onPointerDown={bajar(q)} aria-hidden />)}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Boton icono="rotate-cw" onClick={onGirar}>Girar</Boton>
        <span className="flex-1 max-sm:hidden" />
        <Boton onClick={onCancelar}>Cancelar</Boton>
        <Boton variante="primary" icono="scan-text" onClick={() => onListo(r)}>Continuar</Boton>
      </div>
    </div>
  );
}
