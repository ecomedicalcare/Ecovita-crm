import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import type { DatosPlantillasIm, PlantillaDoc } from '@ecovita/shared';
import { incrustar } from '../../docmed/pdf/bytes';
import { alPapel, marcas, opcionesReceta } from '../../docmed/diseno/receta';
import type { TipoHoja } from './tipos';

/**
 * doc-3 y doc-4a: la vista previa en vivo de cada diseño de hoja, con un documento de ejemplo (paciente ficticio y los
 * datos reales del centro). La receta usa el dibujante del motor; el informe de PACS y la evaluación se reparten en hojas
 * con su `paginar` de siempre, igual que su PDF.
 */
const VistaPrevia = lazy(() => import('@/kit/documento/VistaPrevia').then((m) => ({ default: m.VistaPrevia })));
const VistaPreviaHtml = lazy(() => import('@/kit/documento/VistaPreviaHtml').then((m) => ({ default: m.VistaPreviaHtml })));
export const ESPERA = <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;

function PreviaReceta({ d, pl }: { d: DatosPlantillasIm; pl: PlantillaDoc }) {
  const ej = d.muestraReceta, formato = ej.cfg.formato;
  const o = useMemo(() => opcionesReceta(ej, 'marca'), [ej]);
  const extra = useMemo(() => ({ piezas: o.piezas, css: o.css, aviso: o.aviso }), [o]);
  const enPapel = useMemo(() => alPapel(pl, formato), [pl, formato]);
  const preparar = useMemo(() => (h: string) => incrustar(marcas(h, ej)), [ej]);
  return <VistaPrevia plantilla={enPapel} datos={o.datos as Record<string, string>} imagenes={o.imagenes} extra={extra} preparar={preparar} titulo="Vista previa de la receta" />;
}

type Armar = (pl: PlantillaDoc) => string;
/** Carga el documento de ejemplo y el código del PDF una sola vez; luego arma el HTML con el diseño del editor. */
async function cargar(tipo: Exclude<TipoHoja, 'receta'>): Promise<{ armar: Armar; repartir: (d: Document) => Promise<void> }> {
  const { paginar, esperarImagenes } = await import('../../evaluaciones/pdf/paginar');
  const repartir = async (doc: Document) => { await esperarImagenes(doc); paginar(doc); };
  if (tipo === 'evaluacion') {
    const [{ evalEjemplo }, { documentoEval }] = await Promise.all([import('../../evaluaciones/pdf/ejemplo'), import('../../evaluaciones/pdf/hoja')]);
    const d = await evalEjemplo();
    return { armar: (pl) => documentoEval(d, pl, 'marca'), repartir };
  }
  const [{ ctxEjemplo, INFORME_EJEMPLO }, { documentoPacs }] = await Promise.all([import('../../pacs/pdf/ejemplo'), import('../../pacs/pdf/documento')]);
  const ctx = await ctxEjemplo(INFORME_EJEMPLO, 'CT', 'TAC de cráneo');
  return { armar: (pl) => documentoPacs({ ctx, previa: true }, pl, 'marca'), repartir };
}

function PreviaDoc({ tipo, pl }: { tipo: Exclude<TipoHoja, 'receta'>; pl: PlantillaDoc }) {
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
  return <VistaPreviaHtml html={html} repartir={m.repartir} titulo={`Vista previa: ${tipo === 'evaluacion' ? 'evaluación médica' : 'informe de PACS'}`} />;
}

export function Previa({ tipo, pl, d }: { tipo: TipoHoja; pl: PlantillaDoc; d: DatosPlantillasIm | null }) {
  return (
    <Suspense fallback={ESPERA}>
      {tipo === 'receta' ? (d ? <PreviaReceta d={d} pl={pl} /> : ESPERA) : <PreviaDoc tipo={tipo} pl={pl} />}
    </Suspense>
  );
}
