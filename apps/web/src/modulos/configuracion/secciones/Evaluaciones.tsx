import { useRef, useState } from 'react';
import { TEXTOS_EVAL } from '@ecovita/shared';
import { Alternar, Campo, CampoArea, CampoNumero, Deslizable, Icono, Interruptor, nf } from '@/kit';
import { Chip, GrupoOpciones, Opcion } from '@/components/ecognia/Chips';
import { cn } from '@/lib/utils';
import { Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import { AYUDA, CELDA, CELDA_PRINCIPAL, CHIPS, CON_PREVIA, FICHA, LOGO_CELDA, NAV_SECCIONES, PREVIA, SUBTITULO, VISTAZO } from '../clases';

/**
 * Documentos clínicos › Evaluación Médica = pestaña «evaluaciones» del CRM (RONDA 48, la vista que le gusta a Carlos):
 * pulso del mes, Formulario (vigencia, antidopaje, observaciones, reglas), Firma y PDF (sello debajo o al lado) y la
 * Declaración del paciente con la hoja en vivo (motivo general o laboral). Lo leen el formulario y el PDF de Evaluación médica.
 */
type K = keyof typeof TEXTOS_EVAL;
const REGLA = ({ s, k, ico, t, d }: { s: Seccion; k: string; ico: string; t: string; d: string }) => {
  const si = s.b<boolean>(k);
  return (
    <label className={cn('flex min-w-0 cursor-pointer items-center gap-4 rounded-md border px-4 py-4', si ? 'border-ok/55 bg-ok/8' : 'border-border')}>
      <span className={cn('grid size-8 flex-none place-items-center rounded-lg bg-muted [&_svg]:size-4', si ? 'text-ok-texto' : 'text-muted-foreground')}><Icono n={ico} /></span>
      <span className="flex min-w-0 flex-1 flex-col"><b className="text-sm">{t}</b><small className="text-xs text-muted-foreground">{d}</small></span>
      <Interruptor checked={si} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></label>);
};
const REGLAS = 'grid grid-cols-1 gap-2 sm:grid-cols-2';

function Texto({ s, k, titulo, filas, hint }: { s: Seccion; k: K; titulo: string; filas: number; hint?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null), v = s.b<string>(k);
  const insertar = (x: string) => {
    const el = ref.current, i = el?.selectionStart ?? v.length, f = el?.selectionEnd ?? i;
    s.poner(k, (v.slice(0, i) + x + v.slice(f)).slice(0, 2000));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(i + x.length, i + x.length); });
  };
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <CampoArea ref={ref} etiqueta={titulo} ayuda={hint} rows={filas} maxLength={2000} value={v} onChange={(e) => s.poner(k, e.target.value)} />
      <div className={cn(CHIPS, 'items-center')}><small className={AYUDA}>Insertar:</small>{['{paciente}', '{clinica}', '{empresa}'].map((x) => <Chip key={x} className="font-mono" onClick={() => insertar(x)}>{x}</Chip>)}
        <Chip icono="rotate-ccw" className="ml-auto" onClick={() => s.poner(k, TEXTOS_EVAL[k])}>El de siempre</Chip></div>
    </div>
  );
}

/** Fila de la hoja de ejemplo: el rótulo a la izquierda y el texto a la derecha. */
const FILA_HOJA = 'grid grid-cols-cfg-hoja gap-2 [&>span]:text-ficha-sm [&>span]:font-bold [&>span]:text-ficha-sello [&>span]:uppercase [&_p]:m-0';
const apagado = (on: boolean) => cn('transition dur-panel', !on && 'opacity-15 grayscale');

function Hoja({ s }: { s: Seccion }) {
  const [motivo, setMotivo] = useState('general'), lab = motivo === 'laboral', e = s.d!.extra as Record<string, string>;
  const r = (t: string) => t.replace(/\{paciente\}/g, 'Juan Ejemplo Rosario').replace(/\{clinica\}/g, e.clinica ?? '').replace(/\{empresa\}/g, 'Empresa Ejemplo SRL');
  const v = s.b<number>('eval_vigencia_dias_default'), fin = new Date(); fin.setDate(fin.getDate() + v);
  const lado = s.b<string>('eval_pdf_sello_posicion') === 'lado', on = (k: string) => s.b<boolean>(k);
  return (
    <aside className={PREVIA} aria-label="Vista previa del cierre de la evaluación">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className={cn(SUBTITULO, 'flex items-center gap-2 [&_svg]:size-4')}><Icono n="eye" /> Así se ve</h3>
        <Alternar etiqueta="Motivo de ejemplo" valor={motivo} onCambiar={setMotivo} opciones={[{ valor: 'general', etiqueta: 'General' }, { valor: 'laboral', etiqueta: 'Laboral' }]} /></div>
      <div className="flex flex-col gap-2 rounded-md border-t-4 border-ficha-sello bg-papel p-4 text-hoja leading-normal text-papel-texto shadow-hoja">
        <header className="flex flex-col border-b border-papel-linea pb-2"><b className="text-xs tracking-widest text-ficha-sello">EVALUACIÓN MÉDICA</b><span>Juan Ejemplo Rosario · <em className="text-papel-tenue">{lab ? 'Laboral y pre-empleo' : 'Chequeo general'}</em></span></header>
        <div className={FILA_HOJA}><span>Observaciones</span><p>{s.b<string>('eval_obs_default') || <i>(en blanco)</i>}</p></div>
        {(lab || on('eval_aptitud_siempre')) && <div className={FILA_HOJA}><span>Aptitud laboral</span><p><b className="text-cert-tinta">APTO</b> para el puesto solicitado</p></div>}
        <div className={FILA_HOJA}><span>Antidopaje</span><p>{['THC', 'COC', 'AMP', 'OPI', 'PCP'].map((x) => `${x}: ${s.b<string>('eval_tox_normal_texto') || 'Negativo'}`).join(' · ')}</p></div>
        <div className="font-bold text-ficha-sello">{v ? `Vigente hasta el ${fin.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' })}` : 'Sin vigencia'}</div>
        <div className={cn('my-1 flex items-center', lado ? 'flex-row justify-center gap-4' : 'flex-col gap-1')}>
          <div className={cn('flex flex-col items-center', apagado(on('eval_pdf_firma')))}><svg viewBox="0 0 120 30" className="h-6 w-24 text-ficha-tinta" aria-hidden="true"><path d="M4 22c10-14 16-16 18-8s-4 12 2 6 10-14 14-10-2 12 6 6 8-8 12-4 4 6 12 2 10-6 16-4 12 2 18 0" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
            <span className="border-t border-papel-linea pt-1 text-ficha-sm">Dra. Ana Pérez · Médico evaluador</span></div>
          <div className={cn('grid size-14 flex-none -rotate-12 place-items-center rounded-full border-2 border-cert-sello p-1 text-center text-ficha-xs leading-tight font-extrabold text-cert-sello', apagado(on('eval_pdf_sello_medico')))}><span>DRA. ANA PÉREZ<br />EXEQ. 000-00</span></div>
        </div>
        <div className="rounded-md bg-papel-linea/30 p-2 [&_p]:my-1"><b>Declaración del paciente</b><p>{r(s.b<string>('eval_texto_declaracion'))}</p>{lab && <p>{r(s.b<string>('eval_texto_autorizacion'))}</p>}
          <div className="mt-4 flex flex-col items-center text-ficha-sm"><span className="mb-1 w-32 border-t border-papel-linea" />Firma del paciente</div></div>
        {on('eval_pdf_confidencial') && <p className="m-0 text-ficha-sm text-papel-tenue italic">{r(s.b<string>('eval_texto_confidencial'))}</p>}
      </div>
    </aside>
  );
}

export function Evaluaciones() {
  const s = useSeccion('evaluaciones');
  return (
    <MarcoSeccion s={s} titulo="evaluación médica">{() => {
      const e = s.d!.extra as Record<string, number>, v = s.b<number>('eval_vigencia_dias_default'), fin = new Date(); fin.setDate(fin.getDate() + v);
      return <>
        <section className={VISTAZO} aria-label="De un vistazo">
          <div className={CELDA_PRINCIPAL}><span className={LOGO_CELDA}><Icono n="stethoscope" /></span>
            <div><small>Este mes</small><b>{nf(e.mes ?? 0)}</b><span>{nf(e.hoy ?? 0)} hoy · {nf(e.borradores ?? 0)} sin firmar</span></div></div>
          <div className={CELDA}><small>Vigencia por defecto</small><b>{v ? `${v} días` : 'Sin vigencia'}</b><span>se cambia en cada evaluación</span></div>
          <div className={CELDA}><small>Aptitud laboral</small><b>{s.b<boolean>('eval_aptitud_siempre') ? 'Siempre' : 'Solo laboral'}</b><span>cuándo aparece en el formulario</span></div>
        </section>
        <Deslizable como="nav" data-sin-diferir="" className={NAV_SECCIONES} aria-label="Secciones de Evaluación médica">
          <a href="#cfgEvForm1"><Icono n="clipboard-list" /> Formulario</a><a href="#cfgEvPdf"><Icono n="pen-line" /> Firma y PDF</a><a href="#cfgEvTextos"><Icono n="signature" /> Declaración</a>
        </Deslizable>
        <div className={CON_PREVIA}>
          <div className="flex min-w-0 flex-col gap-6">
            <Tarjeta id="cfgEvForm1" icono="clipboard-list" tinte="teal" titulo="Formulario de evaluación" desc="Con qué empieza una evaluación nueva">
              <div className="flex flex-wrap items-start gap-4">
                <CampoNumero className="w-40" etiqueta="Vigencia" unidad="días" min={0} max={3650} valor={v} onCambiar={(x) => s.poner('eval_vigencia_dias_default', Math.max(0, Math.min(3650, Math.round(Number(x)) || 0)))}
                  ayuda={v ? `Vencería el ${fin.toLocaleDateString('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' })}` : 'No vencen (0 días)'} />
                <div className={cn(CHIPS, 'sm:mt-6')} role="group" aria-label="Vigencias frecuentes">{([[0, 'Sin vigencia'], [30, '30 días'], [90, '90 días'], [180, '180 días'], [365, '1 año']] as const).map(([d, t]) => <Chip key={d} seleccionado={d === v} onClick={() => s.poner('eval_vigencia_dias_default', d)}>{t}</Chip>)}</div></div>
              <div className="flex min-w-0 flex-col gap-2">
                <Campo etiqueta="Antidopaje sin hallazgos" ayuda="Lo que pone el botón «Negativo» del antidopaje." maxLength={60} value={s.b<string>('eval_tox_normal_texto')} onChange={(ev) => s.poner('eval_tox_normal_texto', ev.target.value)} />
                <div className={CHIPS} aria-hidden="true">{['THC', 'COC', 'AMP', 'OPI', 'PCP'].map((x) => <span key={x} className={FICHA}><b>{x}</b><em className="font-bold text-ok-texto not-italic">{s.b<string>('eval_tox_normal_texto') || 'Negativo'}</em></span>)}</div></div>
              <CampoArea etiqueta="Observaciones médicas por defecto" ayuda="Vacío: el campo empieza en blanco." rows={2} maxLength={2000} value={s.b<string>('eval_obs_default')} onChange={(ev) => s.poner('eval_obs_default', ev.target.value)} />
              <div className={REGLAS}>
                <REGLA s={s} k="eval_examen_normal_nuevo" ico="heart-pulse" t="Examen físico normal al empezar" d="Cada sistema arranca con su texto normal; el médico cambia solo lo que encuentre" />
                <REGLA s={s} k="eval_aptitud_siempre" ico="briefcase-medical" t="Aptitud laboral en todas" d="Apagado: solo aparece cuando el motivo es «Laboral y pre-empleo»" />
              </div>
            </Tarjeta>
            <Tarjeta id="cfgEvPdf" icono="pen-line" titulo="Firma y PDF" desc="Cómo cierra el documento impreso">
              <div className={REGLAS}>
                <REGLA s={s} k="eval_pdf_firma" ico="pen-line" t="Firma del médico" d="La imagen de la firma, si el médico la cargó" />
                <REGLA s={s} k="eval_pdf_sello_medico" ico="badge-check" t="Sello del médico" d="El sello personal (también el de la carpeta de sellos)" />
                <REGLA s={s} k="eval_pdf_confidencial" ico="lock" t="Nota de confidencialidad" d="Letra pequeña al final, después de la firma del paciente" />
              </div>
              <GrupoOpciones etiqueta="Sello del médico" columnas={2}>{([['debajo', 'Debajo de la firma', 'El sello va bajo la línea de la firma'], ['lado', 'Al lado de la firma', 'Firma y sello en la misma fila']] as const).map(([val, t, d]) => (
                <Opcion key={val} icono={val === 'lado' ? 'columns-2' : 'rows-3'} seleccionado={s.b<string>('eval_pdf_sello_posicion') === val} detalle={d} onClick={() => s.poner('eval_pdf_sello_posicion', val)}>{t}</Opcion>))}</GrupoOpciones>
              <small className={AYUDA}>Los tamaños de firma y sello están en Médicos y especialidades.</small>
            </Tarjeta>
            <Tarjeta id="cfgEvTextos" icono="signature" tinte="violet" titulo="Declaración del paciente" desc="{paciente}, {clinica} y {empresa} se reemplazan solos. Vacío = el texto de siempre.">
              <Texto s={s} k="eval_texto_declaracion" titulo="Declaración (todas las evaluaciones)" filas={3} />
              <Texto s={s} k="eval_texto_autorizacion" titulo="Autorización para entregar resultados (solo laboral y preempleo)" filas={4} hint="Va dentro de la declaración: el paciente firma una sola vez." />
              <Texto s={s} k="eval_texto_confidencial" titulo="Nota de confidencialidad" filas={3} />
            </Tarjeta>
          </div>
          <Hoja s={s} />
        </div>
      </>;
    }}</MarcoSeccion>
  );
}
