import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { dibujarDocumento, type ImagenesDoc, type PlantillaDoc } from '@ecovita/shared';

/**
 * doc-1: vista previa en vivo, dibujada con el MISMO dibujante que el PDF y el correo (dibujarDocumento). Va en un
 * marco aislado (sandbox sin scripts) y se encoge para caber en el ancho disponible, sin ensanchar la página.
 */
const PX_MM = 96 / 25.4;
const MARGEN_MM = 6; // el margen alrededor de cada hoja que pone el dibujante

export function VistaPrevia({ plantilla, datos, imagenes, titulo = 'Vista previa del documento' }: {
  plantilla: PlantillaDoc; datos: Record<string, string>; imagenes?: ImagenesDoc; titulo?: string;
}) {
  const pl = useDeferredValue(plantilla);
  const d = useMemo(() => dibujarDocumento(pl, { datos, imagenes, vacio: 'marca', titulo }), [pl, datos, imagenes, titulo]);
  const caja = useRef<HTMLDivElement>(null);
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
        <iframe title={titulo} sandbox="" srcDoc={d.html} data-hojas={d.hojas} className="block origin-top-left border-0"
          style={{ width: anchoPx, height: altoPx, transform: `scale(${k})` }} />
      )}
    </div>
  );
}
