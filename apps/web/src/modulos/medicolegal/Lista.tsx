import type { FilaDl, PaginaDl } from '@ecovita/shared';
import { useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { Boton, BotonIcono, Icono } from '@/kit';
import { menuDoc, type PermDl } from './acciones';
import { emitir, urlDoc } from './eventos';
import { verPdf } from './pdf/archivo';
import { EST, aFecha, dmy, fDur, hace, hora, tit } from './util';

/**
 * DocLista (documentos_legales.js) con la lista del kit (.ck-filas, la de Órdenes): filas-tarjeta con la franja del estado,
 * títulos alineados con su columna y «Acciones»; en angosto se vuelven tarjetas. La paginación va dentro de la tarjeta.
 */
interface Props { pie?: ReactNode; d: PaginaDl | undefined; error: unknown; sel: number[]; setSel: (v: number[]) => void; p: PermDl; pendDias: number; estado: string; hayFiltro: boolean; limpiar: () => void; reintentar: () => void }

export function Lista({ pie, d, error, sel, setSel, p, pendDias, estado, hayFiltro, limpiar, reintentar }: Props) {
  const ids = d?.documentos.map((x) => x.id) ?? [], todos = ids.length > 0 && ids.every((x) => sel.includes(x));
  return (
    <section className="ck-card ck-lista dlg-lista" aria-busy={!d}>
      {!d || d.documentos.length ? <div className="ck-filas-cont"><div className="ck-filas" role="table" aria-label="Documentos">
      <div className="ck-fila is-cab" role="row">
        <label className="ck-fila__chk" title="Seleccionar la página"><input type="checkbox" aria-label="Seleccionar la página" checked={todos}
          ref={(el) => { if (el) el.indeterminate = !todos && ids.some((x) => sel.includes(x)); }}
          onChange={() => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])])} /></label>
        <span className="ck-fila__cab-tarj">Seleccionar la página</span>
        <span>Documento</span><span>Paciente</span><span>Procedimiento · médico</span><span>Fecha</span><span>Estado</span><span className="ck-fila__acts">Acciones</span>
      </div>
      {error && !d ? <div className="ck-empty ck-empty--err"><div className="ck-empty__ico"><Icono n="circle-x" /></div><div className="ck-empty__t">No se pudo cargar la lista</div>
        <div className="ck-empty__s">{String(error)}</div><Boton variante="ghost" tamano="sm" icono="rotate-ccw" onClick={reintentar}>Reintentar</Boton></div>
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : d.documentos.map((x, i) => <Fila key={x.id} x={x} i={i} marcado={sel.includes(x.id)} p={p} pendDias={pendDias}
          alternar={() => setSel(sel.includes(x.id) ? sel.filter((y) => y !== x.id) : [...sel, x.id])} />)}
      </div></div> : <Vacio estado={estado} hayFiltro={hayFiltro} limpiar={limpiar} />}
      {pie}
    </section>
  );
}

function Vacio({ estado, hayFiltro, limpiar }: { estado: string; hayFiltro: boolean; limpiar: () => void }) {
  const [t, s] = estado === 'pendiente' && !hayFiltro ? ['Nada por firmar', 'Cuando prepares un documento con «Dejar por firmar» aparecerá aquí.']
    : hayFiltro ? ['Sin resultados con estos filtros', 'Quita algún filtro o cambia la búsqueda.'] : ['Todavía no hay documentos', 'Crea el primero con «Nuevo documento».'];
  return <div className="ck-empty"><div className="ck-empty__ico"><Icono n={hayFiltro ? 'search' : 'file-signature'} /></div><div className="ck-empty__t">{t}</div><div className="ck-empty__s">{s}</div>
    {hayFiltro && <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={limpiar}>Quitar filtros</Boton>}</div>;
}

function Fila({ x, i, marcado, alternar, p, pendDias }: { x: FilaDl; i: number; marcado: boolean; alternar: () => void; p: PermDl; pendDias: number }) {
  const nav = useNavigate(), e = EST[x.estado_ef] ?? EST.firmado, pend = x.estado === 'pendiente';
  const det = [x.pac_edad != null ? `${x.pac_edad} años` : '', x.pac_sexo === 'F' || x.pac_sexo === 'M' ? x.pac_sexo : ''].filter(Boolean).join(' · ');
  const dEsp = pend && x.fecha_firma ? Math.floor((Date.now() - aFecha(x.fecha_firma).getTime()) / 864e5) : 0;
  const abrir = () => emitir('detalle', x.id);
  return (
    <article role="row" className={`ck-fila is-click dlg-row is-${e.c}${marcado ? ' is-sel' : ''}`} style={{ ['--i' as string]: Math.min(i, 12), ['--k' as string]: `var(--dlg-${e.c})` }} tabIndex={0} aria-label={`${x.tipo_doc} de ${x.pac_completo}`}
      onClick={(ev) => { if (!(ev.target as HTMLElement).closest('input, a, label, button')) abrir(); }}
      onKeyDown={(ev) => { if (ev.target === ev.currentTarget && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); abrir(); } }}>
      <label className="ck-fila__chk" title="Seleccionar"><input type="checkbox" checked={marcado} onChange={alternar} aria-label={`Seleccionar ${x.codigo}`} /></label>
      <div className="ck-fila__main dlg-c dlg-c--doc"><span className="dlg-dico"><Icono n="file-signature" /></span><div><b>{x.tipo_doc}</b><small className="dlg-code">{x.codigo}</small></div></div>
      <div className="dlg-c dlg-c--pac"><b>{x.pac_completo}</b><small>{det} {x.firmante_tipo === 'representante' && <span className="dlg-tag dlg-tag--rep" title={`Firmó ${x.firmante_nombre}`}><Icono n="users" /> Representante</span>}</small></div>
      <div className="dlg-c dlg-c--proc"><b className={x.procedimiento ? '' : 'is-muted'}>{x.procedimiento || 'No aplica'}</b><small>{x.medico_nombre ? `${tit(x.medico_sexo)} ${x.medico_nombre}` : ' '}</small></div>
      <div className="dlg-c dlg-c--fecha">{pend ? <><b>Preparado</b><small>{hace(x.fecha_firma)}</small></> : <><b>{dmy(x.fecha_firma)}</b><small>{hora(x.fecha_firma)}</small></>}</div>
      <div className="dlg-c dlg-c--est"><span className={`dlg-pill dlg-pill--${e.c}`}><Icono n={e.ico} /> {e.t}</span>
        {x.modo_firma === 'paciente' && !pend && <span className="dlg-tag" title="Leído y firmado por el paciente"><Icono n="tablet" /> {fDur(x.lectura_seg)}</span>}
        {dEsp >= (pendDias || 3) && <span className="dlg-tag dlg-tag--espera" title={`Preparado hace ${dEsp} días y sin firmar`}><Icono n="alarm-clock" /> {dEsp} días</span>}</div>
      <div className="ck-fila__acts dlg-c dlg-c--acc">
        {pend && p.crear ? <Boton variante="soft" tamano="sm" icono="tablet" className="dlg-firmar" title="Entregar al paciente" onClick={() => nav(urlDoc(x.id, true))}><span>Firmar</span></Boton>
          : !pend ? <BotonIcono icono="file-text" etiqueta="Abrir PDF" onClick={() => void verPdf(x.id)} /> : null}
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => menuDoc(ev.currentTarget, x, p, nav)} />
      </div>
    </article>
  );
}
