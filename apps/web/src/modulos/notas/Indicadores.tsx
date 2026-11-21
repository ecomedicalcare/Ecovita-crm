import type { StatsNotas } from '@ecovita/shared';
import { Contador, Icono, nf } from '@/kit';

/**
 * Indicadores (nex-kpis del CRM): total con la barra borradores/firmadas/anuladas, hoy (vs. ayer y minigráfica de 14 días),
 * este mes (vs. el anterior), borradores (con el aviso de los de más de 3 días, F5), firmadas y con estudios (anillos).
 * Los que se pueden tocar filtran la tabla.
 */
const pct = (n: number, t: number) => (t ? Math.round((n * 100) / t) : 0);

function Spark({ v }: { v: number[] }) {
  const max = Math.max(1, ...v), w = 120, h = 32, paso = w / Math.max(1, v.length - 1);
  const pts = v.map((x, i) => `${(i * paso).toFixed(1)},${(h - 2 - (x / max) * (h - 6)).toFixed(1)}`).join(' ');
  return (
    <svg className="nt-spark" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" role="img" aria-label={`Notas por día, últimos 14 días: ${v.join(', ')}`}>
      <polygon points={`0,${h} ${pts} ${w},${h}`} className="nt-spark__a" /><polyline points={pts} className="nt-spark__l" />
    </svg>);
}
const Delta = ({ a, b, txt }: { a: number; b: number; txt: string }) => {
  if (!b) return <span className="nt-kpi__sub">{txt}: <b>{nf(b)}</b></span>;
  const d = Math.round(((a - b) / b) * 100);
  return <span className={`nt-kpi__sub nt-delta ${d >= 0 ? 'is-up' : 'is-down'}`}><Icono n={d >= 0 ? 'trending-up' : 'trending-down'} /> {d >= 0 ? '+' : ''}{d}% {txt.toLowerCase()} ({nf(b)})</span>;
};

interface Props { s: StatsNotas | undefined; filtrar: (c: { estado?: string; adj?: boolean; hoy?: boolean; mes?: boolean }) => void }
export function Indicadores({ s, filtrar }: Props) {
  if (!s) return <div className="nt-kpis" aria-busy="true">{Array.from({ length: 6 }, (_, i) => <div key={i} className="ck-card nt-kpi eco-esqueleto"><i /><i /></div>)}</div>;
  const e = s.estados, k = s.kpi, t = s.total || 1;
  const Tile = ({ cls, ico, lbl, n, children, onClick, titulo }: { cls: string; ico: string; lbl: string; n: number; children?: React.ReactNode; onClick?: () => void; titulo?: string }) => {
    const cuerpo = <><span className="nt-kpi__top"><span className="nt-kpi__ico"><Icono n={ico} /></span><span className="ck-lbl">{lbl}</span></span>
      <span className="nt-kpi__num"><Contador valor={n} /></span>{children}</>;
    return onClick ? <button type="button" className={`ck-card nt-kpi ${cls}`} title={titulo} onClick={onClick}>{cuerpo}</button> : <article className={`ck-card nt-kpi ${cls}`}>{cuerpo}</article>;
  };
  return (
    <div className="nt-kpis">
      <Tile cls="nt-kpi--acc" ico="files" lbl="Total de notas" n={s.total}>
        <span className="nt-stack" role="img" aria-label={`Borradores ${e.borrador}, firmadas ${e.finalizado}, anuladas ${e.anulado}`}>
          <i className="s-bo" style={{ width: `${pct(e.borrador, t)}%` }} /><i className="s-fi" style={{ width: `${pct(e.finalizado, t)}%` }} /><i className="s-an" style={{ width: `${pct(e.anulado, t)}%` }} /></span>
        <span className="nt-kpi__sub">{nf(k.pacientes)} paciente(s) con seguimiento</span>
      </Tile>
      <Tile cls="nt-kpi--ok" ico="calendar-check" lbl="Notas de hoy" n={k.hoy} onClick={() => filtrar({ hoy: true })} titulo="Ver las notas de hoy">
        <Delta a={k.hoy} b={k.ayer} txt="Ayer" /><Spark v={s.spark} />
      </Tile>
      <Tile cls="nt-kpi--info" ico="calendar-days" lbl="Notas este mes" n={k.mes} onClick={() => filtrar({ mes: true })} titulo="Ver las notas de este mes">
        <Delta a={k.mes} b={k.mes_ant} txt="Mes pasado" />
        <span className="nt-bar"><i style={{ width: `${Math.min(100, pct(k.mes, Math.max(k.mes, k.mes_ant)))}%` }} /></span>
      </Tile>
      <Tile cls={`nt-kpi--warn${k.viejos ? ' is-alerta' : ''}`} ico="hourglass" lbl="Borradores sin firmar" n={e.borrador} onClick={() => filtrar({ estado: 'borrador' })} titulo="Ver los borradores">
        <span className="nt-kpi__sub">{k.viejos ? <><Icono n="triangle-alert" /> <b>{nf(k.viejos)}</b> con más de 3 días</> : 'Por completar y firmar'}</span>
      </Tile>
      <Tile cls="nt-kpi--ok" ico="circle-check" lbl="Firmadas" n={e.finalizado} onClick={() => filtrar({ estado: 'finalizado' })} titulo="Ver las firmadas">
        <span className="ck-ringwrap"><span className="ck-ring" style={{ ['--ck-p' as string]: pct(e.finalizado, t) }}><b>{pct(e.finalizado, t)}%</b></span>
          <span className="ck-ringwrap__t"><small>del total</small></span></span>
      </Tile>
      <Tile cls="nt-kpi--viol" ico="paperclip" lbl="Con estudios" n={k.con_adj} onClick={() => filtrar({ adj: true })} titulo="Ver las que tienen estudios">
        <span className="ck-ringwrap"><span className="ck-ring" style={{ ['--ck-p' as string]: pct(k.con_adj, t) }}><b>{pct(k.con_adj, t)}%</b></span>
          <span className="ck-ringwrap__t"><small>análisis o imágenes</small></span></span>
      </Tile>
    </div>
  );
}
