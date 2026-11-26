import { useMemo, useState } from 'react';
import type { ChartConfiguration, Plugin } from 'chart.js';
import { SIGNOS, categoriaImc, type ClaveSigno, type ExpedienteHc } from '@ecovita/shared';
import { Icono, Vacio, corta, fecha, nf } from '@/kit';
import { CabezaPane, banderaSigno, paTxt, svFmt } from '../util';
import { GraficaLinea } from './Grafica';
import '@/kit/estilos/modulos/historia.css';

/**
 * Signos vitales: elige la métrica (presión, FC, peso e IMC, glucosa, temperatura, saturación), su evolución con la banda
 * de valores normales y la tabla de todas las tomas con los valores fuera de rango marcados.
 */
const M: Record<string, [string, string]> = {
  pa: ['Presión arterial', 'heart-pulse'], frecuencia_cardiaca: ['Frecuencia cardíaca', 'activity'], peso: ['Peso e IMC', 'scale'],
  glucosa: ['Glucosa', 'droplet'], temperatura: ['Temperatura', 'thermometer'], saturacion_o2: ['Saturación', 'wind'],
};
const COLS: [ClaveSigno, string][] = [['frecuencia_cardiaca', 'FC'], ['frecuencia_resp', 'FR'], ['temperatura', 'Temp.'], ['saturacion_o2', 'SatO₂'], ['peso', 'Peso'], ['talla', 'Talla']];

export function TabSignos({ d }: { d: ExpedienteHc }) {
  const [m, setM] = useState('pa');
  const cs = d.consultas.filter((c) => c.signos);
  const ls = useMemo(() => [...cs].reverse(), [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const { cfg, plugins } = useMemo(() => {
    let banda: [number, number] | null = null;
    const ds = (label: string, k: ClaveSigno | 'imc', color: string, eje = 'y', dash: number[] = []) =>
      ({ label, data: ls.map((c) => c.signos![k]), borderColor: color, backgroundColor: color, tension: 0.35, pointRadius: 4, pointHoverRadius: 6, spanGaps: true, yAxisID: eje, borderDash: dash });
    const sets = (acc: string) => {
      if (m === 'pa') return [ds('Sistólica', 'presion_sistolica', '#dc2626'), ds('Diastólica', 'presion_diastolica', '#f97316')];
      if (m === 'peso') return [ds('Peso (kg)', 'peso', acc), ds('IMC', 'imc', '#7c3aed', 'y2', [5, 4])];
      const s = SIGNOS[m as ClaveSigno];
      return [ds(`${s[0]} (${s[1]})`, m as ClaveSigno, acc)];
    };
    if (m === 'pa') banda = [60, 139];
    else if (m !== 'peso') { const s = SIGNOS[m as ClaveSigno]; if (s[4] != null && s[5] != null) banda = [s[4], s[5]]; }
    const b = banda;
    const pl: Plugin<'line'>[] = b ? [{
      id: 'hcBanda',
      beforeDraw: (ch) => {
        const { ctx, chartArea: a, scales: { y } } = ch;
        if (!a || !y) return;
        const t = y.getPixelForValue(b[1]), bo = y.getPixelForValue(b[0]);
        ctx.save(); ctx.fillStyle = 'rgba(5,150,105,.07)';
        ctx.fillRect(a.left, Math.max(a.top, t), a.right - a.left, Math.min(a.bottom, bo) - Math.max(a.top, t)); ctx.restore();
      },
    }] : [];
    const c = (tc: string, acc: string): ChartConfiguration<'line'> => ({
      type: 'line', data: { labels: ls.map((x) => corta(x.fecha_consulta)), datasets: sets(acc) },
      options: {
        plugins: { legend: { labels: { color: tc, boxWidth: 10 } } },
        scales: { x: { ticks: { color: tc }, grid: { display: false } }, y: { ticks: { color: tc }, grid: { color: 'rgba(100,116,139,.12)' } },
          ...(m === 'peso' ? { y2: { position: 'right' as const, ticks: { color: tc }, grid: { display: false } } } : {}) },
      },
    });
    return { cfg: c, plugins: pl };
  }, [m, ls]);

  if (!cs.length) return <><CabezaPane ico="heart-pulse" titulo="Signos vitales" /><Vacio icono="heart-pulse" titulo="Sin signos vitales" detalle="Los signos vitales se toman dentro de cada consulta (paso 1)." /></>;
  return (
    <>
      <CabezaPane ico="heart-pulse" titulo="Signos vitales" sub={`${cs.length} toma${cs.length === 1 ? '' : 's'} · se registran en cada consulta`} />
      <div className="ck-chips hc-metr">
        {Object.entries(M).map(([k, [l, ic]]) => (
          <button key={k} type="button" className={`ck-chip${k === m ? ' is-active' : ''}`} aria-pressed={k === m} style={{ ['--k' as string]: 'var(--ck-acc)' }} onClick={() => setM(k)}><Icono n={ic} /> {l}</button>
        ))}
      </div>
      <div className="hc-svchart">
        {cs.length >= 2 ? <GraficaLinea key={m} cfg={cfg} plugins={plugins} etiqueta="Evolución de signos vitales" />
          : <p className="hc-box__vacio hc-pad"><Icono n="chart-line" /> Con dos o más tomas verás la evolución.</p>}
      </div>
      <div className="ck-card ck-lista hc-svtable">
        <div className="ck-filas-cont"><div className="ck-filas is-sinchk hc-svfilas" role="table" aria-label="Tomas de signos vitales" style={{ ['--n' as string]: COLS.length }}>
          <div className="ck-fila is-cab" role="row"><span role="columnheader">Fecha</span><span role="columnheader">PA</span>{COLS.map(([, l]) => <span key={l} role="columnheader">{l}</span>)}
            <span role="columnheader">IMC</span><span role="columnheader">Glucosa</span><span role="columnheader">P. abd.</span></div>
              {cs.map((c, i) => {
                const s = c.signos!;
                const cel = (k: ClaveSigno, l: string) => { const f = banderaSigno(k, s[k]); return <div key={k} className={f && f !== 'ok' ? `hc-f-${f}` : ''}><span className="ck-fila__lbl">{l}</span>{s[k] != null ? svFmt(k, s[k]) : '—'}</div>; };
                const fs = banderaSigno('presion_sistolica', s.presion_sistolica);
                const fpa = fs === 'alto' || banderaSigno('presion_diastolica', s.presion_diastolica) === 'alto' ? 'alto' : fs === 'bajo' ? 'bajo' : '';
                const [imcT, imcC] = categoriaImc(s.imc);
                return (
                  <div key={c.id} role="row" className="ck-fila" style={{ ['--i' as string]: i, ['--k' as string]: fpa ? '#ef4444' : 'var(--ck-acc)' }}>
                    <div className="ck-fila__main"><div className="ck-when"><b>{fecha(c.fecha_consulta)}</b><small>{c.medico_nombre}</small></div></div>
                    <div className={fpa ? `hc-f-${fpa}` : ''}><span className="ck-fila__lbl">PA</span>{paTxt(s)}</div>
                    {COLS.map(([k, l]) => cel(k, l))}
                    <div className={s.imc != null && imcC !== 'ok' ? 'hc-f-alto' : ''}><span className="ck-fila__lbl">IMC</span>{s.imc != null ? <>{nf(s.imc, 1)} <small>{imcT}</small></> : '—'}</div>
                    {cel('glucosa', 'Glucosa')}{cel('perimetro_abdominal', 'P. abd.')}
                  </div>
                );
              })}
        </div></div>
      </div>
    </>
  );
}
