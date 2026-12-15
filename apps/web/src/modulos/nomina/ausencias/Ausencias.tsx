import { useState } from 'react';
import { CON_SUBSIDIO, NOMBRE_AUSENCIA, TIPOS_AUSENCIA, nombreQuincena, type AusenciaFila } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Filtro, Marca, Paginacion, Tabla, Vacio, abrirMenu, confirmar, money, nf } from '@/kit';
import { useConsulta, useVista } from '@/lib/consulta';
import { anularAusencia, ausencias, claveAusencias, cobroSubsidio, quitarAusencia, revisarAusencias, type FiltrosAusencias } from '../api';
import { hacer, hoyRD } from '../novedades/comun';
import { CalendarioAusencias } from './CalendarioAusencias';
import { EstadoAus, aprobarConAviso, conNota, duracion, nombreAus, rango } from './comun';
import { ModalAusencia } from './ModalAusencia';

/**
 * Pestaña Ausencias (nom-8v): el calendario del mes y la lista de vacaciones, licencias y permisos con sus filtros. Quien
 * prepara la nómina registra; otra persona con «Aprobar nómina» aprueba, rechaza o anula (D7). Nadie revisa lo suyo.
 */
const INICIAL: FiltrosAusencias & { cal: string } = { estado: 'pendiente', tipo: '', mes: '', empleado: '', p: 1, cal: hoyRD().slice(0, 7) };
const COLS = 'minmax(13rem, 1.5fr) minmax(11rem, 1.2fr) minmax(10rem, 1fr) minmax(6rem, .6fr) minmax(7rem, .7fr) 5.5rem';

export function Ausencias({ editar, aprobar }: { editar: boolean; aprobar: boolean }) {
  const [v, setV] = useVista('nomina-ausencias', INICIAL);
  const f: FiltrosAusencias = { estado: v.estado, tipo: v.tipo, mes: v.mes, empleado: v.empleado, p: v.p };
  const poner = (x: Partial<FiltrosAusencias>) => setV((a) => ({ ...a, p: 1, ...x }));
  const { datos: l, error } = useConsulta(claveAusencias(f), () => ausencias(f), { mantener: true });
  const [sel, setSel] = useState<number[]>([]);
  const [form, setForm] = useState<AusenciaFila | 'nueva' | null>(null);
  const elegibles = (l?.filas ?? []).filter((a) => aprobar && a.estado === 'pendiente' && !a.propia).map((a) => a.id);
  const todos = elegibles.length > 0 && elegibles.every((id) => sel.includes(id));
  const aprobarVarias = async (ids: number[]) => { if (await aprobarConAviso((l?.filas ?? []).filter((a) => ids.includes(a.id)))) setSel([]); };
  const rechazar = async (ids: number[]) => {
    await conNota(`¿Rechazar ${ids.length > 1 ? `${ids.length} ausencias` : 'la ausencia'}?`, 'Rechazar', 'Quien la pidió verá la nota.', (n) => revisarAusencias(ids, 'rechazar', n));
    setSel([]);
  };
  const quitar = async (a: AusenciaFila) => {
    if (!(await confirmar({ title: `¿Quitar la ausencia de ${a.empleado}?`, icon: 'warning', confirmButtonText: 'Quitar', text: `${nombreAus(a)} del ${rango(a)}.` })).isConfirmed) return;
    await hacer(() => quitarAusencia(a.id));
  };
  const cobro = async (a: AusenciaFila) => {
    const r = await confirmar({ title: 'Cobro del subsidio del SFS', icon: 'info', confirmButtonText: 'Anotar', input: 'number', inputLabel: 'Monto que pagó la SISALRIL',
      text: a.subsidio_esperado ? `Estimado: ${money(a.subsidio_esperado)}.` : undefined,
      inputValidator: (x: string) => (Number(x) > 0 ? null : 'Escribe el monto.') });
    if (r.isConfirmed) await hacer(() => cobroSubsidio({ id: a.id, monto: Number(r.value), fecha: hoyRD() }));
  };
  const abrirId = (id: number) => { const a = l?.filas.find((x) => x.id === id); if (a && editar && a.estado === 'pendiente' && !a.suya) setForm(a); else poner({ estado: '', tipo: '', mes: v.cal }); };
  const hay = !!(f.tipo || f.mes || f.estado);
  return (
    <div className="ck-apilado">
      <CalendarioAusencias mes={v.cal} setMes={(cal) => setV((a) => ({ ...a, cal }))} abrir={abrirId} />
      <section className="ck-card ck-lista">
        <div className="ck-lista__tools items-end" role="search">
          <Filtro etiqueta="Estado"><select className="ck-select min-w-0 max-sm:w-full" value={f.estado} onChange={(x) => poner({ estado: x.target.value })}>
            <option value="pendiente">Por aprobar</option><option value="aprobada">Aprobadas</option><option value="rechazada">Rechazadas</option>
            <option value="anulada">Anuladas</option><option value="">Todas</option></select></Filtro>
          <Filtro etiqueta="Tipo"><select className="ck-select min-w-0 max-sm:w-full" value={f.tipo} onChange={(x) => poner({ tipo: x.target.value })}>
            <option value="">Todos</option>{TIPOS_AUSENCIA.map((t) => <option key={t} value={t}>{NOMBRE_AUSENCIA[t]}</option>)}</select></Filtro>
          <Filtro etiqueta="Mes"><input type="month" className="ck-input min-w-0 max-sm:w-full" value={f.mes} onChange={(x) => poner({ mes: x.target.value })} /></Filtro>
          <span className="flex-1" />
          {sel.length > 0 && <>
            <span className="ck-bulk__count"><b>{nf(sel.length)}</b> elegida(s)</span>
            <Boton icono="x" onClick={() => void rechazar(sel)}>Rechazar</Boton>
            <Boton variante="primary" icono="check-check" onClick={() => void aprobarVarias(sel)}>Aprobar {nf(sel.length)}</Boton>
          </>}
          {editar && !sel.length && <Boton variante="primary" icono="plus" onClick={() => setForm('nueva')}>Nueva ausencia</Boton>}
        </div>
        {error && !l ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar las ausencias" detalle={String(error)} />
          : !l ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
          : !l.filas.length ? <Vacio icono={hay ? 'search-x' : 'plane'} titulo={f.estado === 'pendiente' && !f.tipo && !f.mes ? 'Nada por aprobar' : 'Ninguna ausencia con ese filtro'}
              detalle="Las vacaciones, licencias y permisos se registran aquí; otra persona los aprueba y pasan solos a la quincena y a la Agenda."
              extra={editar ? <Boton tamano="sm" icono="plus" onClick={() => setForm('nueva')}>Nueva ausencia</Boton> : undefined} />
          : <Tabla etiqueta="Ausencias" cols={COLS} cabeceras={['Empleado', 'Tipo', 'Fechas', { texto: 'Días', num: true }, 'Estado']}
              seleccion={elegibles.length ? { todos, parcial: !todos && sel.length > 0, alternar: () => setSel(todos ? [] : elegibles) } : undefined}
              paginacion={l.total > l.porPagina ? <Paginacion pagina={f.p} paginas={Math.ceil(l.total / l.porPagina)} total={l.total} desde={(f.p - 1) * l.porPagina + 1}
                hasta={Math.min(f.p * l.porPagina, l.total)} onIr={(p) => setV((a) => ({ ...a, p }))} /> : undefined}>
            {l.filas.map((a) => {
              const puedo = elegibles.includes(a.id), sub = CON_SUBSIDIO.includes(a.tipo);
              const menu = [
                ...(editar && a.estado === 'pendiente' && !a.suya ? [{ ico: 'pencil', txt: 'Editar', fn: () => setForm(a) }] : []),
                ...(puedo ? [{ ico: 'x', txt: 'Rechazar', fn: () => void rechazar([a.id]) }] : []),
                ...(aprobar && a.estado === 'aprobada' && !a.propia ? [{ ico: 'undo-2', txt: 'Anular', danger: true, fn: () => void conNota(`¿Anular la ausencia de ${a.empleado}?`, 'Anular',
                  a.medico ? 'Se quita también de la Agenda del médico.' : 'Deja de contar en el saldo y en la quincena.', (n) => anularAusencia(a.id, n)) }] : []),
                ...(editar && sub && a.estado === 'aprobada' && a.subsidio_cobrado === null ? [{ ico: 'hand-coins', txt: 'Anotar cobro del subsidio', fn: () => void cobro(a) }] : []),
                ...(editar && a.estado === 'pendiente' ? [{ ico: 'trash-2', txt: 'Quitar', danger: true, fn: () => void quitar(a) }] : []),
              ];
              return (
                <div key={a.id} role="row" className="ck-fila">
                  {elegibles.length > 0 && (puedo ? <Marca marcada={sel.includes(a.id)} etiqueta={`Elegir la ausencia de ${a.empleado}`}
                    alternar={() => setSel((s) => (s.includes(a.id) ? s.filter((x) => x !== a.id) : [...s, a.id]))} /> : <span role="cell" />)}
                  <div className="ck-fila__main ck-fila__t" role="cell"><b>{a.empleado}</b><small><span className="ck-code">{a.codigo}</span>
                    {a.medico && ' · médico'}{a.registrado_por && (a.propia && !a.suya ? ' · la registraste tú' : ` · registró ${a.registrado_por}`)}</small></div>
                  <Celda etiqueta="Tipo"><b>{nombreAus(a)}</b><small>{a.tipo === 'vacaciones' && a.quincena_pago ? `Se paga en la ${nombreQuincena(a.quincena_pago)}`
                    : sub ? `${a.con_goce ? 'El centro completa el salario' : 'El SFS cubre desde el 4.º día'}${a.subsidio_cobrado !== null ? ` · cobrado ${money(a.subsidio_cobrado)}` : a.subsidio_esperado ? ` · subsidio estimado ${money(a.subsidio_esperado)}` : ''}`
                    : a.motivo ?? ''}</small></Celda>
                  <Celda etiqueta="Fechas"><span>{rango(a)}</span></Celda>
                  <Celda etiqueta="Días" num><b>{duracion(a)}</b></Celda>
                  <Celda etiqueta="Estado"><EstadoAus e={a.estado} />{a.nota_estado && <small>{a.nota_estado}</small>}</Celda>
                  <div className="ck-fila__acts" role="cell">
                    {puedo && <BotonIcono icono="check" etiqueta={`Aprobar la ausencia de ${a.empleado}`} onClick={() => void aprobarVarias([a.id])} />}
                    {menu.length > 0 && <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => abrirMenu(x.currentTarget, menu)} />}
                  </div>
                </div>
              );
            })}
          </Tabla>}
      </section>
      {editar && <ModalAusencia a={form && (form === 'nueva' || form.estado === 'pendiente') ? form : null} onCerrar={() => setForm(null)} />}
    </div>
  );
}
