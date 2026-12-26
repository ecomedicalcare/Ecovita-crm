import { useRef } from 'react';
import { formatoExpediente, largoExpediente } from '@ecovita/shared';
import { Alternar, Campo, CampoArea, Icono, Interruptor, Rotulo, Seleccion } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Fila, Tarjeta } from '../empresa/piezas';
import { MarcoSeccion, useSeccion, type Seccion } from './useSeccion';
import { AYUDA, CAMPOS, CHIPS, FICHA, MAL, NOTA_ICONO } from '../clases';

/**
 * Documentos clínicos › Historia Clínica = pestaña «hc» del CRM (RONDA 12): número de expediente con sus fichas y vista
 * previa, consulta médica (autoguardado, unidad de peso, diagnóstico para cerrar, alerta de alergias, notas privadas),
 * grupos sanguíneos y el PDF. Lo lee el módulo Historia clínica de Ecognia (historia/comun.ts) y la impresión del expediente.
 */
const AUTOSAVE: [number, string][] = [[15, '15 segundos'], [30, '30 segundos'], [45, '45 segundos'], [60, '1 minuto'], [90, '1 minuto y medio'], [120, '2 minutos'], [300, '5 minutos']];

function Expediente({ s }: { s: Seccion }) {
  const ref = useRef<HTMLInputElement>(null);
  const fmt = s.b<string>('hc_expediente_formato'), ini = s.b<number>('hc_numero_inicio'), largo = largoExpediente(fmt), ok = /\{N{3,8}\}/.test(fmt) && largo <= 20;
  const insertar = (v: string) => {
    const el = ref.current, i = el?.selectionStart ?? fmt.length, f = el?.selectionEnd ?? i;
    s.poner('hc_expediente_formato', (fmt.slice(0, i) + v + fmt.slice(f)).slice(0, 40));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(i + v.length, i + v.length); });
  };
  return (
    <Tarjeta icono="folder-heart" tinte="violet" titulo="Número de expediente" desc="Cómo se numera cada historia clínica nueva">
      <div className={CAMPOS}>
        <div className="flex min-w-0 flex-col gap-2">
          <Campo ref={ref} etiqueta="Formato" claseEntrada={ok ? 'font-mono' : `font-mono ${MAL}`} maxLength={40} value={fmt} onChange={(e) => s.poner('hc_expediente_formato', e.target.value)} />
          <div className={CHIPS} aria-label="Insertar en el formato">{[['{YYYY}', 'año'], ['{YY}', 'año corto'], ['{MM}', 'mes'], ['{NNNNN}', 'correlativo']].map(([v, l]) => <Chip key={v} onClick={() => insertar(v!)}><code className="font-mono">{v}</code> {l}</Chip>)}</div></div>
        <Campo etiqueta="Empezar en el número" ayuda="Solo se usa si todavía no existe un expediente con este formato; si ya hay, sigue el correlativo." type="number" min={1} max={99999999} value={ini} onChange={(e) => s.poner('hc_numero_inicio', Number(e.target.value) || 1)} />
      </div>
      <div className={`${NOTA_ICONO} items-start`}><Icono n="scan-eye" /> <span>Vista previa (con el número de inicio): <b className="font-mono">{ok ? formatoExpediente(fmt, ini) : '—'}</b>
        <small className={AYUDA}> · {ok ? `${largo} de 20 caracteres.` : !/\{N{3,8}\}/.test(fmt) ? 'Falta el correlativo {NNNNN}.' : `Queda en ${largo} caracteres; el máximo es 20.`} Los expedientes que ya existen no cambian.
          {s.d!.extra.proximo ? <> Con el formato guardado, el próximo expediente será <b className="font-mono">{String(s.d!.extra.proximo)}</b>.</> : null}</small></span></div>
      <Campo etiqueta="Retención mínima (años)" ayuda="Referencia legal (RD: 10 años). Los expedientes nunca se borran solos." className="w-32 max-w-full" type="number" min={5} max={50} value={s.b<number>('hc_retencion_anos')} onChange={(e) => s.poner('hc_retencion_anos', Number(e.target.value))} />
    </Tarjeta>
  );
}

export function HistoriaClinica() {
  const s = useSeccion('hc');
  const sangre = (s.b<string[]>('hc_tipos_sangre_custom') ?? []);
  return (
    <MarcoSeccion s={s} titulo="Historia Clínica">{() => <>
      <Expediente s={s} />
      <Tarjeta icono="stethoscope" tinte="rose" titulo="Consulta médica" desc="Comportamiento del formulario de consulta">
        <div className={CAMPOS}>
          <Seleccion etiqueta="Guardar borrador automáticamente cada" valor={String(s.b<number>('hc_autosave_seg'))} onCambiar={(v) => s.poner('hc_autosave_seg', Number(v))}
            opciones={AUTOSAVE.map(([v, l]) => ({ valor: String(v), etiqueta: l }))} />
          <div className="flex min-w-0 flex-col gap-2"><Rotulo>Unidad de peso al abrir la consulta</Rotulo>
            <Alternar etiqueta="Unidad de peso" valor={s.b<string>('hc_peso_unidad')} onCambiar={(v) => s.poner('hc_peso_unidad', v)} opciones={[{ valor: 'kg', etiqueta: 'Kilogramos (kg)' }, { valor: 'lb', etiqueta: 'Libras (lb)' }]} />
            <small className={AYUDA}>El médico puede cambiarla en cada consulta. Siempre se guarda en kg.</small></div>
        </div>
        {([['hc_cerrar_requiere_diagnostico', 'Exigir diagnóstico para cerrar', 'Sin diagnóstico (CIE-10 o texto) la consulta solo puede quedar como borrador'],
          ['hc_alerta_alergias', 'Alerta de alergia al recetar', 'Avisa si un medicamento coincide con una alergia registrada (incluye familias: penicilinas, AINEs, sulfas…)'],
          ['hc_notas_privadas', 'Notas privadas del médico', 'Campo que solo ven el autor y el superadministrador; nunca sale en el PDF']] as const).map(([k, t, d]) => (
          <Fila key={k} titulo={t} desc={d}><Interruptor checked={s.b<boolean>(k)} onChange={(e) => s.poner(k, e.target.checked)} aria-label={t} /></Fila>))}
      </Tarjeta>
      <Tarjeta icono="droplet" tinte="rose" titulo="Grupos sanguíneos" desc="Opciones del selector del expediente («No sabe / sin dato» siempre se incluye)">
        <CampoArea etiqueta="Uno por línea" claseEntrada="font-mono" rows={4} maxLength={400} value={sangre.join('\n')}
            onChange={(e) => s.poner('hc_tipos_sangre_custom', e.target.value.split('\n').map((x) => x.slice(0, 15)))} />
        <div className={CHIPS}>{sangre.map((x) => x.trim()).filter(Boolean).map((x, i) => <span key={`${x}${i}`} className={FICHA}>{x}</span>)}<span className={FICHA}>No sabe / sin dato</span></div>
      </Tarjeta>
      <Tarjeta icono="file-text" titulo="PDF del expediente y de la consulta" desc="El membrete, logo y datos de la clínica salen de Mi empresa">
        <Fila titulo="Marca de agua con el logo" desc="Logo tenue de fondo en cada página"><Interruptor checked={s.b<boolean>('hc_pdf_membrete')} onChange={(e) => s.poner('hc_pdf_membrete', e.target.checked)} aria-label="Marca de agua" /></Fila>
        <Fila titulo="Firma y sello del médico en la nota de consulta" desc="Se toman de la ficha del médico en el módulo Médicos"><Interruptor checked={s.b<boolean>('hc_pdf_firma_digital')} onChange={(e) => s.poner('hc_pdf_firma_digital', e.target.checked)} aria-label="Firma y sello del médico" /></Fila>
        <CampoArea etiqueta="Nota de confidencialidad (pie de página)" ayuda="Vacío = sin nota. Máximo 300 caracteres." rows={2} maxLength={300} value={s.b<string>('hc_texto_pie_pdf')} onChange={(e) => s.poner('hc_texto_pie_pdf', e.target.value)} />
      </Tarjeta>
    </>}</MarcoSeccion>
  );
}
