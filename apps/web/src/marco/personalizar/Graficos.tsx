import { GRAF_OPC, SERIES_GRAF, type GraficosPz, type Preferencias } from '@ecovita/shared';
import { usePaleta } from '@/kit';
import { CampoSelect, FilaInterruptor } from './Campos';
import { Grilla, Nota } from './piezas';

/** Pestaña «Gráficos»: paleta de las series, esquinas, líneas, cuadrícula, leyenda y animación de todas las gráficas, con vista previa. */
interface Props { prefs: Preferencias; cambiar: <K extends keyof Preferencias>(k: K, v: Preferencias[K]) => void }

export function Graficos({ prefs, cambiar }: Props) {
  const g = prefs.graficos, p = usePaleta(), poner = (n: Partial<GraficosPz>) => cambiar('graficos', { ...g, ...n });
  const series = SERIES_GRAF[g.paleta] ?? p.series, alt = [62, 88, 48, 74, 92, 58], linea = [30, 46, 38, 64, 56, 80];
  const pts = linea.map((y, i) => [20 + i * 52, 100 - y] as const);
  const d = g.lineas === 'rectas' ? `M${pts.map(([x, y]) => `${x},${y}`).join(' L')}` : pts.reduce((a, [x, y], i) => (i ? `${a} C${pts[i - 1]![0] + 26},${pts[i - 1]![1]} ${x - 26},${y} ${x},${y}` : `M${x},${y}`), '');
  const sw = (k: keyof GraficosPz, t: string, desc: string) => <FilaInterruptor titulo={t} detalle={desc} activo={!!g[k]} onCambiar={(v) => poner({ [k]: v } as Partial<GraficosPz>)} />;
  return (
    <div className="flex flex-col gap-4">
      <Grilla>
        <CampoSelect etiqueta="Paleta de las series" valor={g.paleta} opciones={GRAF_OPC.paleta} onCambiar={(v) => poner({ paleta: v })} />
        <CampoSelect etiqueta="Esquinas de barras y anillos" valor={g.esquinas} opciones={GRAF_OPC.esquinas} onCambiar={(v) => poner({ esquinas: v })} />
        <CampoSelect etiqueta="Líneas" valor={g.lineas} opciones={GRAF_OPC.lineas} onCambiar={(v) => poner({ lineas: v })} />
        <CampoSelect etiqueta="Leyenda" valor={g.leyenda} opciones={GRAF_OPC.leyenda} onCambiar={(v) => poner({ leyenda: v })} />
      </Grilla>
      <div className="grid items-start gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">{sw('cuadricula', 'Cuadrícula', 'Las líneas guía detrás de las barras')}{sw('animacion', 'Animación', 'Las gráficas crecen al aparecer')}</div>
        <figure className="m-0 flex flex-col gap-2 rounded-2xl border border-border bg-card p-3.5" aria-label="Vista previa de las gráficas">
          <svg viewBox="0 0 300 120" role="img" aria-hidden="true" className="h-auto w-full">
            {g.cuadricula && [20, 45, 70, 95].map((y) => <line key={y} x1="10" x2="290" y1={y} y2={y} className="stroke-border" />)}
            {alt.map((h, i) => <rect key={i} x={14 + i * 52} y={100 - h} width="26" height={h} rx={g.esquinas === 'rectas' ? 0 : 6} fill={series[i % series.length]} opacity=".85" className={g.animacion ? 'origin-bottom transform-caja animable:animate-crecer' : ''} style={{ animationDelay: `${i * 60}ms` }} />)}
            <path d={d} fill="none" stroke={series[1]} strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          {g.leyenda !== 'oculta' && <figcaption className={`flex justify-center gap-3 text-xs text-muted-foreground ${g.leyenda === 'arriba' ? '-order-1' : ''}`}>{['Citas', 'Estudios'].map((t, i) => <span key={t}><i className="mr-1 inline-block size-2 rounded-full" style={{ background: series[i] }} />{t}</span>)}</figcaption>}
          <div className="flex gap-0.5">{series.slice(0, 7).map((c) => <i key={c} className="h-1.5 flex-1 rounded-full" style={{ background: c }} />)}</div>
        </figure>
      </div>
      <Nota>Se aplica a todas las gráficas del CRM (Pulso, análisis, reportes) la próxima vez que se dibujan.</Nota>
    </div>
  );
}
