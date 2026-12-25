import { FRECUENCIAS, ZONAS_AUDIO, leerAudio, leerOido, pta, type AudioEval, type Extraido, type FormEval, type Umbrales } from '@ecovita/shared';
import { Campo, CampoArea, CampoNumero, Fecha } from '@/kit';
import { NotaCampo } from '@/components/ecognia/Bloques';
import { AREA, REJA2, TONO } from '../clases';
import { SeRealizo, SinPrueba } from '../Prueba';
import { Adjuntos } from '../Adjuntos';
import type { Sugerencia } from '../Hallazgos';
import { Seccion } from '../Seccion';
import { TEXTO } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import type { Fe } from '../useFormEval';

/**
 * Audiometría (evaluacion-2b): umbrales por frecuencia (250–8000 Hz) de cada oído, audiograma con las zonas de pérdida,
 * promedio tonal (PTA) y lectura por oído, caída en 4000 Hz y asimetría; lo anormal se ofrece como hallazgo.
 * «Se realizó» apaga la sección cuando no aplica (no cuenta en el avance).
 */
const OIDOS = [['od', 'OD', 'Oído derecho'], ['oi', 'OI', 'Oído izquierdo']] as const;
const X0 = 46, X1 = 540, Y0 = 18, Y1 = 270, DB0 = -10, DB1 = 120;
const x = (i: number) => X0 + (i * (X1 - X0)) / (FRECUENCIAS.length - 1);
const y = (db: number) => Y0 + ((db - DB0) * (Y1 - Y0)) / (DB1 - DB0);
const corto = (f: number) => (f >= 1000 ? `${f / 1000}k` : String(f));

function Audiograma({ od, oi }: { od: Umbrales; oi: Umbrales }) {
  const pts = (u: Umbrales) => FRECUENCIAS.map((f, i) => [i, u[String(f)]] as const).filter(([, v]) => v != null) as [number, number][];
  const linea = (u: Umbrales) => pts(u).map(([i, v]) => `${x(i)},${y(v)}`).join(' ');
  return (
    <svg className="block h-auto w-full max-w-2xl min-w-xl" viewBox="0 0 610 300" role="img" aria-label="Audiograma: umbrales del oído derecho (círculos rojos) y del izquierdo (cruces azules)">
      {ZONAS_AUDIO.map(([a, b, , c]) => <rect key={a} x={X0} y={y(Math.max(a, DB0))} width={X1 - X0} height={y(Math.min(b + 1, DB1)) - y(Math.max(a, DB0))} fill={c} opacity=".1" />)}
      {Array.from({ length: 14 }, (_, k) => DB0 + k * 10).map((db) => <g key={db}><line x1={X0} x2={X1} y1={y(db)} y2={y(db)} className="stroke-border" />
        <text x={X0 - 8} y={y(db) + 3} textAnchor="end" fontSize="10" className="fill-muted-foreground">{db}</text></g>)}
      {FRECUENCIAS.map((f, i) => <g key={f}><line x1={x(i)} x2={x(i)} y1={Y0} y2={Y1} className="stroke-border" /><text x={x(i)} y={Y1 + 18} textAnchor="middle" fontSize="10" className="fill-muted-foreground">{corto(f)}</text></g>)}
      {ZONAS_AUDIO.map(([a, , n]) => <text key={n} x={X1 + 8} y={y(a) + 11} textAnchor="start" fontSize="10" className="fill-muted-foreground">{n}</text>)}
      <polyline points={linea(od)} strokeWidth="2" className="fill-none stroke-destructive" />
      <polyline points={linea(oi)} strokeWidth="2" className="fill-none stroke-info" />
      {pts(od).map(([i, v]) => <circle key={`d${i}`} cx={x(i)} cy={y(v)} r="6" strokeWidth="2" className="fill-card stroke-destructive" />)}
      {pts(oi).map(([i, v]) => <path key={`i${i}`} d={`M${x(i) - 5} ${y(v) - 5}l10 10m0 -10l-10 10`} strokeWidth="2" className="fill-none stroke-info" />)}
    </svg>
  );
}

export function Audio({ f, d }: { f: Fe; d: FormEval }) {
  const p = f.ex.pruebas, a = p.audio;
  const set = (c: Partial<AudioEval>) => f.ponerEx('pruebas', { ...p, audio: { ...a, ...c } });
  const umb = (o: 'od' | 'oi', fr: number, v: string) => set({ [o]: { ...a[o], [String(fr)]: v === '' ? null : Math.max(-10, Math.min(120, Number(v))) } });
  const aplicar = (r: Extraido) => r.audio && set({ hecha: true, od: { ...a.od, ...r.audio.od }, oi: { ...a.oi, ...r.audio.oi } });
  const lect = leerAudio(a), sug: Sugerencia[] = lect.filter(([, , s]) => s).map(([t, , s]) => [t, s!]);
  return (
    <Seccion id="audio" f={f} sugerencias={sug}
      extra={<SeRealizo hecha={a.hecha} ro={f.ro} poner={(hecha) => set({ hecha })} />}>
      {!a.hecha ? <SinPrueba que="audiometría" ro={f.ro} registrar={() => set({ hecha: true })} /> : <>
        <div className="scroll-sutil overflow-x-auto" role="group" aria-label="Umbrales en dB HL" tabIndex={0}>
          <table className="w-full border-separate border-spacing-1 text-sm">
            <thead><tr className="text-xs text-muted-foreground"><th scope="col" className="text-left font-medium">dB HL</th>{FRECUENCIAS.map((fr) => <th key={fr} scope="col" className="font-medium">{corto(fr)}</th>)}<th scope="col" className="font-medium">PTA</th></tr></thead>
            <tbody>{OIDOS.map(([o, corta, largo]) => { const l = leerOido(a[o]); return (
              <tr key={o}><th scope="row" className="text-left font-semibold"><abbr className="no-underline" title={largo}>{corta}</abbr></th>
                {FRECUENCIAS.map((fr) => <td key={fr} className="min-w-14"><CampoNumero claseEntrada="px-1 text-center" min={-10} max={120} aria-label={`${largo} ${fr} Hz`}
                  valor={a[o][String(fr)] ?? ''} readOnly={f.ro} onCambiar={(v) => umb(o, fr, v)} /></td>)}
                <td className="min-w-12 text-center"><b className={cn('font-semibold tabular-nums', l && TEXTO[TONO[l[1]]])} title={l?.[0]}>{pta(a[o]) ?? '—'}</b></td></tr>); })}</tbody></table>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-4 @3xl:grid-cols-3">
          <div className="scroll-sutil min-w-0 overflow-x-auto @3xl:col-span-2" role="group" aria-label="Audiograma" tabIndex={0}><Audiograma od={a.od} oi={a.oi} /></div>
          <div className="grid min-w-0 content-start gap-4">
            {OIDOS.map(([o, corta, largo]) => { const l = leerOido(a[o]); return <div key={o} className="grid gap-1 text-sm">
              <span className="flex items-center gap-2 font-semibold"><span aria-hidden="true" className={o === 'od' ? 'text-destructive-texto' : 'text-info-texto'}>{o === 'od' ? '○' : '✕'}</span> {largo} ({corta})</span>
              <NotaCampo tono={l ? TONO[l[1]] : 'neutro'}>{l ? `${l[0]} · PTA ${pta(a[o])} dB` : 'Faltan 500, 1000, 2000 o 4000 Hz'}</NotaCampo></div>; })}
            {lect.filter(([t]) => !/^Hipoacusia/.test(t)).map(([t, tono]) => <NotaCampo key={t} tono={TONO[tono]}>{t}</NotaCampo>)}
          </div>
        </div>
        <div className={REJA2}>
          <Fecha etiqueta="Fecha" valor={a.fecha} deshabilitado={f.ro} placeholder={f.ro ? 'Sin registrar' : undefined} onCambiar={(v) => set({ fecha: v })} />
          <Campo etiqueta="Equipo o cabina" maxLength={120} value={a.equipo} readOnly={f.ro} onChange={(e) => set({ equipo: e.target.value })} />
        </div>
        <CampoArea etiqueta="Observaciones" rows={2} maxLength={500} contador="cerca" claseEntrada={AREA} value={a.obs} readOnly={f.ro}
          placeholder={f.ro ? undefined : 'Otoscopia, uso de protección auditiva, exposición reciente a ruido…'} onChange={(e) => set({ obs: e.target.value })} />
      </>}
      <Adjuntos d={d} categoria="audiometria" ro={f.ro} aplicar={aplicar} />
    </Seccion>
  );
}
