import type { AjustesIm, DatosPlantillasIm, PdfDoc } from '@ecovita/shared';
import { Icono } from '@/kit';
import { HojaPrevia, MEDS_EJEMPLO } from '../HojaPrevia';
import type { PlantillaB } from '../useBorrador';
import { fichas } from './Editor';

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
  if (!p) return <div className="pl-prev" />;
  const items = fichas(p.texto);
  return (
    <div className="pl-prev" aria-label="Vista previa">
      <div className="pl-prev__tit"><Icono n="eye" /> Así sale en el PDF <small>en vivo</small></div>
      <HojaPrevia doc={docEjemplo(d, aj, p)} etiqueta={`Vista previa de ${p.nombre}`} />
      {p.tipo !== 'sistema' && <>
        <div className="pl-prev__tit"><Icono n="hand" /> Al emitir</div>
        <div className="pl-form" style={{ ['--k' as string]: p.color }}>
          <span className={`pl-form__tab${p.activo ? '' : ' is-off'}`}>{p.tipo === 'propia' ? `${p.icono} ` : ''}{p.nombre || 'Nueva'}</span>
          <div className="pl-form__chips">
            {items.slice(0, 10).map((l, i) => <span key={i} className={i < 2 ? 'is-on' : ''}>{l}</span>)}
            {items.length > 10 && <span className="is-mas">+{items.length - 10}</span>}
            {!items.length && <em>Sin fichas todavía</em>}
          </div>
          {!p.activo && <small className="pl-warn"><Icono n="eye-off" /> Apagada: sus fichas no aparecen.</small>}
        </div>
      </>}
    </div>
  );
}
