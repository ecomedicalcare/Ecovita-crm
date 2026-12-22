import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { dibujarDocumento, type Dibujo, type ImagenesDoc, type OpcionesDibujo, type PiezaSistema, type PlantillaDoc } from '@ecovita/shared';
import { conectarPiezas } from './piezasPrevia';
import { paginarDocumento } from './paginar';

/**
 * doc-1: vista previa en vivo, dibujada con el MISMO dibujante que el PDF y el correo (dibujarDocumento). Va en un
 * marco aislado (sandbox sin scripts) y se encoge para caber en el ancho disponible, sin ensanchar la página.
 * doc-2: primero se ve al instante y, medida en el navegador, se reparte en las hojas que hagan falta (como el PDF).
 */
const PX_MM = 96 / 25.4;
const MARGEN_MM = 6; // el margen alrededor de cada hoja que pone el dibujante
type Extra = Pick<OpcionesDibujo, 'piezas' | 'css' | 'aviso'>;

export function VistaPrevia({ plantilla, datos, imagenes, extra, preparar, titulo = 'Vista previa del documento', pieza, onPieza, onTitulos }: {
  plantilla: PlantillaDoc; datos: Record<string, string>; imagenes?: ImagenesDoc; extra?: Extra; titulo?: string;
  /** Cambia el HTML antes de mostrarlo (p. ej. incrustar las imágenes: el marco aislado no manda la sesión). */
  preparar?: (html: string) => Promise<string>;
  /** pl-pacs1: tocar una pieza la elige (solo entonces el marco comparte origen; sigue sin scripts). */
  pieza?: PiezaSistema; onPieza?: (p: PiezaSistema) => void; onTitulos?: (hay: boolean) => void;
}) {
  const pl = useDeferredValue(plantilla);
  const o = useMemo<OpcionesDibujo>(() => ({ datos, imagenes, vacio: 'marca', titulo, ...extra }), [datos, imagenes, titulo, extra]);
  const base = useMemo(() => dibujarDocumento(pl, o), [pl, o]);
  const [paginado, setPaginado] = useState<Dibujo | null>(null);
  useEffect(() => {
    let vivo = true;
    const t = window.setTimeout(() => { void paginarDocumento(pl, o).then((d) => { if (vivo) setPaginado(d); }); }, 250);
    return () => { vivo = false; window.clearTimeout(t); };
  }, [pl, o]);
  const d = paginado ?? base;
  const [html, setHtml] = useState(preparar ? '' : d.html);
  useEffect(() => {
    let vivo = true;
    if (!preparar) setHtml(d.html);
    else void preparar(d.html).then((h) => { if (vivo) setHtml(h); });
    return () => { vivo = false; };
  }, [d.html, preparar]);
  const caja = useRef<HTMLDivElement>(null), marco = useRef<HTMLIFrameElement>(null);
  const conectar = () => { if (onPieza) conectarPiezas(marco.current?.contentDocument, pieza, onPieza, onTitulos); };
  useEffect(conectar, [pieza, onPieza]); // eslint-disable-line react-hooks/exhaustive-deps
  const [ancho, setAncho] = useState(0);
  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(e!.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const anchoPx = (d.ancho + MARGEN_MM * 2) * PX_MM;
  const altoPx = ((d.alto + MARGEN_MM) * d.hojas + MARGEN_MM) * PX_MM;
  const k = ancho ? Math.min(1, ancho / anchoPx) : 0;
  return (
    <div ref={caja} className="w-full min-w-0 overflow-hidden rounded-md bg-muted" style={{ height: k ? altoPx * k : 240 }}>
      {k > 0 && (
        <iframe ref={marco} onLoad={conectar} title={titulo} sandbox={onPieza ? 'allow-same-origin' : ''} srcDoc={html} data-hojas={d.hojas} data-listo={paginado ? '1' : '0'} className="block origin-top-left border-0"
          style={{ width: anchoPx, height: altoPx, transform: `scale(${k})` }} />
      )}
    </div>
  );
}
