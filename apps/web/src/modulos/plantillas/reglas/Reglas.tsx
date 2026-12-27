import type { AjustesIm, ClaveAjusteIm, DatosPlantillasIm } from '@ecovita/shared';
import { CampoArea, Icono, Interruptor, Tarjeta } from '@/kit';
import { cn } from '@/lib/utils';
import { BLOQUE, COLUMNA, DOS, PISTA, PREVIA, PREVIA_TIT, REGLAS as LISTA_REGLAS, SEC, SEC_CAB } from '../clases';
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
/** Cada papel con su hoja en miniatura, en su proporción real (carta 1,29 · media 1,55 · A5 1,42). */
const PAPELES: [string, string, string, string][] = [['carta', 'Carta', '8½ × 11 in', 'h-12 w-9'], ['media', 'Media carta', '5½ × 8½ in', 'h-11 w-7'], ['a5', 'A5', '148 × 210 mm', 'h-10 w-7']];
const BOTON_NUM = 'size-10 cursor-pointer border-0 bg-primary/8 text-xl font-bold text-primary dark:text-primary-claro transition-colors active:bg-primary/18 pointer-coarse:size-12';
export const NOMBRE_PAPEL: Record<string, string> = { carta: 'Carta', media: 'Media carta', a5: 'A5' };
const dmy = (f: string) => f.split('-').reverse().join('/');

function Numero({ etiqueta, valor, min, max, paso, onCambiar, pie }: { etiqueta: string; valor: number; min: number; max: number; paso: number; onCambiar: (n: number) => void; pie: React.ReactNode }) {
  const poner = (n: number) => onCambiar(Math.max(min, Math.min(max, Math.round(n) || min)));
  return (
    <label className="flex flex-col gap-2 [&>small]:text-xs [&>small]:text-muted-foreground"><span className="text-xs font-bold tracking-wide">{etiqueta}</span>
      <span className="inline-flex items-center self-start overflow-hidden rounded-lg border border-border bg-card">
        <button type="button" className={BOTON_NUM} aria-label="Menos" onClick={() => poner(valor - paso)}>−</button>
        <input className="h-10 w-16 appearance-none border-0 bg-transparent text-center text-base font-bold text-foreground tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-primary pointer-coarse:h-12 [&::-webkit-inner-spin-button]:appearance-none" type="number" min={min} max={max} value={valor} onChange={(e) => poner(Number(e.target.value))} />
        <button type="button" className={BOTON_NUM} aria-label="Más" onClick={() => poner(valor + paso)}>+</button>
      </span><small>{pie}</small></label>
  );
}

export function Interr({ aj, b, k, ico, t, d }: { aj: AjustesIm; b: Borrador; k: ClaveAjusteIm; ico: string; t: string; d: string }) {
  const on = aj[k] === true;
  return (
    <label className={cn('flex cursor-pointer items-center gap-4 rounded-lg border p-2 transition-colors', on ? 'border-primary/35 bg-primary/6' : 'border-border bg-card')}>
      <span className="grid size-8 flex-none place-items-center rounded-md bg-primary/12 text-primary dark:text-primary-claro [&>svg]:size-4"><Icono n={ico} /></span>
      <span className="flex min-w-0 flex-1 flex-col [&>b]:text-sm [&>small]:text-xs [&>small]:text-muted-foreground [&>small]:text-pretty"><b>{t}</b><small>{d}</small></span>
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
    <section className={SEC}>
      <header className={SEC_CAB}><h2>Reglas al emitir y papel</h2><p>Lo que el formulario de Nueva receta / orden revisa por ti y cómo se imprime el PDF.</p></header>
      <div className={DOS}>
        <div className={COLUMNA}>
          <Tarjeta clase={BLOQUE}>
            <h3><Icono n="list-checks" /> Reglas al emitir</h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Numero etiqueta="Vigencia" valor={aj.indicacion_vigencia_dias} min={1} max={365} paso={5} onCambiar={(n) => b.poner('indicacion_vigencia_dias', n)}
                pie={<>días · vence el <b>{dmy(vence)}</b></>} />
              <Numero etiqueta="Medicamentos por receta" valor={aj.indicacion_max_medicamentos} min={1} max={30} paso={1} onCambiar={(n) => b.poner('indicacion_max_medicamentos', n)} pie="como máximo (1 a 30)" />
            </div>
            <div className={LISTA_REGLAS}>{REGLAS.map(([k, ico, t, x]) => <Interr key={k} aj={aj} b={b} k={k} ico={ico} t={t} d={x} />)}</div>
            <CampoArea etiqueta="Instrucciones por defecto" ayuda="Aparece como una ficha «Instrucciones de siempre» al emitir: un toque y se agrega a la indicación." rows={3} maxLength={1000} value={aj.indicacion_instrucciones_default} placeholder="Ej: Presentarse en ayunas para las pruebas de laboratorio."
                onChange={(e) => b.poner('indicacion_instrucciones_default', e.target.value)} />
          </Tarjeta>
          <Tarjeta clase={BLOQUE}>
            <h3><Icono n="file" /> Papel y PDF</h3>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Papel">
              {PAPELES.map(([v, t, x, tam]) => {
                const on = aj.indicacion_pdf_formato === v;
                return (
                <button key={v} type="button" role="radio" aria-checked={on} className={cn('flex cursor-pointer flex-col items-center gap-1 rounded-lg border p-2 text-foreground transition active:scale-97 [&>small]:text-xs [&>small]:text-muted-foreground', on ? 'border-primary bg-primary/8' : 'border-border bg-card')}
                  onClick={() => b.poner('indicacion_pdf_formato', v)}>
                  <span className={cn('mb-1 flex flex-col justify-center gap-1 rounded-xs bg-papel px-1 shadow-xs ring-1 ring-border *:block *:h-0.5 *:rounded-full *:bg-papel-linea', on && '*:first:bg-primary', tam)}><i /><i /><i /></span>
                  <b>{t}</b><small>{x}</small></button>);
              })}
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <Interruptor etiqueta="Logo de agua de fondo" checked={aj.indicacion_pdf_marca_agua} onChange={(e) => b.poner('indicacion_pdf_marca_agua', e.target.checked)} />
              <input className="flex-1 basis-32 accent-primary" type="range" min={0.03} max={0.2} step={0.01} value={aj.indicacion_pdf_marca_agua_alpha} disabled={!aj.indicacion_pdf_marca_agua} aria-label="Intensidad del logo de agua"
                onChange={(e) => b.poner('indicacion_pdf_marca_agua_alpha', Number(e.target.value))} />
              <span className="min-w-16 text-sm font-bold tabular-nums">{aj.indicacion_pdf_marca_agua ? `${Math.round(aj.indicacion_pdf_marca_agua_alpha * 100)} %` : 'apagado'}</span>
            </div>
            <p className={PISTA}><Icono n="qr-code" /> El QR de verificación va siempre en el PDF. Los tamaños de firma y sello son los de Médicos y especialidades.</p>
          </Tarjeta>
        </div>
        <aside className={PREVIA} aria-label="Vista previa de la indicación">
          <div className={PREVIA_TIT}><Icono n="eye" /> Así se ve <small>datos de ejemplo · {NOMBRE_PAPEL[aj.indicacion_pdf_formato]}</small></div>
          <HojaPrevia doc={doc} etiqueta="Vista previa de la receta" />
        </aside>
      </div>
    </section>
  );
}
