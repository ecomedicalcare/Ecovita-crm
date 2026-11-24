import { GRAF_OPC, SERIES_GRAF, type GraficosPz, type Preferencias } from '@ecovita/shared';
import { usePaleta } from '@/kit';
import { CampoSelect } from './Campos';

/** Pestaña «Gráficos»: paleta de las series, esquinas, líneas, cuadrícula, leyenda y animación de todas las gráficas, con vista previa. */
interface Props { prefs: Preferencias; cambiar: <K extends keyof Preferencias>(k: K, v: Preferencias[K]) => void }

export function Graficos({ prefs, cambiar }: Props) {
  const g = prefs.graficos, p = usePaleta(), poner = (n: Partial<GraficosPz>) => cambiar('graficos', { ...g, ...n });
  const series = SERIES_GRAF[g.paleta] ?? p.series, alt = [62, 88, 48, 74, 92, 58], linea = [30, 46, 38, 64, 56, 80];
  const pts = linea.map((y, i) => [20 + i * 52, 100 - y] as const);
  const d = g.lineas === 'rectas' ? `M${pts.map(([x, y]) => `${x},${y}`).join(' L')}` : pts.reduce((a, [x, y], i) => (i ? `${a} C${pts[i - 1]![0] + 26},${pts[i - 1]![1]} ${x - 26},${y} ${x},${y}` : `M${x},${y}`), '');
  const sw = (k: keyof GraficosPz, t: string, desc: string) => <label className="pz-sw"><span><b>{t}</b><small>{desc}</small></span>
    <input type="checkbox" checked={!!g[k]} onChange={(e) => poner({ [k]: e.target.checked } as Partial<GraficosPz>)} /><span className="pz-sw__t" aria-hidden="true" /></label>;
  return (
    <div className="pz-graf">
      <div className="pz-grid">
        <CampoSelect etiqueta="Paleta de las series" valor={g.paleta} opciones={GRAF_OPC.paleta} onCambiar={(v) => poner({ paleta: v })} />
        <CampoSelect etiqueta="Esquinas de barras y anillos" valor={g.esquinas} opciones={GRAF_OPC.esquinas} onCambiar={(v) => poner({ esquinas: v })} />
        <CampoSelect etiqueta="Líneas" valor={g.lineas} opciones={GRAF_OPC.lineas} onCambiar={(v) => poner({ lineas: v })} />
        <CampoSelect etiqueta="Leyenda" valor={g.leyenda} opciones={GRAF_OPC.leyenda} onCambiar={(v) => poner({ leyenda: v })} />
      </div>
      <div className="pz-graf__dos">
        <div className="pz-tema">{sw('cuadricula', 'Cuadrícula', 'Las líneas guía detrás de las barras')}{sw('animacion', 'Animación', 'Las gráficas crecen al aparecer')}</div>
        <figure className="pz-graf__prev" aria-label="Vista previa de las gráficas">
          <svg viewBox="0 0 300 120" role="img" aria-hidden="true">
            {g.cuadricula && [20, 45, 70, 95].map((y) => <line key={y} x1="10" x2="290" y1={y} y2={y} className="pz-graf__grid" />)}
            {alt.map((h, i) => <rect key={i} x={14 + i * 52} y={100 - h} width="26" height={h} rx={g.esquinas === 'rectas' ? 0 : 6} fill={series[i % series.length]} opacity=".85" className={g.animacion ? 'is-anim' : ''} style={{ animationDelay: `${i * 60}ms` }} />)}
            <path d={d} fill="none" stroke={series[1]} strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          {g.leyenda !== 'oculta' && <figcaption className={g.leyenda === 'arriba' ? 'is-arriba' : ''}>{['Citas', 'Estudios'].map((t, i) => <span key={t}><i style={{ background: series[i] }} />{t}</span>)}</figcaption>}
          <div className="pz-graf__sw">{series.slice(0, 7).map((c) => <i key={c} style={{ background: c }} />)}</div>
        </figure>
      </div>
      <p className="pz-nota">Se aplica a todas las gráficas del CRM (Pulso, análisis, reportes) la próxima vez que se dibujan.</p>
    </div>
  );
}
