import type { AjustesIm, ClaveAjusteIm, DatosPlantillasIm } from '@ecovita/shared';
import { CampoArea, Icono, Interruptor } from '@/kit';
import { HojaPrevia, MEDS_EJEMPLO } from '../HojaPrevia';
import { docEjemplo, sumarDias } from '../tipos/Previa';
import type { Borrador } from '../useBorrador';

/**
 * «Reglas al emitir» y «Papel y PDF» (RONDA 47 del CRM): vigencia y máximo de medicamentos con − / +, interruptores que
 * revisa el formulario de emisión, instrucciones de siempre, tamaño del papel con su proporción real y el logo de agua.
 * A la derecha, la hoja de ejemplo con el diseño real del PDF.
 */
const REGLAS: [ClaveAjusteIm, string, string, string][] = [
  ['indicacion_requiere_diagnostico', 'stethoscope', 'Pedir el diagnóstico', 'Si se emite sin diagnóstico, pregunta antes de seguir'],
  ['indicacion_alerta_controlados', 'triangle-alert', 'Avisar de medicamentos controlados', 'Aviso al agregar un controlado a la receta (al emitir siempre se confirma)'],
  ['indicacion_pdf_firma', 'pen-line', 'Firma del médico en el PDF', 'La imagen de la firma, si el médico la cargó'],
  ['indicacion_pdf_sello_medico', 'badge-check', 'Sello del médico en el PDF', 'El sello personal, si el médico lo cargó'],
  ['indicacion_validar_firma_sello', 'scan-eye', 'Firma y sello al validar', 'La página pública del QR los muestra. Quien tenga el enlace los verá.'],
];
const PAPELES: [string, string, string, number][] = [['carta', 'Carta', '8½ × 11 in', 1.294], ['media', 'Media carta', '5½ × 8½ in', 1.545], ['a5', 'A5', '148 × 210 mm', 1.419]];
export const NOMBRE_PAPEL: Record<string, string> = { carta: 'Carta', media: 'Media carta', a5: 'A5' };
const dmy = (f: string) => f.split('-').reverse().join('/');

function Numero({ etiqueta, valor, min, max, paso, onCambiar, pie }: { etiqueta: string; valor: number; min: number; max: number; paso: number; onCambiar: (n: number) => void; pie: React.ReactNode }) {
  const poner = (n: number) => onCambiar(Math.max(min, Math.min(max, Math.round(n) || min)));
  return (
    <label className="pl-num"><span className="ck-lbl">{etiqueta}</span>
      <span className="pl-num__ctl">
        <button type="button" aria-label="Menos" onClick={() => poner(valor - paso)}>−</button>
        <input type="number" min={min} max={max} value={valor} onChange={(e) => poner(Number(e.target.value))} />
        <button type="button" aria-label="Más" onClick={() => poner(valor + paso)}>+</button>
      </span><small>{pie}</small></label>
  );
}

export function Interr({ aj, b, k, ico, t, d }: { aj: AjustesIm; b: Borrador; k: ClaveAjusteIm; ico: string; t: string; d: string }) {
  const on = aj[k] === true;
  return (
    <label className={`pl-regla${on ? ' is-on' : ''}`}>
      <span className="pl-regla__ico"><Icono n={ico} /></span>
      <span className="pl-regla__t"><b>{t}</b><small>{d}</small></span>
      <Interruptor checked={on} onChange={(e) => b.poner(k, e.target.checked as never)} aria-label={t} />
    </label>
  );
}

export function SeccionReglas({ d, b }: { d: DatosPlantillasIm; b: Borrador }) {
  const aj = b.aj!;
  const vence = sumarDias(d.muestra.fecha_emision, aj.indicacion_vigencia_dias);
  const ins = aj.indicacion_instrucciones_default.trim();
  const doc = docEjemplo(d, aj, { clave: 'general', color: d.plantillas.find((p) => p.clave === 'receta')?.color ?? '#e11d48', simbolo: '℞', titulo: 'Receta Médica',
    texto: '', prefijo: 'REC', nombre: 'Receta' }, { cuerpo: ins, medicamentos: MEDS_EJEMPLO });
  return (
    <section className="pl-sec">
      <header className="pl-sec__cab"><h2>Reglas al emitir y papel</h2><p>Lo que el formulario de Nueva receta / orden revisa por ti y cómo se imprime el PDF.</p></header>
      <div className="pl-dos">
        <div className="pl-columna">
          <div className="ck-card pl-bloque">
            <h3><Icono n="list-checks" /> Reglas al emitir</h3>
            <div className="pl-nums">
              <Numero etiqueta="Vigencia" valor={aj.indicacion_vigencia_dias} min={1} max={365} paso={5} onCambiar={(n) => b.poner('indicacion_vigencia_dias', n)}
                pie={<>días · vence el <b>{dmy(vence)}</b></>} />
              <Numero etiqueta="Medicamentos por receta" valor={aj.indicacion_max_medicamentos} min={1} max={30} paso={1} onCambiar={(n) => b.poner('indicacion_max_medicamentos', n)} pie="como máximo (1 a 30)" />
            </div>
            <div className="pl-reglas">{REGLAS.map(([k, ico, t, x]) => <Interr key={k} aj={aj} b={b} k={k} ico={ico} t={t} d={x} />)}</div>
            <label className="ck-field"><span className="ck-lbl">Instrucciones por defecto</span>
              <CampoArea claseEntrada="ck-textarea" rows={3} maxLength={1000} value={aj.indicacion_instrucciones_default} placeholder="Ej: Presentarse en ayunas para las pruebas de laboratorio."
                onChange={(e) => b.poner('indicacion_instrucciones_default', e.target.value)} />
              <span className="pl-hint">Aparece como una ficha «Instrucciones de siempre» al emitir: un toque y se agrega a la indicación.</span></label>
          </div>
          <div className="ck-card pl-bloque">
            <h3><Icono n="file" /> Papel y PDF</h3>
            <div className="pl-papeles" role="radiogroup" aria-label="Papel">
              {PAPELES.map(([v, t, x, prop]) => (
                <button key={v} type="button" role="radio" aria-checked={aj.indicacion_pdf_formato === v} className={`pl-papel${aj.indicacion_pdf_formato === v ? ' is-on' : ''}`}
                  onClick={() => b.poner('indicacion_pdf_formato', v)}>
                  <span className="pl-papel__hoja" style={{ ['--prop' as string]: prop, ['--esc' as string]: v === 'carta' ? 1 : 0.78 }}><i /><i /><i /></span>
                  <b>{t}</b><small>{x}</small></button>))}
            </div>
            <div className="pl-agua">
              <Interruptor etiqueta="Logo de agua de fondo" checked={aj.indicacion_pdf_marca_agua} onChange={(e) => b.poner('indicacion_pdf_marca_agua', e.target.checked)} />
              <input type="range" min={0.03} max={0.2} step={0.01} value={aj.indicacion_pdf_marca_agua_alpha} disabled={!aj.indicacion_pdf_marca_agua} aria-label="Intensidad del logo de agua"
                onChange={(e) => b.poner('indicacion_pdf_marca_agua_alpha', Number(e.target.value))} />
              <span className="pl-agua__v">{aj.indicacion_pdf_marca_agua ? `${Math.round(aj.indicacion_pdf_marca_agua_alpha * 100)} %` : 'apagado'}</span>
            </div>
            <p className="pl-hint"><Icono n="qr-code" /> El QR de verificación va siempre en el PDF. Los tamaños de firma y sello son los de Médicos y especialidades.</p>
          </div>
        </div>
        <aside className="pl-prev" aria-label="Vista previa de la indicación">
          <div className="pl-prev__tit"><Icono n="eye" /> Así se ve <small>datos de ejemplo · {NOMBRE_PAPEL[aj.indicacion_pdf_formato]}</small></div>
          <HojaPrevia doc={doc} etiqueta="Vista previa de la receta" />
        </aside>
      </div>
    </section>
  );
}
