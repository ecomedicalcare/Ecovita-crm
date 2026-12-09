import { memo, useCallback } from 'react';
import type { ResumenInv, VistaInv } from '@ecovita/shared';
import { Contador, Icono, type Cifra, corta, nf } from '@/kit';
import { GraficaBarras } from '@/kit/graficas';
import { Grafica } from '@/kit/graficas/Grafica';
import { cant, rd, rdCorto, vence } from './util';

/**
 * Pulso del inventario, en el panel «Resumen» con la receta común (Carlos, 9-dic-2026): valor y salud del stock;
 * entradas contra salidas (30 días) a lo ancho; valor por categoría y lo más urgente; consumo por área a lo ancho.
 * Lo que filtra lleva a su vista y cada artículo urgente abre su kardex.
 */
/** Entradas contra salidas en valor (30 días), con 2D · 3D y burbuja (dash-7 · §1i). */
const GraficaES = memo(function GraficaES({ serie }: { serie: ResumenInv['serie'] }) {
  const cfg = useCallback(() => ({ type: 'bar', data: { labels: serie.map((x) => corta(x.d)), datasets: [
    { label: 'Entradas', data: serie.map((x) => x.e), backgroundColor: '#059669' },
    { label: 'Salidas', data: serie.map((x) => x.s), backgroundColor: '#ea580c' }] } }), [serie]);
  return <GraficaBarras cfg={cfg} clave="inv:pulso" etiqueta="Valor de entradas y salidas por día, últimos 30 días" formato={rd} etiquetaPico="Día pico" />;
});

const SALUD = [['agotados', 'Agotados', '#dc2626', 'agotados'], ['criticos', 'Bajo mínimo', '#ea580c', 'reponer'], ['bajos', 'Por reponer', '#d97706', 'reponer'],
  ['en_orden', 'En orden', '#059669', 'todos'], ['sin_registro', 'Sin registrar', '#94a3b8', 'sin_registro']] as const;

/** Valor del inventario por categoría (dona): las 6 de más valor y el resto junto. */
const Categorias = memo(function Categorias({ cats }: { cats: ResumenInv['categorias'] }) {
  const orden = [...cats].filter((c) => c.v > 0).sort((a, b) => b.v - a.v), top = orden.slice(0, 6), resto = orden.slice(6).reduce((a, c) => a + c.v, 0);
  const cfg = useCallback(() => ({ type: 'doughnut' as const, data: {
    labels: [...top.map((c) => c.c), ...(resto ? ['Otras'] : [])],
    datasets: [{ data: [...top.map((c) => c.v), ...(resto ? [resto] : [])], backgroundColor: [...top.map((c) => c.color), ...(resto ? [GRIS] : [])], borderWidth: 0 }] },
    options: { cutout: '66%', plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } },
      tooltip: { callbacks: { label: (c: { label: string; parsed: number }) => ` ${c.label}: ${rd(c.parsed)}` } } } } }), [top, resto]);
  if (!top.length) return <p className="m-0 text-sm text-muted-foreground">Aún no hay existencias con costo.</p>;
  return <Grafica cfg={cfg} alto={220} etiqueta="Valor del inventario por categoría" />;
});

const GRIS = SALUD[4][2];
const TONO: Record<string, [string, string]> = { agotado: ['Agotado', 'danger'], critico: ['Bajo mínimo', 'warn'], vencido: ['Vencido', 'danger'], vence: ['Por vencer', 'warn'] };

export function PulsoInv({ r, vista, ver }: { r: ResumenInv | undefined; vista: (v: VistaInv) => void; ver: (id: number) => void }) {
  if (!r) return <div className="ck-card ck-pulse" aria-busy="true"><div className="eco-esqueleto"><i /><i /><i /></div></div>;
  const k = r.kpi, tot = Math.max(1, SALUD.reduce((a, [c]) => a + k[c], 0)), hay = r.serie.some((x) => x.e || x.s);
  const e30 = r.serie.reduce((a, x) => a + x.e, 0), s30 = r.serie.reduce((a, x) => a + x.s, 0), maxA = Math.max(1, ...r.areas.map((a) => a.v));
  const urgentes = r.alertas.slice(0, 5);
  return (
    <div className="ck-card ck-pulse">
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Valor del inventario</span>
        <span className="ck-big iv-valor"><small className="iv-rd">RD$</small><Contador valor={Math.round(k.valor)} /></span>
        <div className="ck-facts"><span className="ck-fact"><Icono n="boxes" /> <b>{nf(k.activos)}</b> artículo(s) activos</span>
          {!k.agotados && !k.reponer && k.activos - k.sin_registro > 0 && <span className="ck-fact ck-fact--ok"><Icono n="circle-check" /> Todo en orden</span>}</div>
        <div className="ck-note"><Icono n="calendar-check" /> Hoy: <b>{nf(r.hoy.e)}</b> entrada(s) · <b>{nf(r.hoy.s)}</b> salida(s)</div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Salud del stock</span>
        <div className="ck-meter" role="img" aria-label="Artículos por estado de existencia">{SALUD.map(([c, l, col]) => <i key={c} style={{ background: col, width: `${(k[c] / tot) * 100}%` }} title={`${l}: ${k[c]}`} />)}</div>
        <div className="ck-legend iv-saludleg">{SALUD.map(([c, l, col, v]) => k[c] && c !== 'en_orden'
          ? <button type="button" key={c} className="iv-legbtn" style={{ ['--k' as string]: col }} onClick={() => vista(v)}>{l} <b>{nf(k[c])}</b></button>
          : <span key={c} style={{ ['--k' as string]: col }}>{l} <b>{nf(k[c])}</b></span>)}</div>
      </div>
      <div className="ck-pulse__cell ck-resumen__ancha">
        <span className="ck-lbl">Entradas y salidas · 30 días</span>
        <div className={`ck-chartbox iv-chartbox${hay ? '' : ' is-empty'}`}><GraficaES serie={r.serie} /><div className="ck-chartbox__empty">Sin movimientos en estos días</div></div>
        <div className="ck-legend"><span style={{ ['--k' as string]: '#059669' }}>Entradas <b>{rdCorto(e30)}</b></span><span style={{ ['--k' as string]: '#ea580c' }}>Salidas <b>{rdCorto(s30)}</b></span></div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Valor por categoría</span>
        <Categorias cats={r.categorias} />
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Lo más urgente</span>
        {urgentes.length ? <ul className="m-0 grid list-none gap-1.5 p-0">{urgentes.map((a) => {
          const [t, tono] = TONO[a.tipo] ?? TONO.critico!, v = vence(a.dias_vence), esVence = a.tipo === 'vencido' || a.tipo === 'vence';
          return <li key={`${a.tipo}-${a.id}`}><button type="button" onClick={() => ver(a.id)} title="Ver kardex"
            className="flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent p-1.5 text-left hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-sm">{a.nombre}</b>
              <small className="text-xs text-muted-foreground">{esVence && v ? v.t : `Hay ${cant(a.stock_actual)} de mín. ${cant(a.stock_minimo)} ${a.unidad}`}</small></span>
            <span className={`ck-tag ck-tag--${tono} flex-none`}>{t}</span></button></li>;
        })}</ul> : <p className="m-0 text-sm text-muted-foreground"><Icono n="circle-check" /> Nada urgente: todo en existencia y vigente.</p>}
        {r.alertas.length > 5 && <button type="button" className="iv-legbtn mt-1" onClick={() => vista('reponer')}>Ver las {nf(r.alertas.length)} alertas</button>}
      </div>
      <div className="ck-pulse__cell ck-resumen__ancha">
        <span className="ck-lbl">Consumo por área · 30 días</span>
        <ol className="iv-areas">{r.areas.length ? r.areas.map((a, i) => <li key={a.area} style={{ ['--i' as string]: i }}><span className="iv-areas__n">{a.area}</span>
          <span className="ck-bar"><i style={{ width: `${Math.round((a.v / maxA) * 100)}%` }} /></span><b>{rdCorto(a.v)}</b></li>)
          : <li className="ck-muted iv-areas__vacio">Sin salidas de consumo en 30 días.</li>}</ol>
      </div>
    </div>
  );
}

/** Cifras clave para la franja de arriba (plantilla de página): lo que filtra la lista es botón. */
export function cifrasInv(r: ResumenInv | undefined, vista: (v: VistaInv) => void): Cifra[] {
  const k = r?.kpi, n = (x: number | undefined) => (x === undefined ? '—' : nf(x));
  return [
    { icono: 'banknote', etiqueta: 'Valor', valor: k ? rdCorto(k.valor) : '—' },
    { icono: 'boxes', etiqueta: 'Activos', valor: n(k?.activos) },
    { icono: 'package-x', etiqueta: 'Agotados', valor: n(k?.agotados), onClick: () => vista('agotados') },
    { icono: 'shopping-cart', etiqueta: 'Por reponer', valor: n(k?.reponer), onClick: () => vista('reponer') },
    { icono: 'calendar-clock', etiqueta: 'Por vencer', valor: k ? nf(k.vencidos + k.por_vencer) : '—', onClick: () => vista('vencer') },
  ];
}
