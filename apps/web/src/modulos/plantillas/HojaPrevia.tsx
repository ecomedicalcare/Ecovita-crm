import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MedDoc, PdfDoc } from '@ecovita/shared';
import { PAPEL } from '../docmed/pdf/cuerpo';
import { documentoHtml } from '../docmed/pdf/hoja';
import { cn } from '@/lib/utils';

/**
 * Vista previa «Así se ve» con el MISMO HTML del PDF de Recetas y Órdenes (no un dibujo aparte como en el CRM): la hoja
 * se pinta en un marco del tamaño real del papel (carta, media carta o A5) y se escala al ancho disponible. Lo que
 * cambia en el borrador (papel, logo de agua, firma, sello, color, símbolo, título, texto) se ve al instante.
 */
const PX_MM = 96 / 25.4;
/** El marco de la hoja: papel blanco con su sombra; el iframe va arriba a la izquierda y se escala desde esa esquina. */
const MARCO = 'relative overflow-hidden rounded-md bg-papel shadow-hoja dark:shadow-hoja-oscuro [&>iframe]:pointer-events-none [&>iframe]:absolute [&>iframe]:top-0 [&>iframe]:left-0 [&>iframe]:origin-top-left [&>iframe]:border-0 [&>iframe]:bg-papel';
/** El ticket térmico: sin hoja detrás, centrado y angosto. */
export const MARCO_TICKET = 'mx-auto w-full max-w-xs bg-transparent shadow-none dark:shadow-none [&>iframe]:bg-transparent';
const SIN_BARRA = '<style>.bar{display:none!important} body{background:transparent!important;overflow:hidden} .hoja{margin:0 auto!important;border-radius:0!important;box-shadow:none!important}</style>';

export function MarcoEscalado({ html, ancho, alto, etiqueta, clase = '', autoAlto = false }: { html: string; ancho: number; alto: number; etiqueta: string; clase?: string; autoAlto?: boolean }) {
  const caja = useRef<HTMLDivElement>(null);
  const [esc, setEsc] = useState(0.5);
  const [medido, setMedido] = useState(0);
  const w = Math.round(ancho * PX_MM), h = autoAlto && medido ? medido : Math.round(alto * PX_MM);
  /** El recibo térmico no tiene alto fijo: se mide al cargar. */
  const medir = (e: React.SyntheticEvent<HTMLIFrameElement>) => { if (autoAlto) setMedido(e.currentTarget.contentDocument?.documentElement.scrollHeight ?? 0); };
  useLayoutEffect(() => {
    const el = caja.current;
    if (!el) return;
    const medir = () => setEsc(Math.min(1, el.clientWidth / w));
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, [w]);
  return (
    <div ref={caja} className={cn(MARCO, clase)} style={{ height: Math.ceil(h * esc) }}>
      <iframe title={etiqueta} sandbox="allow-same-origin" srcDoc={html} tabIndex={-1} aria-hidden="true" onLoad={medir} style={{ width: w, height: h, transform: `scale(${esc})` }} />
    </div>
  );
}

/** Medicamentos de ejemplo (los de la vista previa del CRM). */
export const MEDS_EJEMPLO: MedDoc[] = [
  { nombre_medicamento: 'Amoxicilina', concentracion: '500 mg', forma_farmaceutica: 'Cápsula', dosis: '1 cápsula', frecuencia: 'cada 8 horas', duracion: '7 días' },
  { nombre_medicamento: 'Paracetamol', concentracion: '500 mg', forma_farmaceutica: 'Tableta', dosis: '1 tableta', frecuencia: 'cada 6 horas si hay fiebre', duracion: '3 días' },
  { nombre_medicamento: 'Loratadina', concentracion: '10 mg', forma_farmaceutica: 'Tableta', dosis: '1 tableta', frecuencia: 'diaria', duracion: '5 días' },
];

export function HojaPrevia({ doc, etiqueta }: { doc: PdfDoc; etiqueta: string }) {
  const [[ancho, alto]] = PAPEL[doc.cfg.formato];
  // doc-3: con el diseño de la hoja publicado, la vista previa sale con él (se dibuja aparte, por eso espera)
  const [conDiseno, setConDiseno] = useState('');
  useEffect(() => {
    let vivo = true;
    setConDiseno('');
    if (doc.diseno) void import('../docmed/diseno/documento').then((m) => m.docReceta([doc], false, false)).then((h) => { if (vivo) setConDiseno(h); });
    return () => { vivo = false; };
  }, [doc]);
  const html = (doc.diseno ? conDiseno : documentoHtml([doc])).replace('</head>', `${SIN_BARRA}</head>`);
  return <MarcoEscalado html={html} ancho={ancho} alto={alto} etiqueta={etiqueta} />;
}
