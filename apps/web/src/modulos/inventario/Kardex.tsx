import { memo, useCallback } from 'react';
import type { ChartConfiguration } from 'chart.js';
import type { ArticuloInv, KardexInv, KardexMovInv, OpcionesInv } from '@ecovita/shared';
import { Boton, BotonIcono, CajaGrafica, Cargando, Codigo, Icono, ListaBarras, Panel, sinMovimiento, chartTxt, corta, usePaleta } from '@/kit';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { TEXTO } from '@/components/ecognia/tonos';
import { cn } from '@/lib/utils';
import { DATOS, MAS, MENOS, RENGLON, RENGLON_CAB, REVERSO, SECCION, SUB, UNI } from './clases';
import { Lienzo } from '@/kit/graficas/Lienzo';
import { useConsulta } from '@/lib/consulta';
import { claveKardex, kardex } from './api';
import { ICO_EST, TONO, cant, cobertura, est, hora, rd, vence } from './util';

/** Kardex en panel lateral: existencia y valor, evolución de 60 días, consumo por área (90 días) y movimientos con saldo. */
const Evolucion = memo(function Evolucion({ serie, color, min }: { serie: KardexInv['serie']; color: string; min: number }) {
  const pal = usePaleta();
  // arq-1: el Lienzo del kit actualiza la gráfica en su lugar (antes la destruía y la creaba)
  const cfg = useCallback((): ChartConfiguration => {
    const tc = chartTxt();
    return {
      type: 'line',
      data: { labels: serie.map((x) => corta(x[0])), datasets: [
        { label: 'Existencia', data: serie.map((x) => x[1]), borderColor: color, backgroundColor: `${color}22`, fill: true, tension: .25, pointRadius: 0, borderWidth: 2 },
        ...(min > 0 ? [{ label: 'Mínimo', data: serie.map(() => min), borderColor: '#ea580c', borderDash: [4, 4], pointRadius: 0, borderWidth: 1, fill: false }] : [])] },
      options: { responsive: true, maintainAspectRatio: false, animation: sinMovimiento() ? false : { duration: 600 }, plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
        scales: { x: { grid: { display: false }, ticks: { color: tc, maxTicksLimit: 6, font: { size: 10 } } }, y: { beginAtZero: true, ticks: { color: tc, font: { size: 10 } }, grid: { color: 'rgba(100,116,139,.12)' } } } },
    };
  }, [serie, color, min, pal]); // eslint-disable-line react-hooks/exhaustive-deps -- pal: rearmar con el tema nuevo
  return <Lienzo cfg={cfg} etiqueta="Existencia de los últimos 60 días" />;
});

interface Props { id: number | null; op: OpcionesInv; onCerrar: () => void; mover: (tipo: 'entrada' | 'salida', a: ArticuloInv[]) => void; transferir: (a: ArticuloInv, almacen: number, lote: number) => void; editar: (a: ArticuloInv) => void;
  comprobante: (n: string) => void; revertir: (m: KardexMovInv & { nombre: string }) => void }

export function Kardex({ id, op, onCerrar, mover, transferir, editar, comprobante, revertir }: Props) {
  const { datos, error } = useConsulta(id ? claveKardex(id) : '', () => kardex(id!), { activa: !!id });
  const k = datos && datos.articulo.id === id ? datos : null, a = k?.articulo;
  const e = a ? est(a.estado) : null, cob = a ? cobertura(a) : null, v = a ? vence(a.dias_vence) : null, activo = a?.estatus === 'activo';
  const sec = (ico: string, t: string) => <h3 className={SECCION}><Icono n={ico} /> {t}</h3>;
  return (
    <Panel abierto={!!id} onCerrar={onCerrar} acento={a?.cat_color ?? '#7c3aed'} antetitulo="Kardex del artículo" iconoAntetitulo="history" ancho
      nombre={a ? a.nombre : error ? 'No se pudo abrir el kardex' : 'Cargando…'}
      meta={a && <span className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1 [&_svg]:size-3.5"><Codigo>{a.codigo}</Codigo><span><Icono n={a.cat_ico} /> {a.categoria}</span>{a.area && <span><Icono n="building-2" /> {a.area}</span>}{a.ubicacion && <span><Icono n="map-pin" /> {a.ubicacion}</span>}</span>}
      pie={a && <>{op.perm.mover && activo && <Boton variante="soft" icono="package-plus" onClick={() => mover('entrada', [a])}>Entrada</Boton>}
        {op.perm.mover && activo && a.stock_actual > 0 && <Boton variante="soft" icono="package-minus" onClick={() => mover('salida', [a])}>Salida</Boton>}
        {op.perm.editar && <Boton variante="ghost" icono="pencil" onClick={() => editar(a)}>Editar</Boton>}</>}>
      {!k || !a || !e || !cob ? (error ? <Vacio caso="error" titulo="No se pudo abrir el kardex" detalle={error} /> : <Cargando />) : (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-1 gap-4 rounded-lg border border-k/30 bg-k/7 p-4 sm:grid-cols-iv-hero" style={{ ['--k' as string]: e.c }}>
            <div className="flex flex-col items-start gap-1"><span className={SUB}>Existencia</span><b className="text-3xl leading-none font-extrabold tracking-tight tabular-nums">{cant(a.stock_actual)} <small className="text-sm font-semibold tracking-normal text-muted-foreground">{a.unidad}</small></b>
              <Insignia tono={TONO[a.estado]} icono={ICO_EST[a.estado]}>{e.l}</Insignia></div>
            <div className="grid grid-cols-iv-cifras content-center gap-x-4 gap-y-2 [&>span]:grid [&>span]:min-w-0 [&_small]:text-2xs [&_small]:font-bold [&_small]:tracking-wide [&_small]:text-muted-foreground [&_small]:uppercase [&_b]:text-sm [&_b]:tabular-nums">
              <span><small>Valor</small><b>{rd(a.valor)}</b></span><span><small>Costo prom.</small><b>{rd(a.costo_unitario)}</b></span>
              <span><small>Cobertura</small><b className={TEXTO[cob.tono]}>{cob.t}</b></span>
              <span><small>Mín. / máx.</small><b>{cant(a.stock_minimo)} / {a.stock_maximo ? cant(a.stock_maximo) : '—'}</b></span>
              {a.sugerido > 0 && <span><small>Sugerido pedir</small><b>{cant(a.sugerido)}</b></span>}
              {v && <span><small>Vencimiento</small><b className={TEXTO[v.tono]}>{v.t}</b></span>}
            </div>
          </div>
          <section>{sec('chart-line', 'Existencia · 60 días')}<CajaGrafica><Evolucion serie={k.serie} color={e.c} min={a.stock_minimo} /></CajaGrafica></section>
          <section>{sec('warehouse', 'Existencias por almacén y lote')}
            {k.lotes.length ? <div className="flex flex-col gap-1" role="table" aria-label="Lotes">
              <div className={cn(RENGLON, RENGLON_CAB, 'grid-cols-iv-lotes max-sm:hidden')} role="row"><span role="columnheader">Almacén</span><span role="columnheader">Lote</span><span role="columnheader">Vence</span><span role="columnheader">Cantidad</span><span role="columnheader"><span className="sr-only">Acciones</span></span></div>
              {k.lotes.map((l) => { const vv = vence(l.dias_vence);
                return (
                  <div key={l.id} className={cn(RENGLON, 'grid-cols-2 bg-muted sm:grid-cols-iv-lotes')} role="row"><span role="cell"><b>{l.almacen}</b></span><span role="cell">{l.lote || <em className={SUB}>Sin lote</em>}</span>
                    <span role="cell">{vv ? <span className={cn('font-bold', TEXTO[vv.tono])}>{vv.t}</span> : <span className={SUB}>—</span>}</span><span role="cell"><b>{cant(l.cantidad)}</b> <small className={UNI}>{a.unidad}</small></span>
                    <span role="cell" className="flex justify-end">{op.perm.mover && activo && op.almacenes.length > 1 && <BotonIcono icono="arrow-right-left" etiqueta="Transferir a otro almacén" onClick={() => transferir(a, l.almacen_id, l.id)} />}</span></div>); })}
            </div> : <p className={cn(SUB, 'm-0 text-sm')}>Sin existencias en ningún almacén.</p>}
          </section>
          {k.areas.length > 0 && <section>{sec('building-2', 'Consumo por área · 90 días')}
            <ListaBarras etiqueta="Consumo por área" vacio="" filas={k.areas.map((x) => ({ clave: x.area, etiqueta: x.area, n: x.c, texto: cant(x.c) }))} /></section>}
          <section>{sec('list', `Movimientos${k.movimientos.length >= 150 ? ' (últimos 150)' : ''}`)}
            {k.movimientos.length ? <ol className="m-0 flex list-none flex-col gap-1 p-0">{k.movimientos.map((m) => {
              const ent = m.tipo === 'entrada', puedeRev = op.perm.mover && !m.revertido && !m.revierte_id && m.subtipo !== 'transferencia';
              return (
                <li key={m.id} className={cn('grid grid-cols-iv-kmov-movil items-center gap-2 rounded-lg bg-muted p-2 sm:grid-cols-iv-kmov', m.revertido && 'opacity-60')}>
                  <CajaIcono icono={ent ? 'arrow-down-to-line' : 'arrow-up-from-line'} tono={ent ? 'ok' : 'aviso'} />
                  <span className="grid min-w-0"><b className="text-sm">{m.subtipo_l}{m.subtipo === 'transferencia' ? ` · ${m.tipo === 'salida' ? `${m.almacen} → ${m.almacen_destino}` : `${m.almacen_destino} → ${m.almacen}`}` : m.area ? ` · ${m.area}` : ''}</b>
                    <small className={SUB}>{hora(m.creado_en)}{m.grupo ? ` · ${m.grupo}` : ''}{m.almacen && m.subtipo !== 'transferencia' ? ` · ${m.almacen}` : ''}{m.responsable ? ` · ${m.responsable}` : ''}{m.lote ? ` · Lote ${m.lote}` : ''}</small>
                    {(m.notas || m.referencia) && <small className={cn(SUB, 'italic')}>{[m.referencia, m.notas].filter(Boolean).join(' — ')}</small>}
                    {m.revertido && <small className={REVERSO}><Icono n="undo-2" /> Revertido</small>}</span>
                  <span className="grid text-right tabular-nums"><b className={ent ? MAS : MENOS}>{ent ? '+' : '−'}{cant(m.cantidad)}</b><small className={SUB}>Saldo {cant(m.saldo)}</small></span>
                  <span className="col-span-2 flex justify-end gap-2 sm:col-span-1">{m.grupo && <BotonIcono icono="file-text" etiqueta={`Comprobante ${m.grupo} en PDF`} onClick={() => comprobante(m.grupo)} />}
                    {puedeRev && <BotonIcono icono="undo-2" etiqueta="Revertir" onClick={() => revertir({ ...m, nombre: a.nombre })} />}</span>
                </li>);
            })}</ol> : <p className={cn(SUB, 'm-0 text-sm')}>Sin movimientos todavía. La primera entrada o un conteo físico lo registran.</p>}
          </section>
          {(a.descripcion || a.notas || a.proveedor || a.codigo_barras) && <section>{sec('info', 'Datos del artículo')}
            <div className={DATOS}>{([['Proveedor habitual', a.proveedor], ['Código de barras', a.codigo_barras], ['Presentación', a.presentacion], ['Marca', a.marca],
              ['Descripción', a.descripcion], ['Notas', a.notas]] as const).filter(([, x]) => x).map(([l, x]) => <div key={l}><span>{l}</span><b>{x}</b></div>)}</div></section>}
        </div>
      )}
    </Panel>
  );
}
