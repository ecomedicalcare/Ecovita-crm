import { FRECUENCIAS, ZONAS_AUDIO, leerAudio, leerOido, pta, type AudioEval, type Extraido, type FormEval, type Umbrales } from '@ecovita/shared';
import { Boton, Icono, Interruptor } from '@/kit';
import { Adjuntos } from '../Adjuntos';
import type { Sugerencia } from '../Hallazgos';
import { Seccion } from '../Seccion';
import type { Fe } from '../useFormEval';

/**
 * Audiometría (evaluacion-2b): umbrales por frecuencia (250–8000 Hz) de cada oído, audiograma con las zonas de pérdida,
 * promedio tonal (PTA) y lectura por oído, caída en 4000 Hz y asimetría; lo anormal se ofrece como hallazgo.
 * «Se realizó» apaga la sección cuando no aplica (no cuenta en el avance).
 */
const X0 = 46, X1 = 540, Y0 = 18, Y1 = 270, DB0 = -10, DB1 = 120;
const x = (i: number) => X0 + (i * (X1 - X0)) / (FRECUENCIAS.length - 1);
const y = (db: number) => Y0 + ((db - DB0) * (Y1 - Y0)) / (DB1 - DB0);
const corto = (f: number) => (f >= 1000 ? `${f / 1000}k` : String(f));

function Audiograma({ od, oi }: { od: Umbrales; oi: Umbrales }) {
  const pts = (u: Umbrales) => FRECUENCIAS.map((f, i) => [i, u[String(f)]] as const).filter(([, v]) => v != null) as [number, number][];
  const linea = (u: Umbrales) => pts(u).map(([i, v]) => `${x(i)},${y(v)}`).join(' ');
  return (
    <svg className="ev-aud__svg" viewBox="0 0 610 300" role="img" aria-label="Audiograma: umbrales del oído derecho (círculos rojos) y del izquierdo (cruces azules)">
      {ZONAS_AUDIO.map(([a, b, , c]) => <rect key={a} x={X0} y={y(Math.max(a, DB0))} width={X1 - X0} height={y(Math.min(b + 1, DB1)) - y(Math.max(a, DB0))} fill={c} opacity=".1" />)}
      {Array.from({ length: 14 }, (_, k) => DB0 + k * 10).map((db) => <g key={db}><line x1={X0} x2={X1} y1={y(db)} y2={y(db)} className="ev-aud__grid" />
        <text x={X0 - 8} y={y(db) + 3} textAnchor="end" className="ev-aud__lbl">{db}</text></g>)}
      {FRECUENCIAS.map((f, i) => <g key={f}><line x1={x(i)} x2={x(i)} y1={Y0} y2={Y1} className="ev-aud__grid" /><text x={x(i)} y={Y1 + 18} textAnchor="middle" className="ev-aud__lbl">{corto(f)}</text></g>)}
      {ZONAS_AUDIO.map(([a, , n, c]) => <text key={n} x={X1 + 8} y={y(a) + 11} textAnchor="start" className="ev-aud__zona" fill={c}>{n}</text>)}
      <polyline points={linea(od)} className="ev-aud__od" fill="none" />
      <polyline points={linea(oi)} className="ev-aud__oi" fill="none" />
      {pts(od).map(([i, v]) => <circle key={`d${i}`} cx={x(i)} cy={y(v)} r="6" className="ev-aud__od ev-aud__pt" />)}
      {pts(oi).map(([i, v]) => <path key={`i${i}`} d={`M${x(i) - 5} ${y(v) - 5}l10 10m0 -10l-10 10`} className="ev-aud__oi" />)}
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
      extra={<Interruptor etiqueta="Se realizó" checked={a.hecha} disabled={f.ro} onChange={(e) => set({ hecha: e.target.checked })} />}>
      {!a.hecha ? <p className="ev-noap"><Icono n="circle-slash" /> No se realizó audiometría en esta evaluación.
        {!f.ro && <Boton variante="soft" tamano="sm" icono="plus" onClick={() => set({ hecha: true })}>Registrar audiometría</Boton>}</p> : <>
        <div className="ev-aud__tabla scroll-sutil" role="group" aria-label="Umbrales en dB HL">
          <table><thead><tr><th>dB HL</th>{FRECUENCIAS.map((fr) => <th key={fr}>{corto(fr)}</th>)}<th>PTA</th></tr></thead>
            <tbody>{(['od', 'oi'] as const).map((o) => { const l = leerOido(a[o]); return (
              <tr key={o} className={`is-${o}`}><th>{o === 'od' ? 'OD' : 'OI'}</th>
                {FRECUENCIAS.map((fr) => <td key={fr}><input className="ck-input" type="number" inputMode="numeric" step={5} min={-10} max={120} aria-label={`${o === 'od' ? 'Oído derecho' : 'Oído izquierdo'} ${fr} Hz`}
                  value={a[o][String(fr)] ?? ''} readOnly={f.ro} onChange={(e) => umb(o, fr, e.target.value)} /></td>)}
                <td><b className={`ev-aud__pta${l ? ` is-${l[1]}` : ''}`} title={l?.[0]}>{pta(a[o]) ?? '—'}</b></td></tr>); })}</tbody></table>
        </div>
        <div className="ev-aud">
          <Audiograma od={a.od} oi={a.oi} />
          <div className="ev-aud__lado">
            <div className="ev-aud__ley"><span className="is-od">○ OD</span><span className="is-oi">✕ OI</span></div>
            {(['od', 'oi'] as const).map((o) => { const l = leerOido(a[o]); return <p key={o} className={`ev-aud__res is-${l?.[1] ?? 'info'}`}>
              <b>{o === 'od' ? 'Oído derecho' : 'Oído izquierdo'}</b><span>{l ? `${l[0]} · PTA ${pta(a[o])} dB` : 'Faltan 500, 1000, 2000 o 4000 Hz'}</span></p>; })}
            {lect.filter(([t]) => !/^Hipoacusia/.test(t)).map(([t, tono]) => <p key={t} className={`ev-aud__res is-${tono}`}><Icono n="triangle-alert" /> <span>{t}</span></p>)}
            <div className="ev-aud__campos">
              <label className="ck-field"><span className="ck-label">Fecha</span><input type="date" className="ck-input" value={a.fecha} readOnly={f.ro} onChange={(e) => set({ fecha: e.target.value })} /></label>
              <label className="ck-field"><span className="ck-label">Equipo / cabina</span><input className="ck-input" maxLength={120} value={a.equipo} readOnly={f.ro} onChange={(e) => set({ equipo: e.target.value })} /></label>
            </div>
          </div>
        </div>
        <label className="ck-field ev-mt"><span className="ck-label">Observaciones</span><textarea className="ck-textarea ev-ta" rows={2} maxLength={500} value={a.obs} readOnly={f.ro}
          placeholder="Otoscopia, uso de protección auditiva, exposición reciente a ruido…" onChange={(e) => set({ obs: e.target.value })} /></label>
      </>}
      <Adjuntos d={d} categoria="audiometria" ro={f.ro} aplicar={aplicar} />
    </Seccion>
  );
}
