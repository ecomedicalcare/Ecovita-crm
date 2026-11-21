import { memo, useEffect, useRef } from 'react';
import { CategoryScale, Chart, Filler, LineController, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js';
import type { ArticuloInv, KardexInv, KardexMovInv, OpcionesInv } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Panel, REDUCIDO, aplicarTemaChart, chartTxt, corta, usePaleta } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { claveKardex, kardex } from './api';
import { ICO_EST, TONO, cant, cobertura, est, hora, rd, vence } from './util';

Chart.register(LineController, LineElement, PointElement, CategoryScale, LinearScale, Filler, Tooltip);
aplicarTemaChart(Chart as never);

/** Kardex (ck-drawer de inventario.js): existencia y valor, evolución de 60 días, consumo por área (90 días) y movimientos con saldo. */
const Evolucion = memo(function Evolucion({ serie, color, min }: { serie: KardexInv['serie']; color: string; min: number }) {
  const ref = useRef<HTMLCanvasElement>(null), g = useRef<Chart | null>(null), pal = usePaleta();
  useEffect(() => {
    if (!ref.current) return;
    const tc = chartTxt();
    g.current?.destroy();
    g.current = new Chart(ref.current, {
      type: 'line',
      data: { labels: serie.map((x) => corta(x[0])), datasets: [
        { label: 'Existencia', data: serie.map((x) => x[1]), borderColor: color, backgroundColor: `${color}22`, fill: true, tension: .25, pointRadius: 0, borderWidth: 2 },
        ...(min > 0 ? [{ label: 'Mínimo', data: serie.map(() => min), borderColor: '#ea580c', borderDash: [4, 4], pointRadius: 0, borderWidth: 1, fill: false }] : [])] },
      options: { responsive: true, maintainAspectRatio: false, animation: REDUCIDO ? false : { duration: 600 }, plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
        scales: { x: { grid: { display: false }, ticks: { color: tc, maxTicksLimit: 6, font: { size: 10 } } }, y: { beginAtZero: true, ticks: { color: tc, font: { size: 10 } }, grid: { color: 'rgba(100,116,139,.12)' } } } },
    });
    return () => { g.current?.destroy(); g.current = null; };
  }, [serie, color, min, pal]);
  return <canvas ref={ref} aria-label="Existencia de los últimos 60 días" />;
});

interface Props { id: number | null; op: OpcionesInv; onCerrar: () => void; mover: (tipo: 'entrada' | 'salida', a: ArticuloInv[]) => void; transferir: (a: ArticuloInv, almacen: number, lote: number) => void; editar: (a: ArticuloInv) => void;
  comprobante: (n: string) => void; revertir: (m: KardexMovInv & { nombre: string }) => void }

export function Kardex({ id, op, onCerrar, mover, transferir, editar, comprobante, revertir }: Props) {
  const { datos, error } = useConsulta(id ? claveKardex(id) : '', () => kardex(id!), { activa: !!id });
  const k = datos && datos.articulo.id === id ? datos : null, a = k?.articulo;
  const e = a ? est(a.estado) : null, cob = a ? cobertura(a) : null, v = a ? vence(a.dias_vence) : null, activo = a?.estatus === 'activo';
  const maxA = Math.max(1, ...(k?.areas.map((x) => x.c) ?? [1]));
  return (
    <Panel abierto={!!id} onCerrar={onCerrar} acento={a?.cat_color ?? "#7c3aed"} antetitulo="Kardex del artículo" iconoAntetitulo="history" ancho
      nombre={a ? a.nombre : error ? 'No se pudo abrir el kardex' : 'Cargando…'}
      meta={a && <span className="iv-dr-meta"><span className="ck-code">{a.codigo}</span><span><Icono n={a.cat_ico} /> {a.categoria}</span>{a.area && <span><Icono n="building-2" /> {a.area}</span>}{a.ubicacion && <span><Icono n="map-pin" /> {a.ubicacion}</span>}</span>}
      pie={a && <>{op.perm.mover && activo && <Boton variante="soft" icono="package-plus" onClick={() => mover('entrada', [a])}>Entrada</Boton>}
        {op.perm.mover && activo && a.stock_actual > 0 && <Boton variante="soft" icono="package-minus" onClick={() => mover('salida', [a])}>Salida</Boton>}
        {op.perm.editar && <Boton variante="ghost" icono="pencil" onClick={() => editar(a)}>Editar</Boton>}</>}>
      {!k || !a || !e || !cob ? (error ? <p className="iv-txt">{error}</p> : <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>) : (
        <div className="iv-kardex">
          <div className="iv-hero" style={{ ['--k' as string]: e.c }}>
            <div><span className="ck-lbl">Existencia</span><b className="iv-hero__n">{cant(a.stock_actual)} <small>{a.unidad}</small></b>
              <span className={`ck-tag${TONO[a.estado] ? ` ck-tag--${TONO[a.estado]}` : ''}`}><Icono n={ICO_EST[a.estado]} /> {e.l}</span></div>
            <div className="iv-hero__kv">
              <span><small>Valor</small><b>{rd(a.valor)}</b></span><span><small>Costo prom.</small><b>{rd(a.costo_unitario)}</b></span>
              <span><small>Cobertura</small><b className={cob.tono ? `iv-cob is-${cob.tono}` : ''}>{cob.t}</b></span>
              <span><small>Mín. / máx.</small><b>{cant(a.stock_minimo)} / {a.stock_maximo ? cant(a.stock_maximo) : '—'}</b></span>
              {a.sugerido > 0 && <span><small>Sugerido pedir</small><b>{cant(a.sugerido)}</b></span>}
              {v && <span><small>Vencimiento</small><b className={`iv-vence is-${v.tono}`}>{v.t}</b></span>}
            </div>
          </div>
          <section><h4><Icono n="chart-line" /> Existencia · 60 días</h4><div className="ck-chartbox iv-kchart"><Evolucion serie={k.serie} color={e.c} min={a.stock_minimo} /></div></section>
          <section><h4><Icono n="warehouse" /> Existencias por almacén y lote</h4>
            {k.lotes.length ? <div className="iv-lotes" role="table" aria-label="Lotes">
              <div className="iv-lotes__f is-cab" role="row"><span>Almacén</span><span>Lote</span><span>Vence</span><span>Cantidad</span><span /></div>
              {k.lotes.map((l) => { const vv = vence(l.dias_vence);
                return (
                  <div key={l.id} className="iv-lotes__f" role="row"><span><b>{l.almacen}</b></span><span>{l.lote || <em className="ck-muted">Sin lote</em>}</span>
                    <span>{vv ? <span className={`iv-vence is-${vv.tono}`}>{vv.t}</span> : <span className="ck-muted">—</span>}</span><span><b>{cant(l.cantidad)}</b> <small className="iv-uni">{a.unidad}</small></span>
                    <span>{op.perm.mover && activo && op.almacenes.length > 1 && <BotonIcono icono="arrow-right-left" etiqueta="Transferir a otro almacén" onClick={() => transferir(a, l.almacen_id, l.id)} />}</span></div>); })}
            </div> : <p className="iv-txt ck-muted">Sin existencias en ningún almacén.</p>}
          </section>
          {k.areas.length > 0 && <section><h4><Icono n="building-2" /> Consumo por área · 90 días</h4>
            <ol className="iv-areas">{k.areas.map((x) => <li key={x.area}><span className="iv-areas__n">{x.area}</span><span className="ck-bar"><i style={{ width: `${(x.c / maxA) * 100}%` }} /></span><b>{cant(x.c)}</b></li>)}</ol></section>}
          <section><h4><Icono n="list" /> Movimientos{k.movimientos.length >= 150 ? ' (últimos 150)' : ''}</h4>
            {k.movimientos.length ? <ol className="iv-kmovs">{k.movimientos.map((m) => {
              const ent = m.tipo === 'entrada', puedeRev = op.perm.mover && !m.revertido && !m.revierte_id && m.subtipo !== 'transferencia';
              return (
                <li key={m.id} className={`iv-kmov${ent ? ' is-mas' : ' is-menos'}${m.revertido ? ' is-off' : ''}`}>
                  <span className="iv-kmov__ico"><Icono n={ent ? 'arrow-down-to-line' : 'arrow-up-from-line'} /></span>
                  <span className="iv-kmov__t"><b>{m.subtipo_l}{m.subtipo === 'transferencia' ? ` · ${m.tipo === 'salida' ? `${m.almacen} → ${m.almacen_destino}` : `${m.almacen_destino} → ${m.almacen}`}` : m.area ? ` · ${m.area}` : ''}</b>
                    <small>{hora(m.creado_en)}{m.grupo ? ` · ${m.grupo}` : ''}{m.almacen && m.subtipo !== 'transferencia' ? ` · ${m.almacen}` : ''}{m.responsable ? ` · ${m.responsable}` : ''}{m.lote ? ` · Lote ${m.lote}` : ''}</small>
                    {(m.notas || m.referencia) && <small className="iv-kmov__n">{[m.referencia, m.notas].filter(Boolean).join(' — ')}</small>}
                    {m.revertido && <small className="iv-rev"><Icono n="undo-2" /> Revertido</small>}</span>
                  <span className="iv-kmov__c"><b>{ent ? '+' : '−'}{cant(m.cantidad)}</b><small>Saldo {cant(m.saldo)}</small></span>
                  <span className="iv-kmov__acc">{m.grupo && <BotonIcono icono="file-text" etiqueta="Comprobante PDF" onClick={() => comprobante(m.grupo)} />}
                    {puedeRev && <BotonIcono icono="undo-2" etiqueta="Revertir" onClick={() => revertir({ ...m, nombre: a.nombre })} />}</span>
                </li>);
            })}</ol> : <p className="iv-txt ck-muted">Sin movimientos todavía. La primera entrada o un conteo físico lo registran.</p>}
          </section>
          {(a.descripcion || a.notas || a.proveedor || a.codigo_barras) && <section><h4><Icono n="info" /> Datos del artículo</h4>
            <div className="iv-kv">{([['Proveedor habitual', a.proveedor], ['Código de barras', a.codigo_barras], ['Presentación', a.presentacion], ['Marca', a.marca],
              ['Descripción', a.descripcion], ['Notas', a.notas]] as const).filter(([, x]) => x).map(([l, x]) => <div key={l}><span>{l}</span><b>{x}</b></div>)}</div></section>}
        </div>
      )}
    </Panel>
  );
}
