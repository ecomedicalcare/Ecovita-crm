import type { StatsDl } from '@ecovita/shared';
import { Contador, Icono, nf } from '@/kit';
import { fDur, hace } from './util';

/** Pulso del módulo (documentos_legales.php §1 + DocStats.kpis): firmados del mes con sparkline, por firmar, con procedimiento y lectura. */
function Spark({ v }: { v: number[] }) {
  if (!v.length) return null;
  const max = Math.max(1, ...v), w = 140, h = 32, paso = w / Math.max(1, v.length - 1);
  const d = v.map((n, i) => `${i ? 'L' : 'M'}${(i * paso).toFixed(1)} ${(h - 3 - (n / max) * (h - 8)).toFixed(1)}`).join(' ');
  return (
    <svg className="dlg-spark" viewBox="0 0 140 32" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="dlgSpG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="currentColor" stopOpacity=".28" /><stop offset="1" stopColor="currentColor" stopOpacity="0" /></linearGradient></defs>
      <path d={`${d} L${w} ${h} L0 ${h} Z`} fill="url(#dlgSpG)" />
      <path className="dlg-spark__l" d={d} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
    </svg>
  );
}

export function Pulso({ s, irPendientes }: { s: StatsDl | undefined; irPendientes: () => void }) {
  const k = s?.kpi, firm = s?.estados.firmado ?? 0, dif = (k?.mes ?? 0) - (k?.mes_ant_fecha ?? 0);
  const pct = Math.min(100, Math.round((100 * (k?.con_proc ?? 0)) / Math.max(1, firm)));
  return (
    <section className="dlg-kpis" aria-label="Pulso del módulo" aria-busy={!s}>
      <article className="dlg-kpi" style={{ ['--k' as string]: '#4f46e5' }}>
        <span className="dlg-kpi__ico"><Icono n="pen-line" /></span><span className="ck-lbl">Firmados este mes</span>
        <b className="dlg-kpi__n"><Contador valor={k?.mes ?? 0} /></b>
        <span className="dlg-kpi__c">{!s ? ' ' : k!.mes_ant_fecha || k!.mes ? <><b className={dif >= 0 ? 'is-up' : 'is-down'}>{dif >= 0 ? '+' : ''}{dif}</b> que el mes pasado a esta fecha</> : 'Aún sin firmas este mes'}</span>
        <Spark v={s?.spark ?? []} />
      </article>
      <button type="button" className="dlg-kpi dlg-kpi--btn" style={{ ['--k' as string]: '#d97706' }} title="Ver los documentos por firmar" onClick={irPendientes}>
        <span className="dlg-kpi__ico"><Icono n="hourglass" /></span><span className="ck-lbl">Por firmar</span>
        <b className="dlg-kpi__n"><Contador valor={s?.estados.pendiente ?? 0} /></b>
        <span className="dlg-kpi__c">{!s ? ' ' : s.pend_viejo ? `el más viejo espera ${hace(s.pend_viejo).replace(/^hace /, '')}` : 'Nada esperando firma'}</span>
      </button>
      <article className="dlg-kpi" style={{ ['--k' as string]: '#0d9488' }}>
        <span className="dlg-kpi__ico"><Icono n="stethoscope" /></span><span className="ck-lbl">Con procedimiento</span>
        <b className="dlg-kpi__n"><Contador valor={pct} /><small>%</small></b>
        <span className="dlg-kpi__c">{s ? `${nf(k!.con_proc)} de ${nf(firm)} firmados llevan estudio` : ' '}</span>
        <span className="dlg-kpi__bar"><i style={{ width: `${s ? pct : 0}%` }} /></span>
      </article>
      <article className="dlg-kpi" style={{ ['--k' as string]: '#7c3aed' }}>
        <span className="dlg-kpi__ico"><Icono n="book-open" /></span><span className="ck-lbl">Lectura promedio</span>
        <b className="dlg-kpi__n">{s?.lectura_prom ? fDur(s.lectura_prom) : '—'}</b>
        <span className="dlg-kpi__c">{s?.lectura_n ? `antes de firmar · ${s.lectura_n} en modo paciente (90 días)` : s ? 'Aún nadie ha firmado en modo paciente' : 'antes de firmar, en modo paciente'}</span>
      </article>
    </section>
  );
}
