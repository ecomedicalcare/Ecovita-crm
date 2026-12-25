import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ESTADO_ASIENTO } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Icono, Paginacion } from '@/kit';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';
import { DetalleAsiento } from './DetalleAsiento';
import { EditorAsiento } from './EditorAsiento';

/**
 * Contabilidad › Asientos = libro diario (fin-8a): filtros por fechas, diario, estado, origen (manual / automático) y
 * texto; total confirmado y borradores; cada fila abre su detalle (?ver=); «Nuevo asiento» para los manuales (ajustes,
 * depreciación, apertura, provisiones…). URL: ?desde ?hasta ?diario ?estado ?origen ?q ?p ?ver.
 */
const ESTADOS = [['', 'Todos'], ['confirmado', 'Confirmados'], ['borrador', 'Borradores'], ['cancelado', 'Cancelados']] as const;
const ORIGENES = [['', 'Todos'], ['manual', 'Manuales'], ['auto', 'Automáticos']] as const;

export function Asientos() {
  const { puede } = useAuth(), crear = puede('puede_crear_contabilidad');
  const [sp, setSp] = useSearchParams(), g = (k: string) => sp.get(k) ?? '';
  const [q, setQ] = useState(g('q')), [editar, setEditar] = useState<number | null>(null);
  const f = { desde: g('desde'), hasta: g('hasta'), diario: g('diario'), estado: g('estado'), origen: g('origen'), q: g('q'), p: g('p') };
  const k = api.claveAsientos(f), { datos: d, error, recargar } = useConsulta(k, () => api.asientos(k), { mantener: true });
  const diarios = useConsulta('/api/contabilidad/catalogo?cat=diarios', () => api.catalogo('diarios')).datos?.items ?? [];
  const url = (c: Record<string, string | number | null>) => { const n = new URLSearchParams(sp); for (const [a, v] of Object.entries(c)) { if (!v) n.delete(a); else n.set(a, String(v)); } if (!('p' in c)) n.delete('p'); setSp(n, { replace: true }); };
  useEffect(() => { const t = window.setTimeout(() => { if (q !== g('q')) url({ q }); }, 300); return () => window.clearTimeout(t); }, [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const ver = g('ver') ?? ''; // fin-14c: el id público (UUID) del asiento
  return (
    <div className="ck-apilado">
      <section className="ck-sec ctb-filtros" aria-label="Filtros">
        <div className="ck-search"><Icono n="search" /><input className="ck-input" value={q} placeholder="Buscar por número, descripción o referencia" aria-label="Buscar asientos" onChange={(e) => setQ(e.target.value)} /></div>
        <label className="ck-field"><span className="ck-lbl">Desde</span><input className="ck-input" type="date" value={f.desde} onChange={(e) => url({ desde: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-lbl">Hasta</span><input className="ck-input" type="date" value={f.hasta} onChange={(e) => url({ hasta: e.target.value })} /></label>
        <label className="ck-field"><span className="ck-lbl">Diario</span><select className="ck-select" value={f.diario} onChange={(e) => url({ diario: e.target.value })}>
          <option value="">Todos</option>{diarios.map((x) => <option key={x.id} value={x.id}>{x.codigo} · {x.nombre}</option>)}</select></label>
        {crear && <Boton variante="primary" icono="plus" onClick={() => setEditar(0)}>Nuevo asiento</Boton>}
      </section>
      <div className="ctb-alts">
        <Alternar etiqueta="Estado" valor={f.estado} onCambiar={(v) => url({ estado: v })} opciones={ESTADOS.map(([v, t]) => ({ valor: v, etiqueta: t }))} />
        <Alternar etiqueta="Origen" valor={f.origen} onCambiar={(v) => url({ origen: v })} opciones={ORIGENES.map(([v, t]) => ({ valor: v, etiqueta: t }))} />
        {d && <small className="ck-hint">{d.total} asiento(s) · confirmado {api.dinero(d.totales.debe)}{d.totales.borradores ? ` · ${d.totales.borradores} borrador(es)` : ''}</small>}
      </div>
      <section className="ck-card ck-lista" aria-busy={!d}>
        {error && !d ? <div className="ck-empty ck-empty--err"><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div>
          : !d ? <div className="eco-esqueleto"><i /><i /><i /></div>
            : !d.items.length ? <div className="ck-empty"><div className="ck-empty__ico"><Icono n="book-open" /></div><div className="ck-empty__t">Sin asientos con estos filtros</div>
              <div className="ck-empty__s">Los automáticos salen al cobrar citas, pagar gastos, registrar compras y mover dinero en Tesorería.</div></div>
              : <div className="ck-filas-cont"><div className="ck-filas is-sinchk ctb-filas" role="table" aria-label="Libro diario">
                <div className="ck-fila is-cab" role="row"><span>Asiento</span><span>Descripción</span><span>Diario</span><span>Total</span><span>Estado</span><span className="ck-fila__acts">Acciones</span></div>
                {d.items.map((a, i) => { const [t, tono] = ESTADO_ASIENTO[a.estado]; return (
                  <div key={a.id} role="row" className={`ck-fila is-click${a.estado === 'cancelado' ? ' is-off' : ''}`} style={{ ['--i' as string]: Math.min(i, 12) }} onClick={() => url({ ver: a.publicId ?? a.id, p: f.p })}>
                    <div className="ck-fila__main ck-rec"><span className="ck-rec__ico"><Icono n={a.origen === 'Manual' ? 'pencil-line' : 'sparkles'} /></span><div className="ck-rec__t"><b className="ck-rec__name">{a.numero}</b><span className="ck-rec__sub"><small>{api.fd(a.fecha)}</small></span></div></div>
                    <div className="ck-fila__t ctb-desc"><span className="ck-fila__lbl">Descripción</span><b>{a.descripcion || '—'}</b><small>{a.origen}{a.referencia && a.origen === 'Manual' ? ` · ${a.referencia}` : ''} · {a.lineas} líneas</small></div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Diario</span><span>{a.diario || '—'}</span></div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Total</span><b className="vt-num">{api.dinero(a.total)}</b></div>
                    <div className="ck-fila__t"><span className="ck-fila__lbl">Estado</span><span className={`ck-tag ck-tag--${tono}`}>{t}</span></div>
                    <div className="ck-fila__acts"><BotonIcono icono="eye" etiqueta={`Abrir ${a.numero}`} onClick={(e) => { e.stopPropagation(); url({ ver: a.publicId ?? a.id, p: f.p }); }} /></div>
                  </div>); })}
              </div></div>}
        {d && d.total > 30 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={(d.page - 1) * 30 + 1} hasta={(d.page - 1) * 30 + d.items.length} onIr={(p) => url({ p: p > 1 ? p : null })} />}
      </section>
      {ver && editar === null && <DetalleAsiento id={ver} onEditar={(id) => setEditar(id)} onCerrar={() => { url({ ver: null, p: f.p }); void recargar(); }} />}
      {editar !== null && <EditorAsiento id={editar} onCerrar={(id) => { setEditar(null); void recargar(); if (id) url({ ver: id, p: f.p }); }} />}
    </div>
  );
}
