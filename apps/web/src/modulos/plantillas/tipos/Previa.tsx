import type { AjustesIm, DatosPlantillasIm, PdfDoc } from '@ecovita/shared';
import { Icono } from '@/kit';
import { HojaPrevia, MEDS_EJEMPLO } from '../HojaPrevia';
import type { PlantillaB } from '../useBorrador';
import { fichas } from './Editor';
import { cn } from '@/lib/utils';
import { AVISO, PREVIA, PREVIA_TIT, conK } from '../clases';

/** En tablet la vista previa baja a todo el ancho (sin quedarse fija); en escritorio, tercera columna fija. */
const P = cn(PREVIA, 'lg:static lg:col-span-full xl:sticky xl:col-span-1');
const FICHA = 'rounded-full border px-2 py-1 text-xs text-foreground';

/** El documento de ejemplo con lo del borrador: papel, logo de agua, firma y sello de Reglas; color, símbolo, título y texto de la plantilla. */
export function docEjemplo(d: DatosPlantillasIm, aj: AjustesIm, p: Pick<PlantillaB, 'clave' | 'color' | 'simbolo' | 'titulo' | 'texto' | 'prefijo' | 'nombre'> | null, extra: Partial<PdfDoc> = {}): PdfDoc {
  const m = d.muestra;
  const clave = p?.clave || 'propia', receta = clave === 'receta';
  return {
    ...m, tipo: clave, numero: `${p?.prefijo ?? m.T.prefijo}-${d.anio}-0001`, fecha_emision: m.fecha_emision,
    T: { ...m.T, clave, label: p?.nombre ?? m.T.label, color: p?.color ?? m.T.color, simbolo: p?.simbolo ?? m.T.simbolo, titulo: p?.titulo ?? m.T.titulo },
    cuerpo: receta ? '' : clave === 'general' ? 'Reposo relativo por 48 horas. Abundantes líquidos y control en 7 días.' : p?.texto ?? m.cuerpo,
    medicamentos: receta ? MEDS_EJEMPLO.slice(0, 2) : [],
    diagnostico: aj.indicacion_requiere_diagnostico ? m.diagnostico : null,
    vig: { ...m.vig, dias: aj.indicacion_vigencia_dias, vence: sumarDias(m.fecha_emision, aj.indicacion_vigencia_dias), restantes: aj.indicacion_vigencia_dias },
    cfg: { ...m.cfg, formato: aj.indicacion_pdf_formato as PdfDoc['cfg']['formato'], marca_agua: aj.indicacion_pdf_marca_agua, marca_alpha: aj.indicacion_pdf_marca_agua_alpha,
      firma: aj.indicacion_pdf_firma, sello: aj.indicacion_pdf_sello_medico },
    ...extra,
  };
}
export function sumarDias(f: string, n: number) { const x = new Date(`${f}T12:00:00`); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }

export function PreviaTipo({ d, aj, p }: { d: DatosPlantillasIm; aj: AjustesIm; p: PlantillaB | undefined }) {
  if (!p) return <div className={P} />;
  const items = fichas(p.texto);
  return (
    <div className={P} aria-label="Vista previa">
      <div className={PREVIA_TIT}><Icono n="eye" /> Así sale en el PDF <small>en vivo</small></div>
      <HojaPrevia doc={docEjemplo(d, aj, p)} etiqueta={`Vista previa de ${p.nombre}`} />
      {p.tipo !== 'sistema' && <>
        <div className={PREVIA_TIT}><Icono n="hand" /> Al emitir</div>
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-card p-4" style={conK(p.color)}>
          <span className={cn('self-start rounded-full px-4 py-1 text-xs font-bold text-white', p.activo ? 'bg-k' : 'bg-muted-foreground')}>{p.tipo === 'propia' ? `${p.icono} ` : ''}{p.nombre || 'Nueva'}</span>
          <div className="flex flex-wrap gap-1 [&>em]:text-xs [&>em]:text-muted-foreground [&>em]:not-italic">
            {items.slice(0, 10).map((l, i) => <span key={i} className={cn(FICHA, i < 2 ? 'border-k bg-k/14 font-semibold' : 'border-k/30')}>{l}</span>)}
            {items.length > 10 && <span className={cn(FICHA, 'border-border text-muted-foreground')}>+{items.length - 10}</span>}
            {!items.length && <em>Sin fichas todavía</em>}
          </div>
          {!p.activo && <small className={AVISO}><Icono n="eye-off" /> Apagada: sus fichas no aparecen.</small>}
        </div>
      </>}
    </div>
  );
}
