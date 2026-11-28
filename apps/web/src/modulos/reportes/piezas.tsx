import { ConmutadorVista, MapaCalor, useVista3D } from '@/kit/graficas';
import type { ReactNode } from 'react';
import type { KpiRep } from '@ecovita/shared';
import { Icono, KpiChispa, nf } from '@/kit';

/** Colores con significado (estados, ingresos y gastos): fijos a propósito. El resto de las series sale de Personalizar › Gráficos (usePaleta). */
/** Piezas de Reportes: tarjeta con título, KPI con su variación y mini serie, leyenda, barras de lista, embudo y mapa de calor. */
export const C = { comp: '#22c55e', conf: '#3b82f6', pend: '#f59e0b', canc: '#ef4444', ing: '#14b8a6', gas: '#f43f5e', neto: '#6366f1' };
export const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const corto = (n: number) => (Math.abs(n) >= 1e6 ? `${nf(n / 1e6, 1)} M` : Math.abs(n) >= 1e3 ? `${nf(Math.round(n / 1e3))} mil` : nf(Math.round(n)));
export const valorKpi = (k: KpiRep) => (k.fmt === 'money' ? rd(k.v) : k.fmt === 'pct' ? `${nf(k.v, 1)} %` : nf(k.v));
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const etqFecha = (k: string, agr: 'dia' | 'semana' | 'mes') => (agr === 'mes' ? `${MES[+k.slice(5, 7) - 1]} ${k.slice(2, 4)}` : `${+k.slice(8, 10)} ${MES[+k.slice(5, 7) - 1]}`);

export function Kpi({ etiqueta, icono, k, nota }: { etiqueta: string; icono: string; k?: KpiRep; nota?: string }) {
  if (!k) return null;
  // «menos es mejor» (cancelación, gastos): una subida se pinta como mala
  const cambio = k.delta ?? undefined, malo = cambio !== undefined && (k.inv ? cambio > 0 : cambio < 0);
  return (
    <div className={`rp-kpi${malo ? ' is-malo' : ''}`} title={k.prev !== null ? `Período anterior: ${valorKpi({ ...k, v: k.prev })}` : undefined}>
      <KpiChispa etiqueta={etiqueta} icono={icono} valor={valorKpi(k)} serie={k.serie ?? []} cambio={cambio} sufijoCambio=" vs. anterior" />
      {nota && <small className="rp-kpi__nota">{nota}</small>}
    </div>
  );
}

export const Tarjeta = ({ titulo, icono, hint, span = 6, children }: { titulo: string; icono: string; hint?: string; span?: 4 | 5 | 6 | 7 | 8 | 12; children: ReactNode }) => (
  <article className={`ck-card rp-card rp-span-${span}`}>
    <header className="rp-card__head"><h2><Icono n={icono} /> {titulo}</h2>{hint && <span className="rp-card__hint">{hint}</span>}</header>
    {children}
  </article>
);

export const Leyenda = ({ items }: { items: [string, string, (string | number)?][] }) => (
  <ul className="rp-leyenda">{items.map(([c, t, v]) => <li key={t}><i style={{ background: c }} />{t}{v !== undefined && <b>{typeof v === 'number' ? nf(v) : v}</b>}</li>)}</ul>
);

export function Barras({ filas, dinero = false }: { filas: { k: string; v: number; sub?: number; extra?: string }[]; dinero?: boolean }) {
  if (!filas.length) return <p className="rp-vacio">Sin datos en este período.</p>;
  const max = Math.max(1, ...filas.map((f) => f.v));
  return (
    <ul className="rp-barras">{filas.map((f, i) => (
      <li key={f.k} style={{ ['--i' as string]: i }}>
        <span className="rp-barras__k">{f.k}</span><b>{dinero ? rd(f.v) : nf(f.v)}</b>
        <span className="rp-barras__track"><i style={{ width: `${(f.v / max) * 100}%` }} />{f.sub !== undefined && <i className="is-sub" style={{ width: `${(f.sub / max) * 100}%` }} />}</span>
        {f.extra && <small>{f.extra}</small>}
      </li>))}
    </ul>
  );
}

export function Embudo({ filas }: { filas: { k: string; n: number }[] }) {
  const base = filas[0]?.n ?? 0;
  if (!base) return <p className="rp-vacio">Sin citas en este período.</p>;
  return (
    <div className="rp-embudo">{filas.map((r, i) => (
      <div key={r.k} className="rp-embudo__f" style={{ ['--i' as string]: i }}>
        <span>{r.k}</span><span className="rp-embudo__t"><i style={{ width: `${Math.max(6, (r.n / base) * 100)}%` }}>{nf(r.n)}</i></span><b>{Math.round((r.n / base) * 100)} %</b>
      </div>))}
    </div>
  );
}

/** Mapa de calor día × hora con 2D · 3D y burbuja (dash-7 · §1i). La cifra de cada celda está en la burbuja y en la tabla. */
export function Calor({ h }: { h: { m: number[][]; hmin: number; hmax: number } }) {
  const [vista, setVista, giro, girar] = useVista3D('rep:calor');
  if (!h.m.flat().some((n) => n > 0)) return <p className="rp-vacio">Sin citas en este período.</p>;
  const horas = Array.from({ length: h.hmax - h.hmin + 1 }, (_, i) => h.hmin + i);
  return (
    <div className="ck-grafbarras">
      <div className="ck-grafbarras__her"><ConmutadorVista vista={vista} onVista={setVista} onGirar={girar} /></div>
      <MapaCalor cifras vista={vista} giro={giro} etiqueta="Citas por día y hora" etiquetaPico="Hora pico" formato={(n) => `${n} ${n === 1 ? 'cita' : 'citas'}`}
        filas={DIAS} columnas={horas.map((x) => `${x % 12 || 12} ${x < 12 ? 'a. m.' : 'p. m.'}`)} ejeColumnas={horas.map((x) => `${x % 12 || 12}${x < 12 ? 'a' : 'p'}`)}
        valores={h.m.map((fila) => horas.map((x) => fila[x] ?? 0))} />
    </div>
  );
}
export const Vacio = ({ txt, icono = 'lock' }: { txt: string; icono?: string }) => <div className="ck-card rp-sinpermiso"><Icono n={icono} /><p>{txt}</p></div>;
