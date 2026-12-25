import { memo, useCallback } from 'react';
import type { ResumenInv, VistaInv } from '@ecovita/shared';
import { Boton, BotonIcono, CajaGrafica, Cargando, CeldaResumen, Icono, Leyenda, ListaBarras, Resumen, type Cifra, corta, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import type { Tono } from '@/components/ecognia/tonos';
import type { ArticuloInv } from '@ecovita/shared';
import { DIAS_SEMANA, GraficaBarras, MapaCalor, TarjetaGrafica, calendarioSemanas } from '@/kit/graficas';
import { Grafica } from '@/kit/graficas/Grafica';
import { cant, rd, rdCorto, vence } from './util';

/**
 * Pulso del inventario en el panel «Resumen» (Carlos, 9-dic-2026): la gráfica principal es el mapa de calor de
 * movimientos por día (2D·3D); debajo, entradas contra salidas en valor a lo ancho y, de dos en dos, salud del stock,
 * consumo por área, valor por categoría y lo más urgente. Lo que filtra lleva a su vista; lo urgente abre su kardex.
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
    options: { cutout: '68%', plugins: { legend: { display: false },
      tooltip: { callbacks: { label: (c: { label: string; parsed: number }) => ` ${c.label}: ${rd(c.parsed)}` } } } } }), [top, resto]);
  if (!top.length) return <p className="m-0 text-sm text-muted-foreground">Aún no hay existencias con costo.</p>;
  return <>
    <Grafica cfg={cfg} alto={170} etiqueta="Valor del inventario por categoría" />
    <Leyenda items={top.map((c) => ({ etiqueta: c.c, valor: rdCorto(c.v), color: c.color }))} />
  </>;
});

const GRIS = SALUD[4][2];
const TONO: Record<string, [string, Tono]> = { agotado: ['Agotado', 'peligro'], critico: ['Bajo mínimo', 'aviso'], vencido: ['Vencido', 'peligro'], vence: ['Por vencer', 'aviso'] };

/** Acciones de «Lo más urgente» (antes en la tira «Requiere atención» de la página). */
export interface AccionesUrgentes { mover: boolean; reponer: (a: ArticuloInv) => void; salida: (a: ArticuloInv) => void; compras: () => void; orden?: (as: ArticuloInv[]) => void }

export function PulsoInv({ r, vista, ver, acc }: { r: ResumenInv | undefined; vista: (v: VistaInv) => void; ver: (id: number) => void; acc: AccionesUrgentes }) {
  if (!r) return <Resumen ocupado><Cargando /></Resumen>;
  const k = r.kpi, tot = Math.max(1, SALUD.reduce((a, [c]) => a + k[c], 0)), hay = r.serie.some((x) => x.e || x.s);
  const e30 = r.serie.reduce((a, x) => a + x.e, 0), s30 = r.serie.reduce((a, x) => a + x.s, 0);
  const urgentes = r.alertas, cal = calendarioSemanas(r.serie.map((x) => ({ f: x.d, n: x.ne + x.ns }))), aComprar = urgentes.filter((a) => a.tipo === 'agotado' || a.tipo === 'critico');
  return (
    <Resumen>
      <TarjetaGrafica clave="inv:calor" className="col-span-full" icono="flame" titulo="Movimientos por día"
        sub={`Entradas y salidas de los últimos 30 días · hoy ${nf(r.hoy.e)} entrada(s) y ${nf(r.hoy.s)} salida(s)`}>
        {(v, giro) => <MapaCalor vista={v} giro={giro} etiqueta="Movimientos por día de la semana y semana" etiquetaPico="Día pico"
          formato={(n) => `${nf(n)} ${n === 1 ? 'movimiento' : 'movimientos'}`} filas={DIAS_SEMANA} columnas={cal.columnas} ejeColumnas={cal.eje} pasoColumnas={1} valores={cal.valores} />}
      </TarjetaGrafica>
      <CeldaResumen titulo="Entradas y salidas · 30 días" ancha>
        <CajaGrafica vacia={!hay} textoVacio="Sin movimientos en estos días"><GraficaES serie={r.serie} /></CajaGrafica>
        <Leyenda items={[{ etiqueta: 'Entradas', valor: rdCorto(e30), color: '#059669' }, { etiqueta: 'Salidas', valor: rdCorto(s30), color: '#ea580c' }]} />
      </CeldaResumen>
      <CeldaResumen titulo="Salud del stock">
        <div className="flex h-2.5 overflow-hidden rounded-full bg-muted" role="img" aria-label="Artículos por estado de existencia">{SALUD.map(([c, l, col]) => <i key={c} className="block h-full" style={{ background: col, width: `${(k[c] / tot) * 100}%` }} title={`${l}: ${k[c]}`} />)}</div>
        <ListaBarras etiqueta="Artículos por estado" vacio="" filas={SALUD.map(([c, l, col, v]) => ({ clave: c, etiqueta: l, n: k[c], texto: nf(k[c]), color: col, onClick: k[c] && c !== 'en_orden' ? () => vista(v) : undefined }))} />
      </CeldaResumen>
      <CeldaResumen titulo="Consumo por área · 30 días">
        <ListaBarras etiqueta="Consumo por área" vacio="Sin salidas de consumo en 30 días." filas={r.areas.map((a) => ({ clave: a.area, etiqueta: a.area, n: a.v, texto: rdCorto(a.v) }))} />
      </CeldaResumen>
      <CeldaResumen titulo="Valor por categoría">
        <Categorias cats={r.categorias} />
      </CeldaResumen>
      <CeldaResumen titulo={`Requiere atención${urgentes.length ? ` · ${nf(urgentes.length)}` : ''}`}>
        {urgentes.length ? <ul className="m-0 grid max-h-96 list-none gap-1.5 overflow-y-auto p-0">{urgentes.map((a) => {
          const [t, tono] = TONO[a.tipo] ?? TONO.critico!, v = vence(a.dias_vence), esVence = a.tipo === 'vencido' || a.tipo === 'vence';
          return <li key={`${a.tipo}-${a.id}`} className="flex items-center gap-1.5"><button type="button" onClick={() => ver(a.id)} title="Ver kardex"
            className="flex min-h-11 w-full min-w-0 cursor-pointer items-center gap-2 rounded-md border-0 bg-transparent p-1.5 text-left hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
            <span className="flex min-w-0 flex-1 flex-col"><b className="truncate text-sm">{a.nombre}</b>
              <small className="text-xs text-muted-foreground">{esVence && v ? v.t : `Hay ${cant(a.stock_actual)} de mín. ${cant(a.stock_minimo)} ${a.unidad}`}</small></span>
            <Insignia tono={tono} className="flex-none">{t}</Insignia></button>
            {acc.mover && (esVence
              ? <BotonIcono icono="package-minus" etiqueta={`Dar de baja ${a.nombre}`} onClick={() => acc.salida(a)} />
              : <BotonIcono icono="package-plus" etiqueta={`Reponer ${a.sugerido > 0 ? `${cant(a.sugerido)} de ` : ''}${a.nombre}`} onClick={() => acc.reponer(a)} />)}</li>;
        })}</ul> : <p className="m-0 flex items-center gap-2 text-sm text-muted-foreground [&>svg]:size-4"><Icono n="circle-check" /> Nada urgente: todo en existencia y vigente.</p>}
        {urgentes.length > 0 && <div className="mt-2 flex flex-wrap gap-2">
          <Boton variante="ghost" tamano="sm" icono="shopping-cart" onClick={acc.compras}>Lista de compras</Boton>
          {acc.orden && aComprar.length > 0 && <Boton variante="soft" tamano="sm" icono="clipboard-list" onClick={() => acc.orden?.(aComprar)}>Orden de compra</Boton>}</div>}
      </CeldaResumen>
    </Resumen>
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
