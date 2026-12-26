import { CampoNumero } from '@/kit';
import { Slider } from '@/components/ui/slider';
import type { Seccion } from './useSeccion';

/**
 * Rango con su número al lado (era .cfg-dl-rango): el deslizador del kit y el campo numérico con su unidad. Lo usan
 * Documentos legales, Certificados y PACS; el valor siempre queda entre `min` y `max`.
 */
export function Rango({ s, k, min, max, paso, unidad, etiqueta }: { s: Seccion; k: string; min: number; max: number; paso: number; unidad: string; etiqueta: string }) {
  const v = s.b<number>(k), poner = (n: number) => s.poner(k, Math.max(min, Math.min(max, Math.round(n) || min)));
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-4">
      <Slider className="min-w-32 flex-1" min={min} max={max} step={paso} value={[v]} onValueChange={([n]) => poner(n ?? min)} etiquetaThumb={etiqueta} />
      <CampoNumero className="w-36" aria-label={etiqueta} unidad={unidad} min={min} max={max} valor={v} onCambiar={(x) => poner(Number(x))} />
    </div>
  );
}
