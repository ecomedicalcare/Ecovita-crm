import { useMemo, useState } from 'react';
import type { ChartConfiguration, Plugin } from 'chart.js';
import { SIGNOS, categoriaImc, type ClaveSigno, type ExpedienteHc } from '@ecovita/shared';
import { Celda, CeldaTitulo, Fila, Icono, Lista, Tabla, Vacio, corta, fecha, nf } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { cn } from '@/lib/utils';
import { VACIO_CAJA } from '../clases';
import { CabezaPane, banderaSigno, paTxt, svFmt } from '../util';
import { GraficaLinea } from './Grafica';
import { NARANJA_CLARO, ROJO, ROJO_CLARO, VIOLETA } from '../colores';

/**
 * Signos vitales: elige la métrica (presión, FC, peso e IMC, glucosa, temperatura, saturación), su evolución con la banda
 * de valores normales y la tabla de todas las tomas con los valores fuera de rango marcados.
 */
const M: Record<string, [string, string]> = {
  pa: ['Presión arterial', 'heart-pulse'], frecuencia_cardiaca: ['Frecuencia cardíaca', 'activity'], peso: ['Peso e IMC', 'scale'],
  glucosa: ['Glucosa', 'droplet'], temperatura: ['Temperatura', 'thermometer'], saturacion_o2: ['Saturación', 'wind'],
};
/** Valor fuera de rango en la tabla: rojo si es alto, azul si es bajo. */
const FUERA: Record<string, string> = { alto: 'font-extrabold text-destructive-texto', bajo: 'font-extrabold text-info-texto' };
const COLS: [ClaveSigno, string][] = [['frecuencia_cardiaca', 'FC'], ['frecuencia_resp', 'FR'], ['temperatura', 'Temp.'], ['saturacion_o2', 'SatO₂'], ['peso', 'Peso'], ['talla', 'Talla']];

/** Columnas de la tabla de tomas: fecha y médico, presión y una columna pareja por cada signo. */
const TABLA = `minmax(9rem, 1.4fr) minmax(5.5rem, .9fr) repeat(${COLS.length + 3}, minmax(4rem, .7fr))`;

export function TabSignos({ d }: { d: ExpedienteHc }) {
  const [m, setM] = useState('pa');
  const cs = d.consultas.filter((c) => c.signos);
  const ls = useMemo(() => [...cs].reverse(), [d]); // eslint-disable-line react-hooks/exhaustive-deps
  const { cfg, plugins } = useMemo(() => {
    let banda: [number, number] | null = null;
    const ds = (label: string, k: ClaveSigno | 'imc', color: string, eje = 'y', dash: number[] = []) =>
      ({ label, data: ls.map((c) => c.signos![k]), borderColor: color, backgroundColor: color, tension: 0.35, pointRadius: 4, pointHoverRadius: 6, spanGaps: true, yAxisID: eje, borderDash: dash });
    const sets = (acc: string) => {
      if (m === 'pa') return [ds('Sistólica', 'presion_sistolica', ROJO), ds('Diastólica', 'presion_diastolica', NARANJA_CLARO)];
      if (m === 'peso') return [ds('Peso (kg)', 'peso', acc), ds('IMC', 'imc', VIOLETA, 'y2', [5, 4])];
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
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Métrica">
        {Object.entries(M).map(([k, [l, ic]]) => <Chip key={k} icono={ic} seleccionado={k === m} onClick={() => setM(k)}>{l}</Chip>)}
      </div>
      <div className="relative mb-6 h-72 max-md:h-60">
        {cs.length >= 2 ? <GraficaLinea key={m} cfg={cfg} plugins={plugins} etiqueta="Evolución de signos vitales" />
          : <p className={cn(VACIO_CAJA, 'p-4')}><Icono n="chart-line" /> Con dos o más tomas verás la evolución.</p>}
      </div>
      <Lista etiqueta="Tomas de signos vitales">
        <Tabla etiqueta="Tomas de signos vitales" acciones={false} cols={TABLA}
          cabeceras={['Fecha', 'PA', ...COLS.map(([, l]) => ({ texto: l, num: true })), { texto: 'IMC', num: true }, { texto: 'Glucosa', num: true }, { texto: 'P. abd.', num: true }]}>
          {cs.map((c) => {
            const s = c.signos!;
            const cel = (k: ClaveSigno, l: string) => { const f = banderaSigno(k, s[k]); return <Celda key={k} etiqueta={l} num clase={FUERA[f ?? '']}>{s[k] != null ? svFmt(k, s[k]) : '—'}</Celda>; };
            const fs = banderaSigno('presion_sistolica', s.presion_sistolica);
            const fpa = fs === 'alto' || banderaSigno('presion_diastolica', s.presion_diastolica) === 'alto' ? 'alto' : fs === 'bajo' ? 'bajo' : '';
            const [imcT, imcC] = categoriaImc(s.imc);
            return (
              <Fila key={c.id} color={fpa ? ROJO_CLARO : 'var(--ck-acc)'}>
                <CeldaTitulo><b>{fecha(c.fecha_consulta)}</b><small>{c.medico_nombre}</small></CeldaTitulo>
                <Celda etiqueta="PA" clase={cn('tabular-nums', FUERA[fpa])}>{paTxt(s)}</Celda>
                {COLS.map(([k, l]) => cel(k, l))}
                <Celda etiqueta="IMC" num clase={s.imc != null && imcC !== 'ok' ? FUERA.alto : ''}>{s.imc != null ? <span>{nf(s.imc, 1)} <small className="font-semibold text-muted-foreground">{imcT}</small></span> : '—'}</Celda>
                {cel('glucosa', 'Glucosa')}{cel('perimetro_abdominal', 'P. abd.')}
              </Fila>
            );
          })}
        </Tabla>
      </Lista>
    </>
  );
}
