import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import type { DatosPlantillasIm, PiezaSistema, PlantillaDoc } from '@ecovita/shared';
import { incrustar } from '../../docmed/pdf/bytes';
import { alPapel, marcas, opcionesReceta } from '../../docmed/diseno/receta';
import type { TipoHoja } from './tipos';

/**
 * doc-3, doc-4a y doc-4b: la vista previa en vivo de cada diseño de hoja, con un documento de ejemplo (paciente ficticio y los
 * datos reales del centro). La receta usa el dibujante del motor; el informe de PACS, la evaluación y los médico-legales
 * se reparten en hojas
 * con su `paginar` de siempre, igual que su PDF.
 */
const VistaPrevia = lazy(() => import('@/kit/documento/VistaPrevia').then((m) => ({ default: m.VistaPrevia })));
const VistaPreviaHtml = lazy(() => import('@/kit/documento/VistaPreviaHtml').then((m) => ({ default: m.VistaPreviaHtml })));
export const ESPERA = <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;

/** pl-pacs1: la pieza elegida y cómo avisar que se tocó otra en la vista previa. */
export type Elegir = { pieza?: PiezaSistema; onPieza?: (p: PiezaSistema) => void; onTitulos?: (hay: boolean) => void };

function PreviaReceta({ d, pl, pieza, onPieza, onTitulos }: { d: DatosPlantillasIm; pl: PlantillaDoc } & Elegir) {
  const ej = d.muestraReceta, formato = ej.cfg.formato;
  const o = useMemo(() => opcionesReceta(ej, 'marca'), [ej]);
  const extra = useMemo(() => ({ piezas: o.piezas, css: o.css, aviso: o.aviso }), [o]);
  const enPapel = useMemo(() => alPapel(pl, formato), [pl, formato]);
  const preparar = useMemo(() => (h: string) => incrustar(marcas(h, ej)), [ej]);
  return <VistaPrevia plantilla={enPapel} datos={o.datos as Record<string, string>} imagenes={o.imagenes} extra={extra} preparar={preparar} titulo="Vista previa de la receta" pieza={pieza} onPieza={onPieza} onTitulos={onTitulos} />;
}

type Armar = (pl: PlantillaDoc) => string;
/** Carga el documento de ejemplo y el código del PDF una sola vez; luego arma el HTML con el diseño del editor. */
async function cargar(tipo: Exclude<TipoHoja, 'receta'>): Promise<{ armar: Armar; repartir: (d: Document) => Promise<void> }> {
  const { paginar, esperarImagenes } = await import('../../evaluaciones/pdf/paginar');
  const repartir = async (doc: Document) => { await esperarImagenes(doc); paginar(doc); };
  if (tipo === 'medicolegal') {
    const [{ legalEjemplo }, { documentoDlDz }] = await Promise.all([import('../../medicolegal/pdf/ejemplo'), import('../../medicolegal/pdf/diseno')]);
    const d = await legalEjemplo();
    return { armar: (pl) => documentoDlDz(d, pl, true, 'marca'), repartir };
  }
  if (tipo === 'evaluacion') {
    const [{ evalEjemplo }, { documentoEval }] = await Promise.all([import('../../evaluaciones/pdf/ejemplo'), import('../../evaluaciones/pdf/hoja')]);
    const d = await evalEjemplo();
    return { armar: (pl) => documentoEval(d, pl, 'marca'), repartir };
  }
  const [{ ctxEjemplo, INFORME_EJEMPLO, COLLAGE_EJEMPLO }, { documentoPacs }] = await Promise.all([import('../../pacs/pdf/ejemplo'), import('../../pacs/pdf/documento')]);
  const ctx = await ctxEjemplo(INFORME_EJEMPLO, 'CT', 'TAC de cráneo');
  if (tipo === 'imagenes_pacs') return { armar: (pl) => documentoPacs({ ctx, previa: true, imagen: COLLAGE_EJEMPLO }, pl, 'marca'), repartir };
  return { armar: (pl) => documentoPacs({ ctx, previa: true }, pl, 'marca'), repartir };
}

const NOMBRE = { informe_pacs: 'informe de PACS', imagenes_pacs: 'hoja de imágenes', evaluacion: 'evaluación médica', medicolegal: 'documento médico-legal' } as const;

function PreviaDoc({ tipo, pl, pieza, onPieza, onTitulos }: { tipo: Exclude<TipoHoja, 'receta'>; pl: PlantillaDoc } & Elegir) {
  const [m, setM] = useState<Awaited<ReturnType<typeof cargar>> | string | null>(null);
  useEffect(() => {
    let vivo = true;
    setM(null);
    cargar(tipo).then((x) => { if (vivo) setM(x); }, (e: Error) => { if (vivo) setM(e.message || 'No se pudo preparar la vista previa.'); });
    return () => { vivo = false; };
  }, [tipo]);
  const html = useMemo(() => (m && typeof m !== 'string' ? m.armar(pl) : ''), [m, pl]);
  if (typeof m === 'string') return <p className="m-0 text-sm text-destructive" role="alert">{m}</p>;
  if (!m) return ESPERA;
  return <VistaPreviaHtml html={html} repartir={m.repartir} titulo={`Vista previa: ${NOMBRE[tipo]}`} pieza={pieza} onPieza={onPieza} onTitulos={onTitulos} />;
}

export function Previa({ tipo, pl, d, pieza, onPieza, onTitulos }: { tipo: TipoHoja; pl: PlantillaDoc; d: DatosPlantillasIm | null } & Elegir) {
  return (
    <Suspense fallback={ESPERA}>
      {tipo === 'receta' ? (d ? <PreviaReceta d={d} pl={pl} pieza={pieza} onPieza={onPieza} onTitulos={onTitulos} /> : ESPERA) : <PreviaDoc tipo={tipo} pl={pl} pieza={pieza} onPieza={onPieza} onTitulos={onTitulos} />}
    </Suspense>
  );
}
