import { SECCIONES_INFORME, type PlantillaAdminPacs } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { vacio } from './util';

/** Nombre corto de cada sección del informe (las fichas de la tarjeta y de la tabla). */
export const CORTAS: Record<string, string> = { tecnica: 'Técnica', hallazgos: 'Hallazgos', conclusion: 'Impresión', recomendaciones: 'Recom.' };

/** Tarjeta de plantilla (franja y entrada en estilos/tokens-pacs-plantillas.css); se alza al pasar con el mouse. */
export const TARJETA = 'tarjeta-plantilla ck-card flex min-w-0 flex-col overflow-hidden p-0 transition-transform hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-ring';
/** Cuerpo tocable de la tarjeta: abre la vista previa. */
export const CUERPO = 'grid flex-1 cursor-pointer content-start gap-2 border-0 bg-transparent px-4 pt-2 pb-1 text-left text-inherit outline-none focus-visible:ring-3 focus-visible:ring-ring/50';

/** Normal (verde) o Patológica (ámbar). */
export function EtiquetaClase({ pat }: { pat: boolean }) {
  return <Insignia tono={pat ? 'aviso' : 'ok'} icono={pat ? 'triangle-alert' : 'circle-check'}>{pat ? 'Patológica' : 'Normal'}</Insignia>;
}

/** Fichas de las 4 secciones: con texto en sólido, vacías punteadas. */
export function Secciones({ p, className }: { p: PlantillaAdminPacs; className?: string }) {
  return (
    <div className={cn('flex flex-wrap gap-1', className)} aria-label="Secciones con texto">
      {SECCIONES_INFORME.map((s) => { const v = vacio(p[s.k]); return (
        <span key={s.k} title={`${CORTAS[s.k]}${v ? ' vacía' : ''}`}
          className={cn('rounded-full border px-2 py-0.5 text-2xs font-semibold', v ? 'border-dashed border-border text-muted-foreground' : 'border-border bg-muted text-foreground')}>{CORTAS[s.k]}</span>); })}
    </div>
  );
}
