import { useDeferredValue, useEffect, useRef, useState } from 'react';
import type { PiezaSistema } from '@ecovita/shared';
import { conectarPiezas } from './piezasPrevia';

/**
 * doc-4a: vista previa en vivo de un documento que se reparte en hojas dentro de su propio marco (informe de PACS,
 * evaluación médica). El marco va aislado (sandbox sin scripts: solo el mismo origen, para repartir las hojas desde
 * aquí) y se encoge para caber en el ancho disponible, sin ensanchar la página. Es lo mismo que sale en el PDF.
 */
export function VistaPreviaHtml({ html, repartir, titulo = 'Vista previa del documento', pieza, onPieza, onTitulos }: {
  html: string; titulo?: string;
  /** Reparte el documento en hojas (la misma función que usa el PDF). */
  repartir: (doc: Document) => void | Promise<void>;
  /** pl-pacs1: tocar una pieza la elige; la elegida se marca. */
  pieza?: PiezaSistema; onPieza?: (p: PiezaSistema) => void; onTitulos?: (hay: boolean) => void;
}) {
  const fuente = useDeferredValue(html);
  const marco = useRef<HTMLIFrameElement>(null), caja = useRef<HTMLDivElement>(null);
  const [medida, setMedida] = useState<{ w: number; h: number; hojas: number } | null>(null);
  const [ancho, setAncho] = useState(0);
  const aviso = useRef(onPieza), elegida = useRef(pieza), titulos = useRef(onTitulos);
  useEffect(() => { aviso.current = onPieza; elegida.current = pieza; titulos.current = onTitulos; if (onPieza) conectarPiezas(marco.current?.contentDocument, pieza, onPieza, onTitulos); }, [pieza, onPieza, onTitulos, medida]);
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(e!.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const f = marco.current;
    if (!f) return;
    let vivo = true;
    const listo = async () => {
      const d = f.contentDocument;
      if (!d || !vivo) return;
      await repartir(d);
      if (!vivo) return;
      // Con overflow:hidden el documento no cuenta lo que sobresale: el ancho es el de la hoja más ancha, con su margen.
      const b = d.documentElement, hojas = [...d.querySelectorAll<HTMLElement>('.hoja')];
      const w = Math.max(b.scrollWidth, ...hojas.map((h) => Math.ceil(h.getBoundingClientRect().right) + 14));
      setMedida({ w, h: b.scrollHeight, hojas: hojas.length });
      if (aviso.current) conectarPiezas(d, elegida.current, aviso.current, titulos.current);
    };
    const t = window.setTimeout(() => { f.addEventListener('load', () => void listo(), { once: true }); f.srcdoc = fuente.replace('</style>', '.bar{display:none!important}html,body{overflow:hidden}</style>'); }, 250);
    return () => { vivo = false; window.clearTimeout(t); };
  }, [fuente, repartir]);
  const k = ancho && medida ? Math.min(1, ancho / medida.w) : 0;
  return (
    <div ref={caja} className="w-full min-w-0 overflow-hidden rounded-md bg-muted" style={{ height: k && medida ? medida.h * k : 240 }}>
      <iframe ref={marco} title={titulo} sandbox="allow-same-origin" data-hojas={medida?.hojas ?? 0} data-listo={medida ? '1' : '0'} className="block origin-top-left border-0"
        style={medida ? { width: medida.w, height: medida.h, transform: `scale(${k})` } : { width: '100%', height: 240, visibility: 'hidden' }} />
    </div>
  );
}
