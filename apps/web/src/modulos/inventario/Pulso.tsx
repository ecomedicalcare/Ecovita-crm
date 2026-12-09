import { memo, useCallback } from 'react';
import type { ResumenInv, VistaInv } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, type Cifra, corta, nf } from '@/kit';
import type { ArticuloInv } from '@ecovita/shared';
import { GraficaBarras, MapaCalor, TarjetaGrafica } from '@/kit/graficas';
import { Grafica } from '@/kit/graficas/Grafica';
import { cant, rd, rdCorto, vence } from './util';

/**
 * Pulso del inventario en el panel «Resumen» (Carlos, 9-dic-2026): la gráfica principal es el mapa de calor de
 * movimientos por día (2D·3D); debajo, entradas contra salidas en valor a lo ancho y, de dos en dos, salud del stock,
 * consumo por área, valor por categoría y lo más urgente. Lo que filtra lleva a su vista; lo urgente abre su kardex.
 */
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

/** Los 30 días en una cuadrícula día de la semana × semana (como un calendario), con el número de movimientos. */
function calendario(serie: ResumenInv['serie']) {
  if (!serie.length) return { valores: [] as number[][], columnas: [] as string[], eje: [] as string[] };
  const ini = new Date(`${serie[0]!.d}T12:00:00Z`), off = (ini.getUTCDay() + 6) % 7, sem = Math.ceil((off + serie.length) / 7);
  const valores = DIAS.map(() => Array<number>(sem).fill(0));
  serie.forEach((x, i) => { valores[(off + i) % 7]![Math.floor((off + i) / 7)] = x.ne + x.ns; });
  const lunes = Array.from({ length: sem }, (_, c) => new Date(ini.getTime() + (c * 7 - off) * 864e5).toISOString().slice(0, 10));
  return { valores, columnas: lunes.map((d) => `Semana del ${corta(d)}`), eje: lunes.map(corta) };
}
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
    options: { cutout: '68%', plugins: { legend: { display: false },
      tooltip: { callbacks: { label: (c: { label: string; parsed: number }) => ` ${c.label}: ${rd(c.parsed)}` } } } } }), [top, resto]);
  if (!top.length) return <p className="m-0 text-sm text-muted-foreground">Aún no hay existencias con costo.</p>;
  return <>
    <Grafica cfg={cfg} alto={170} etiqueta="Valor del inventario por categoría" />
    <div className="ck-legend">{top.map((c) => <span key={c.c} style={{ ['--k' as string]: c.color }}>{c.c} <b>{rdCorto(c.v)}</b></span>)}</div>
  </>;
});

const GRIS = SALUD[4][2];
const TONO: Record<string, [string, string]> = { agotado: ['Agotado', 'danger'], critico: ['Bajo mínimo', 'warn'], vencido: ['Vencido', 'danger'], vence: ['Por vencer', 'warn'] };

/** Acciones de «Lo más urgente» (antes en la tira «Requiere atención» de la página). */
export interface AccionesUrgentes { mover: boolean; reponer: (a: ArticuloInv) => void; salida: (a: ArticuloInv) => void; compras: () => void; orden?: (as: ArticuloInv[]) => void }

export function PulsoInv({ r, vista, ver, acc }: { r: ResumenInv | undefined; vista: (v: VistaInv) => void; ver: (id: number) => void; acc: AccionesUrgentes }) {
  if (!r) return <div className="ck-card ck-pulse" aria-busy="true"><div className="eco-esqueleto"><i /><i /><i /></div></div>;
  const k = r.kpi, tot = Math.max(1, SALUD.reduce((a, [c]) => a + k[c], 0)), hay = r.serie.some((x) => x.e || x.s);
  const e30 = r.serie.reduce((a, x) => a + x.e, 0), s30 = r.serie.reduce((a, x) => a + x.s, 0), maxA = Math.max(1, ...r.areas.map((a) => a.v));
  const urgentes = r.alertas, cal = calendario(r.serie), aComprar = urgentes.filter((a) => a.tipo === 'agotado' || a.tipo === 'critico');
  return (
    <div className="ck-card ck-pulse">
      <TarjetaGrafica clave="inv:calor" className="ck-resumen__ancha" icono="flame" titulo="Movimientos por día"
        sub={`Entradas y salidas de los últimos 30 días · hoy ${nf(r.hoy.e)} entrada(s) y ${nf(r.hoy.s)} salida(s)`}>
        {(v, giro) => <MapaCalor vista={v} giro={giro} etiqueta="Movimientos por día de la semana y semana" etiquetaPico="Día pico"
          formato={(n) => `${nf(n)} ${n === 1 ? 'movimiento' : 'movimientos'}`} filas={DIAS} columnas={cal.columnas} ejeColumnas={cal.eje} pasoColumnas={1} valores={cal.valores} />}
      </TarjetaGrafica>
      <div className="ck-pulse__cell ck-resumen__ancha">
        <span className="ck-lbl">Entradas y salidas · 30 días</span>
        <div className={`ck-chartbox iv-chartbox${hay ? '' : ' is-empty'}`}><GraficaES serie={r.serie} /><div className="ck-chartbox__empty">Sin movimientos en estos días</div></div>
        <div className="ck-legend"><span style={{ ['--k' as string]: '#059669' }}>Entradas <b>{rdCorto(e30)}</b></span><span style={{ ['--k' as string]: '#ea580c' }}>Salidas <b>{rdCorto(s30)}</b></span></div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Salud del stock</span>
        <div className="ck-meter" role="img" aria-label="Artículos por estado de existencia">{SALUD.map(([c, l, col]) => <i key={c} style={{ background: col, width: `${(k[c] / tot) * 100}%` }} title={`${l}: ${k[c]}`} />)}</div>
        <ol className="iv-areas">{SALUD.map(([c, l, col, v]) => <li key={c}>
          {k[c] && c !== 'en_orden' ? <button type="button" className="iv-legbtn" onClick={() => vista(v)}>{l}</button> : <span className="iv-areas__n">{l}</span>}
          <span className="ck-bar"><i style={{ width: `${(k[c] / tot) * 100}%`, background: col }} /></span><b>{nf(k[c])}</b></li>)}</ol>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Consumo por área · 30 días</span>
        <ol className="iv-areas">{r.areas.length ? r.areas.map((a, i) => <li key={a.area} style={{ ['--i' as string]: i }}><span className="iv-areas__n">{a.area}</span>
          <span className="ck-bar"><i style={{ width: `${Math.round((a.v / maxA) * 100)}%` }} /></span><b>{rdCorto(a.v)}</b></li>)
          : <li className="ck-muted iv-areas__vacio">Sin salidas de consumo en 30 días.</li>}</ol>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Valor por categoría</span>
        <Categorias cats={r.categorias} />
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Requiere atención{urgentes.length ? ` · ${nf(urgentes.length)}` : ''}</span>
        {urgentes.length ? <ul className="m-0 grid max-h-96 list-none gap-1.5 overflow-y-auto p-0">{urgentes.map((a) => {
          const [t, tono] = TONO[a.tipo] ?? TONO.critico!, v = vence(a.dias_vence), esVence = a.tipo === 'vencido' || a.tipo === 'vence';
          return <li key={`${a.tipo}-${a.id}`} className="flex items-center gap-1.5"><button type="button" onClick={() => ver(a.id)} title="Ver kardex"
            className="flex w-full min-w-0 cursor-pointer items-center gap-2 rounded-lg border-0 bg-transparent p-1.5 text-left hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-sm">{a.nombre}</b>
              <small className="text-xs text-muted-foreground">{esVence && v ? v.t : `Hay ${cant(a.stock_actual)} de mín. ${cant(a.stock_minimo)} ${a.unidad}`}</small></span>
            <span className={`ck-tag ck-tag--${tono} flex-none`}>{t}</span></button>
            {acc.mover && (esVence
              ? <BotonIcono icono="package-minus" etiqueta={`Dar de baja ${a.nombre}`} onClick={() => acc.salida(a)} />
              : <BotonIcono icono="package-plus" etiqueta={`Reponer ${a.sugerido > 0 ? `${cant(a.sugerido)} de ` : ''}${a.nombre}`} onClick={() => acc.reponer(a)} />)}</li>;
        })}</ul> : <p className="m-0 text-sm text-muted-foreground"><Icono n="circle-check" /> Nada urgente: todo en existencia y vigente.</p>}
        {urgentes.length > 0 && <div className="mt-2 flex flex-wrap gap-2">
          <Boton variante="ghost" tamano="sm" icono="shopping-cart" onClick={acc.compras}>Lista de compras</Boton>
          {acc.orden && aComprar.length > 0 && <Boton variante="soft" tamano="sm" icono="clipboard-list" onClick={() => acc.orden?.(aComprar)}>Orden de compra</Boton>}</div>}
      </div>
    </div>
  );
}

/** Cifras clave para la franja de arriba (plantilla de página): lo que filtra la lista es botón; con su mini gráfica. */
export function cifrasInv(r: ResumenInv | undefined, vista: (v: VistaInv) => void): Cifra[] {
  const k = r?.kpi, n = (x: number | undefined) => (x === undefined ? '—' : nf(x));
  return [
    { icono: 'banknote', etiqueta: 'Valor', valor: k ? rdCorto(k.valor) : '—' },
    { icono: 'arrow-left-right', etiqueta: 'Movimientos · 30 días', valor: r ? nf(r.serie.reduce((a, x) => a + x.ne + x.ns, 0)) : '—', serie: r?.serie.map((x) => x.ne + x.ns) },
    { icono: 'package-x', etiqueta: 'Agotados', valor: n(k?.agotados), onClick: () => vista('agotados') },
    { icono: 'shopping-cart', etiqueta: 'Por reponer', valor: n(k?.reponer), onClick: () => vista('reponer') },
    { icono: 'calendar-clock', etiqueta: 'Por vencer', valor: k ? nf(k.vencidos + k.por_vencer) : '—', onClick: () => vista('vencer') },
  ];
}
