import { Suspense, lazy, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ESTADO_ASIENTO } from '@ecovita/shared';
import { Alternar, BarraLista, Boton, BotonIcono, Buscador, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Fecha, Fila, Lista, Paginacion, Seleccion, Tabla } from '@/kit';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { SUB, tono } from '../tesoreria/clases';
import { useAuth } from '@/auth/AuthContext';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Contabilidad › Asientos = libro diario (fin-8a): filtros por fechas, diario, estado, origen (manual / automático) y
 * texto; total confirmado y borradores; cada fila abre su detalle (?ver=); «Nuevo asiento» para los manuales (ajustes,
 * depreciación, apertura, provisiones…). URL: ?desde ?hasta ?diario ?estado ?origen ?q ?p ?ver.
 */
// M4: el detalle y el editor bajan al abrirlos
const DetalleAsiento = lazy(() => import('./DetalleAsiento').then((x) => ({ default: x.DetalleAsiento })));
const EditorAsiento = lazy(() => import('./EditorAsiento').then((x) => ({ default: x.EditorAsiento })));
const ESTADOS = [['', 'Todos'], ['confirmado', 'Confirmados'], ['borrador', 'Borradores'], ['cancelado', 'Cancelados']] as const;
const COLS = 'minmax(9rem, .9fr) minmax(14rem, 2fr) minmax(8rem, .9fr) 9rem 8rem';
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
  const filtrando = Boolean(f.q || f.desde || f.hasta || f.diario || f.estado || f.origen);
  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <Alternar etiqueta="Estado" valor={f.estado} onCambiar={(v) => url({ estado: v })} opciones={ESTADOS.map(([v, t]) => ({ valor: v, etiqueta: t }))} />
        <Alternar etiqueta="Origen" valor={f.origen} onCambiar={(v) => url({ origen: v })} opciones={ORIGENES.map(([v, t]) => ({ valor: v, etiqueta: t }))} />
        {d && <small className={SUB}>{d.total} asiento(s) · confirmado {api.dinero(d.totales.debe)}{d.totales.borradores ? ` · ${d.totales.borradores} borrador(es)` : ''}</small>}
      </div>
      <Lista etiqueta="Libro diario">
        <BarraLista>
          <Buscador valor={q} onCambiar={setQ} placeholder="Buscar por número, descripción o referencia" etiqueta="Buscar asientos" />
          <Fecha className="w-full sm:w-48" etiqueta="Desde" valor={f.desde} max={f.hasta || undefined} onCambiar={(v) => url({ desde: v })} />
          <Fecha className="w-full sm:w-48" etiqueta="Hasta" valor={f.hasta} min={f.desde || undefined} onCambiar={(v) => url({ hasta: v })} />
          <Seleccion etiqueta="Diario" valor={f.diario} onCambiar={(v) => url({ diario: v })} opciones={[{ valor: '', etiqueta: 'Todos' }, ...diarios.map((x) => ({ valor: String(x.id), etiqueta: `${x.codigo} · ${x.nombre}` }))]} />
          {crear && <Boton variante="primary" icono="plus" onClick={() => setEditar(0)}>Nuevo asiento</Boton>}
        </BarraLista>
        {error && !d ? <Vacio caso="error" titulo="No se pudo cargar el libro diario" detalle={String(error)} onReintentar={recargar} />
          : !d ? <Cargando clase="p-4" />
            : !d.items.length ? <Vacio caso={filtrando ? 'sinResultados' : 'vacio'} icono={filtrando ? undefined : 'book-open'} titulo={filtrando ? 'Sin asientos con estos filtros' : 'Todavía no hay asientos'}
              onLimpiar={filtrando ? () => { setQ(''); setSp(new URLSearchParams({ tab: 'asientos' }), { replace: true }); } : undefined}
              detalle="Los automáticos salen al cobrar citas, pagar gastos, registrar compras y mover dinero en Tesorería." />
              : <Tabla etiqueta="Libro diario" cols={COLS} cabeceras={['Asiento', 'Descripción', 'Diario', { texto: 'Total', num: true }, 'Estado']}
                paginacion={d.total > 30 && <Paginacion pagina={d.page} paginas={d.pages} total={d.total} desde={(d.page - 1) * 30 + 1} hasta={(d.page - 1) * 30 + d.items.length} onIr={(p) => url({ p: p > 1 ? p : null })} />}>
                {d.items.map((a) => { const [t, tn] = ESTADO_ASIENTO[a.estado], abrir = () => url({ ver: a.publicId ?? a.id, p: f.p }); return (
                  <Fila key={a.id} clase={a.estado === 'cancelado' ? 'opacity-60' : undefined} onAbrir={abrir}>
                    <CeldaPrincipal inicio={<CajaIcono icono={a.origen === 'Manual' ? 'pencil-line' : 'sparkles'} tamano="sm" />} nombre={a.numero} onAbrir={abrir} detalle={api.fd(a.fecha)} />
                    <Celda etiqueta="Descripción"><b>{a.descripcion || '—'}</b><small className={SUB}>{a.origen}{a.referencia && a.origen === 'Manual' ? ` · ${a.referencia}` : ''} · {a.lineas} líneas</small></Celda>
                    <Celda etiqueta="Diario"><span>{a.diario || '—'}</span></Celda>
                    <Celda etiqueta="Total" num><b>{api.dinero(a.total)}</b></Celda>
                    <Celda etiqueta="Estado"><Insignia tono={tono(tn)}>{t}</Insignia></Celda>
                    <CeldaAcciones><BotonIcono icono="eye" etiqueta={`Abrir ${a.numero}`} onClick={abrir} /></CeldaAcciones>
                  </Fila>); })}
              </Tabla>}
      </Lista>
      <Suspense fallback={null}>
      {ver && editar === null && <DetalleAsiento id={ver} onEditar={(id) => setEditar(id)} onCerrar={() => { url({ ver: null, p: f.p }); void recargar(); }} />}
      {editar !== null && <EditorAsiento id={editar} onCerrar={(id) => { setEditar(null); void recargar(); if (id) url({ ver: id, p: f.p }); }} />}
      </Suspense>
    </>
  );
}
