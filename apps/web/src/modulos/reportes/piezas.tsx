import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { KpiRep } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { Chip } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { Boton, Icono, Leyenda as LeyendaKit, Tarjeta as TarjetaKit, TarjetaCifra, Vacio as VacioKit, cambioCifra, nf } from '@/kit';
import { ConmutadorVista, MapaCalor, useVista3D } from '@/kit/graficas';
import { cn } from '@/lib/utils';
import { SIN_DATOS } from './clases';

/** Colores con significado (estados, ingresos y gastos): fijos a propósito. El resto de las series sale de Personalizar › Gráficos (usePaleta). */
/** Piezas de Reportes: tarjeta con título, KPI con su variación y mini serie, leyenda, barras de lista, embudo y mapa de calor. */
export const C = { comp: '#22c55e', conf: '#3b82f6', pend: '#f59e0b', canc: '#ef4444', ing: '#14b8a6', gas: '#f43f5e', neto: '#6366f1' };
export const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
export const rd = (n: number) => `RD$ ${n.toLocaleString('es-DO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const corto = (n: number) => (Math.abs(n) >= 1e6 ? `${nf(n / 1e6, 1)} M` : Math.abs(n) >= 1e3 ? `${nf(Math.sign(n) * Math.round(Math.abs(n) / 1e3))} mil` : nf(Math.sign(n) * Math.round(Math.abs(n))));
export const valorKpi = (k: KpiRep) => (k.fmt === 'money' ? rd(k.v) : k.fmt === 'pct' ? `${nf(k.v, 1)} %` : nf(k.v));
const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const etqFecha = (k: string, agr: 'dia' | 'semana' | 'mes') => (agr === 'mes' ? `${MES[+k.slice(5, 7) - 1]} ${k.slice(2, 4)}` : `${+k.slice(8, 10)} ${MES[+k.slice(5, 7) - 1]}`);

export function Kpi({ etiqueta, icono, k, nota, alerta }: { etiqueta: string; icono: string; k?: KpiRep; nota?: string; alerta?: boolean }) {
  if (!k) return null;
  // «menos es mejor» (cancelación, gastos): una subida se pinta como mala
  return (
    <TarjetaCifra grande c={{ icono, etiqueta, valor: valorKpi(k), alerta,
      nota: nota ?? (k.prev !== null ? `Antes: ${valorKpi({ ...k, v: k.prev })}` : undefined), serie: k.serie ?? undefined,
      cambio: cambioCifra(k.delta, { sufijo: ' vs. anterior', inv: k.inv }),
      titulo: k.prev !== null ? `Período anterior: ${valorKpi({ ...k, v: k.prev })}` : undefined }} />
  );
}

/** Ancho de cada tarjeta en la rejilla de 12: en tablet y celular todas pasan a lo ancho. */
const SPAN = { 4: 'lg:col-span-4', 5: 'lg:col-span-5', 6: 'md:col-span-6', 7: 'lg:col-span-7', 8: 'lg:col-span-8', 12: '' } as const;

/** Tarjeta de un reporte: título con ícono, una ayuda a la derecha y el contenido. Sin `span` no va en la rejilla. */
export const Tarjeta = ({ titulo, icono, hint, span, children }: { titulo: string; icono: string; hint?: ReactNode; span?: keyof typeof SPAN; children: ReactNode }) => (
  <TarjetaKit como="article" clase={cn('min-w-0 gap-4 print:break-inside-avoid', span && ['col-span-12', SPAN[span]])}>
    <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h2 className="m-0 inline-flex items-center gap-2 text-base font-bold text-foreground [&_svg]:size-4 [&_svg]:text-primary"><Icono n={icono} /> {titulo}</h2>
      {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
    </header>
    {children}
  </TarjetaKit>
);

export const Leyenda = ({ items }: { items: [string, string, (string | number)?][] }) => (
  <LeyendaKit items={items.map(([color, etiqueta, v]) => ({ color, etiqueta, valor: v === undefined ? undefined : typeof v === 'number' ? nf(v) : v }))} />
);

export function Barras({ filas, dinero = false }: { filas: { k: string; v: number; sub?: number; extra?: string }[]; dinero?: boolean }) {
  if (!filas.length) return <p className={SIN_DATOS}>Sin datos en este período.</p>;
  const max = Math.max(1, ...filas.map((f) => f.v));
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">{filas.map((f) => (
      <li key={f.k} className="grid grid-cols-contenido-accion gap-x-2 gap-y-1 text-sm">
        <span className="min-w-0 wrap-anywhere">{f.k}</span><b className="tabular-nums">{dinero ? rd(f.v) : nf(f.v)}</b>
        <span className="relative col-span-full h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <i className="absolute inset-y-0 left-0 rounded-full bg-k" style={{ width: `${(f.v / max) * 100}%`, ['--k' as string]: C.ing }} />
          {f.sub !== undefined && <i className="absolute inset-y-0 left-0 rounded-full bg-k opacity-85" style={{ width: `${(f.sub / max) * 100}%`, ['--k' as string]: C.comp }} />}
        </span>
        {f.extra && <small className="col-span-full text-xs text-muted-foreground">{f.extra}</small>}
      </li>))}
    </ul>
  );
}

export function Embudo({ filas }: { filas: { k: string; n: number }[] }) {
  const base = filas[0]?.n ?? 0;
  if (!base) return <p className={SIN_DATOS}>Sin citas en este período.</p>;
  return (
    <div className="flex flex-col gap-2">{filas.map((r) => (
      <div key={r.k} className="grid grid-cols-rp-embudo items-center gap-2 text-sm">
        <span>{r.k}</span>
        <span className="h-7 overflow-hidden rounded-lg bg-muted">
          <i className="flex h-full min-w-9 items-center rounded-lg bg-primary px-2 text-xs font-bold text-primary-foreground not-italic" style={{ width: `${Math.max(6, (r.n / base) * 100)}%` }}>{nf(r.n)}</i>
        </span>
        <b className="tabular-nums">{Math.round((r.n / base) * 100)} %</b>
      </div>))}
    </div>
  );
}

/** Mapa de calor día × hora con 2D · 3D y burbuja (dash-7 · §1i). La cifra de cada celda está en la burbuja y en la tabla. */
export function Calor({ h }: { h: { m: number[][]; hmin: number; hmax: number } }) {
  const [vista, setVista, giro, girar] = useVista3D('rep:calor');
  if (!h.m.flat().some((n) => n > 0)) return <p className={SIN_DATOS}>Sin citas en este período.</p>;
  const horas = Array.from({ length: h.hmax - h.hmin + 1 }, (_, i) => h.hmin + i);
  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex justify-end print:hidden"><ConmutadorVista vista={vista} onVista={setVista} onGirar={girar} /></div>
      <MapaCalor cifras vista={vista} giro={giro} etiqueta="Citas por día y hora" etiquetaPico="Hora pico" formato={(n) => `${n} ${n === 1 ? 'cita' : 'citas'}`}
        filas={DIAS} columnas={horas.map((x) => `${x % 12 || 12} ${x < 12 ? 'a. m.' : 'p. m.'}`)} ejeColumnas={horas.map((x) => `${x % 12 || 12}${x < 12 ? 'a' : 'p'}`)}
        valores={h.m.map((fila) => horas.map((x) => fila[x] ?? 0))} />
    </div>
  );
}

/** Sin permiso o sin datos para la pestaña entera. */
export const Vacio = ({ txt, icono = 'lock' }: { txt: string; icono?: string }) => <TarjetaKit><VacioKit icono={icono} titulo={txt} /></TarjetaKit>;

/** Error de carga con su salida. */
export const ErrorRep = ({ txt, reintentar }: { txt: string; reintentar?: () => void }) => (
  <Aviso tono="peligro" icono="triangle-alert" accion={reintentar && <Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={reintentar}>Reintentar</Boton>}>{txt}</Aviso>
);

/** Fichas para elegir la vista (comerciales, producción) y el CSV a la derecha. */
export function BarraVistas<K extends string>({ etiqueta, vistas, activa, onCambiar, csv }: {
  etiqueta: string; vistas: readonly (readonly [K, string, string])[]; activa: K; onCambiar: (k: K) => void; csv?: { ok: boolean; fn: () => void };
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
      <div className="flex min-w-0 flex-1 flex-wrap gap-2" role="group" aria-label={etiqueta}>{vistas.map(([k, t, i]) => (
        <Chip key={k} seleccionado={activa === k} aria-pressed={activa === k} icono={i} onClick={() => onCambiar(k)}>{t}</Chip>))}</div>
      {csv && <Boton variante="ghost" tamano="sm" icono="download" disabled={!csv.ok} onClick={csv.fn}>CSV</Boton>}
    </div>
  );
}

/** Enlace a otro reporte que vive en su módulo (Inventario, Contabilidad, Compras…); sin `to`, llega más adelante. */
export function Enlace({ to, icono, titulo, sub, pronto }: { to?: string | null; icono: string; titulo: string; sub: string; pronto?: string }) {
  const cuerpo = <>
    <span className="grid size-9 flex-none place-items-center rounded-md bg-primary/12 text-primary dark:text-primary-claro [&_svg]:size-4"><Icono n={icono} /></span>
    <span className="flex min-w-0 flex-1 flex-col"><b className="text-sm">{titulo}</b><small className="text-xs text-muted-foreground">{sub}</small></span>
    {to ? <Icono n="chevron-right" className="size-4 flex-none text-muted-foreground" /> : pronto && <Insignia>{pronto}</Insignia>}
  </>;
  const base = 'flex min-w-0 items-center gap-2 rounded-md border border-transparent bg-muted/60 p-2 text-foreground no-underline';
  return to ? <Link className={cn(base, 'transition hover:border-primary/35 hover:bg-primary/6 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none')} to={to}>{cuerpo}</Link>
    : <div className={cn(base, 'opacity-60')} aria-disabled="true">{cuerpo}</div>;
}
/** Rejilla de los enlaces. */
export const ENLACES = 'grid grid-cols-rp-enlaces gap-2';

/** Anillo de asistencia (0–100 %) del ranking de médicos, del color de su fila. */
export const Anillo = ({ p }: { p: number }) => (
  <span className="relative grid size-11 place-items-center text-xs font-bold text-foreground" title="Asistencia">
    <svg viewBox="0 0 36 36" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
      <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" className="stroke-muted" />
      <circle cx="18" cy="18" r="15.5" fill="none" strokeWidth="3.5" pathLength={100} strokeDasharray={`${Math.max(0, Math.min(100, p))} 100`} strokeLinecap="round" className="stroke-k" />
    </svg>
    {nf(p)}%
  </span>
);
