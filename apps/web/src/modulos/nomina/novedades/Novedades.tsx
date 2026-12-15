import { useState } from 'react';
import { nombreQuincena, type NovedadFila } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Filtro, Marca, Paginacion, Tabla, Vacio, abrirMenu, confirmar, money, nf } from '@/kit';
import { useConsulta, useVista } from '@/lib/consulta';
import { CLAVE_CONCEPTOS, claveNovedades, conceptos, novedades, quitarNovedad, revisarNovedades, type FiltrosNovedades } from '../api';
import { EstadoNov, conMotivo, hacer, opcionesQuincena } from './comun';
import { ModalNovedad } from './ModalNovedad';

/**
 * Pestaña Novedades (nom-2, §3.2): lo que cambia en cada quincena (comisiones, horas extra, bonos, descuentos del art.
 * 201). Filtros por quincena, estado y concepto; quien aprueba elige varias y las aprueba de una vez. Nadie aprueba lo
 * que registró (la API lo revisa y aquí no se ofrece).
 */
const INICIAL: FiltrosNovedades = { quincena: '', estado: 'pendiente', concepto: '', empleado: '', p: 1 };
const COLS = 'minmax(13rem, 1.6fr) minmax(10rem, 1.2fr) minmax(10rem, 1.1fr) minmax(7rem, .7fr) minmax(7rem, .7fr) 5.5rem';

export function Novedades({ editar, aprobar }: { editar: boolean; aprobar: boolean }) {
  const [f, setF] = useVista('nomina-novedades', INICIAL);
  const poner = (x: Partial<FiltrosNovedades>) => setF((a) => ({ ...a, p: 1, ...x }));
  const { datos: l, error } = useConsulta(claveNovedades(f), () => novedades(f), { mantener: true });
  const { datos: cons } = useConsulta(CLAVE_CONCEPTOS, conceptos);
  const [sel, setSel] = useState<number[]>([]);
  const [form, setForm] = useState<NovedadFila | 'nueva' | null>(null);
  const elegibles = (l?.filas ?? []).filter((n) => aprobar && n.estado === 'pendiente' && !n.propia && !n.suya).map((n) => n.id);
  const todos = elegibles.length > 0 && elegibles.every((id) => sel.includes(id));
  const revisar = async (ids: number[], decision: 'aprobar' | 'rechazar') => {
    if (decision === 'rechazar') await conMotivo(`¿Rechazar ${ids.length > 1 ? `${ids.length} novedades` : 'la novedad'}?`, 'Rechazar', (n) => revisarNovedades(ids, 'rechazar', n));
    else await hacer(() => revisarNovedades(ids, 'aprobar'));
    setSel([]);
  };
  const quitar = async (n: NovedadFila) => {
    if (!(await confirmar({ title: `¿Quitar la novedad de ${n.empleado}?`, icon: 'warning', confirmButtonText: 'Quitar', text: `${n.concepto} por ${money(n.monto)}.` })).isConfirmed) return;
    await hacer(() => quitarNovedad(n.id));
  };
  const hay = !!(f.quincena || f.concepto || f.estado);
  return (
    <section className="ck-card ck-lista">
      <div className="ck-lista__tools items-end" role="search">
        <Filtro etiqueta="Quincena"><select className="ck-select min-w-0 max-sm:w-full" value={f.quincena} onChange={(x) => poner({ quincena: x.target.value })}>
          <option value="">Todas</option>{opcionesQuincena().map((o) => <option key={o.valor} value={o.valor}>{o.etiqueta}</option>)}</select></Filtro>
        <Filtro etiqueta="Estado"><select className="ck-select min-w-0 max-sm:w-full" value={f.estado} onChange={(x) => poner({ estado: x.target.value })}>
          <option value="pendiente">Por aprobar</option><option value="aprobada">Aprobadas</option><option value="rechazada">Rechazadas</option><option value="">Todas</option></select></Filtro>
        <Filtro etiqueta="Concepto"><select className="ck-select min-w-0 max-sm:w-full" value={f.concepto} onChange={(x) => poner({ concepto: x.target.value })}>
          <option value="">Todos</option>{cons?.filter((c) => c.manual).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></Filtro>
        <span className="flex-1" />
        {sel.length > 0 && <>
          <span className="ck-bulk__count"><b>{nf(sel.length)}</b> elegida(s)</span>
          <Boton icono="x" onClick={() => void revisar(sel, 'rechazar')}>Rechazar</Boton>
          <Boton variante="primary" icono="check-check" onClick={() => void revisar(sel, 'aprobar')}>Aprobar {nf(sel.length)}</Boton>
        </>}
        {editar && !sel.length && <Boton variante="primary" icono="plus" onClick={() => setForm('nueva')}>Nueva novedad</Boton>}
      </div>
      {error && !l ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar las novedades" detalle={String(error)} />
        : !l ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : !l.filas.length ? <Vacio icono={hay ? 'search-x' : 'clipboard-list'} titulo={f.estado === 'pendiente' && !f.quincena && !f.concepto ? 'Nada por aprobar' : 'Ninguna novedad con ese filtro'}
            detalle="Las comisiones, horas extra, bonos y descuentos de cada quincena se registran aquí y otra persona los aprueba."
            extra={editar ? <Boton tamano="sm" icono="plus" onClick={() => setForm('nueva')}>Nueva novedad</Boton> : undefined} />
        : <Tabla etiqueta="Novedades" cols={COLS} cabeceras={['Empleado', 'Concepto', 'Quincena', { texto: 'Monto', num: true }, 'Estado']}
            seleccion={elegibles.length ? { todos, parcial: !todos && sel.length > 0, alternar: () => setSel(todos ? [] : elegibles) } : undefined}
            paginacion={l.total > l.porPagina ? <Paginacion pagina={f.p} paginas={Math.ceil(l.total / l.porPagina)} total={l.total} desde={(f.p - 1) * l.porPagina + 1}
              hasta={Math.min(f.p * l.porPagina, l.total)} onIr={(p) => setF((a) => ({ ...a, p }))} /> : undefined}>
          {l.filas.map((n) => {
            const puedo = elegibles.includes(n.id);
            return (
              <div key={n.id} role="row" className="ck-fila">
                {elegibles.length > 0 && (puedo ? <Marca marcada={sel.includes(n.id)} etiqueta={`Elegir la novedad de ${n.empleado}`}
                  alternar={() => setSel((a) => (a.includes(n.id) ? a.filter((x) => x !== n.id) : [...a, n.id]))} /> : <span role="cell" />)}
                <div className="ck-fila__main ck-fila__t" role="cell"><b>{n.empleado}</b><small><span className="ck-code">{n.codigo}</span>
                  {n.registrado_por && (n.propia ? ' · la registraste tú' : ` · registró ${n.registrado_por}`)}</small></div>
                <Celda etiqueta="Concepto"><b>{n.concepto}</b><small>{n.tipo === 'ingreso' ? 'Ingreso' : 'Descuento'}
                  {n.cantidad !== null && n.tarifa !== null && ` · ${nf(n.cantidad, 2)} × ${money(n.tarifa)}`}{n.motivo && ` · ${n.motivo}`}</small></Celda>
                <Celda etiqueta="Quincena"><b>{nombreQuincena(n.desde)}</b>{n.repeticion === 'fija' && <small>Fija {n.hasta ? `hasta la ${nombreQuincena(n.hasta)}` : 'sin fecha de fin'}</small>}</Celda>
                <Celda etiqueta="Monto" num><b className={n.tipo === 'descuento' ? 'text-destructive-texto' : undefined}>{n.tipo === 'descuento' ? '−' : ''}{money(n.monto)}</b></Celda>
                <Celda etiqueta="Estado"><EstadoNov e={n.estado} />{n.nota_estado && <small>{n.nota_estado}</small>}</Celda>
                <div className="ck-fila__acts" role="cell">
                  {puedo && <BotonIcono icono="check" etiqueta={`Aprobar la novedad de ${n.empleado}`} onClick={() => void revisar([n.id], 'aprobar')} />}
                  {editar && n.estado === 'pendiente' && !n.suya && <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => abrirMenu(x.currentTarget, [
                    { ico: 'pencil', txt: 'Editar', fn: () => setForm(n) },
                    ...(puedo ? [{ ico: 'x', txt: 'Rechazar', fn: () => void revisar([n.id], 'rechazar') }] : []),
                    { ico: 'trash-2', txt: 'Quitar', danger: true, fn: () => void quitar(n) },
                  ])} />}
                </div>
              </div>
            );
          })}
        </Tabla>}
      {editar && <ModalNovedad n={form} conceptos={cons ?? []} onCerrar={() => setForm(null)} />}
    </section>
  );
}
