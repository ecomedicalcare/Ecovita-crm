import { Link } from 'react-router-dom';
import type { FilaPacs, OpcionesPacs, PaginaPacs } from '@ecovita/shared';
import { LADO_PACS, MODALIDAD_PACS } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, fecha, hace, iniciales, nf, Vacio } from '@/kit';
import { rutas } from '../api';
import { menuFila } from '../acciones';
import { InformeVig, TagEstado, TagModal, cedula, colorSexo, mesAnio, nombreMed, nombrePac } from '../comun/piezas';
import { ChipCobro } from '../../ventas/ChipCobro';

/**
 * Tabla de estudios (PacsList.fila de pacs.js) con la lista del kit (.ck-filas, la de Órdenes): franja del estado,
 * urgentes resaltados, cinta del historial del paciente (vista por paciente), «Realizado por» con quién firmó si fue
 * otro, informe con su vigencia y etiquetas. Clic en la fila: historia (si tiene varios estudios) o vista rápida.
 */
export interface AbrirFila { rapida: (e: FilaPacs) => void; historia: (e: FilaPacs) => void; cambio: () => void }
interface Props { d: PaginaPacs; op: OpcionesPacs; sel: number[]; setSel: (v: number[]) => void; filtrado: boolean; limpiar: () => void; a: AbrirFila }

export function TablaPacs({ d, op, sel, setSel, filtrado, limpiar, a }: Props) {
  const ids = d.items.map((e) => e.id), todos = ids.length > 0 && ids.every((x) => sel.includes(x));
  if (!d.items.length) return (
    <Vacio icono="microscope" titulo={filtrado ? 'Sin resultados' : 'Aún no hay estudios'}
      detalle={filtrado ? 'Prueba con otra pestaña o quita algún filtro.' : 'Registra el primero con «Nuevo estudio».'}
      extra={filtrado ? <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={limpiar}>Quitar filtros</Boton> : undefined} />);
  return (
    <div className="ck-filas-cont"><div className={`ck-filas px-filas${d.vista === 'paciente' ? ' is-pac' : ''}`} role="table" aria-label="Estudios de imagen">
      <div className="ck-fila is-cab" role="row">
        <label className="ck-fila__chk"><input type="checkbox" aria-label="Seleccionar página" checked={todos}
          ref={(el) => { if (el) el.indeterminate = !todos && ids.some((x) => sel.includes(x)); }}
          onChange={() => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])])} /></label>
        <span className="ck-fila__cab-tarj">Seleccionar página</span>
        <span role="columnheader">Paciente</span><span role="columnheader">Estudio</span><span role="columnheader">Solicitado</span><span role="columnheader">Realizado por</span>
        <span role="columnheader">Informe</span><span role="columnheader">Estado</span><span role="columnheader" className="ck-fila__acts">Acciones</span>
      </div>
      {d.items.map((e, i) => <Fila key={e.id} e={e} i={i} op={op} marcada={sel.includes(e.id)} a={a}
        alternar={() => setSel(sel.includes(e.id) ? sel.filter((x) => x !== e.id) : [...sel, e.id])} />)}
    </div></div>
  );
}

function Fila({ e, i, op, marcada, alternar, a }: { e: FilaPacs; i: number; op: OpcionesPacs; marcada: boolean; alternar: () => void; a: AbrirFila }) {
  const pac = nombrePac(e.paciente), urg = e.urgente && !['entregado', 'cancelado'].includes(e.estado);
  const puedeInf = op.perm.informar && e.estado !== 'cancelado';
  const clic = () => (e.hist && e.hist.total > 1 ? a.historia(e) : a.rapida(e));
  const firmo = e.informe?.firmante && e.informe.firmante_id !== (e.interpreta?.id ?? null) && ['final', 'corregido'].includes(e.informe.estado);
  return (
    <div role="row" className={`ck-fila is-click px-fila px-fila--${e.estado}${urg ? ' is-urg' : ''}${marcada ? ' is-sel' : ''}`}
      style={{ ['--i' as string]: i, ['--k' as string]: MODALIDAD_PACS[e.modalidad]?.color ?? '#64748b' }}
      onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button, input, label')) clic(); }}>
      <label className="ck-fila__chk"><input type="checkbox" checked={marcada} onChange={alternar} aria-label={`Seleccionar ${e.numero}`} /></label>
      <div className="ck-fila__main ck-rec">
        <span className="ck-rec__ico ck-rec__ico--av" style={{ ['--k' as string]: colorSexo(e.paciente.sexo) }}>{iniciales(pac)}</span>
        <div className="ck-rec__t">
          <button type="button" className="ck-rec__name px-link" onClick={() => a.rapida(e)}>{urg && <i className="px-urgdot" title="Urgente" />}{pac}</button>
          <span className="ck-rec__sub">{e.paciente.cedula ? `${cedula(e.paciente.cedula)} · ` : ''}<span className="ck-code">{e.numero}</span></span>
          {e.hist && e.hist.total > 1 && <button type="button" className="px-hist" onClick={() => a.historia(e)} title="Ver la historia de imágenes del paciente">
            <span className="px-hist__dots">{e.hist.total > 6 && <em>+{nf(e.hist.total - 6)}</em>}
              {e.hist.puntos.map((x) => <i key={x.id} className={x.id === e.id ? 'is-actual' : ''} style={{ ['--k' as string]: MODALIDAD_PACS[x.m]?.color }} title={`${x.m} · ${fecha(x.f)}`} />)}</span>
            <span className="px-hist__t"><b>{nf(e.hist.total)}</b> estudios · desde {mesAnio(e.hist.desde)}{e.hist.coinciden > 1 && e.hist.coinciden < e.hist.total ? ` · ${nf(e.hist.coinciden)} coinciden` : ''}</span>
          </button>}
        </div>
      </div>
      <div className="px-est"><span className="ck-fila__lbl">Estudio</span><TagModal m={e.modalidad} /><span><b>{e.tipo}</b>{(e.region || e.lado) && <small>{[e.region, e.lado && `Lado ${LADO_PACS[e.lado].l.toLowerCase()}`].filter(Boolean).join(' · ')}</small>}
        {e.anterior && <small className="px-ant" title="Estudio anterior de la misma modalidad"><Icono n="history" /><span>Anterior: {e.anterior.tipo} · {hace(e.anterior.fecha)}</span></small>}</span></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Solicitado</span><b>{fecha(e.solicitado)}</b><small>{hace(e.solicitado)}</small></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Realizado por</span>
        {e.interpreta ? <span className="px-med"><b>{nombreMed(e.interpreta.nombre, e.interpreta.sexo)}</b>{e.interpreta.esp && <small>{e.interpreta.esp}</small>}</span> : <span className="ck-muted">Sin asignar</span>}
        {firmo && <small className="px-firmo"><Icono n="signature" /> Firmó: {nombreMed(e.informe!.firmante, e.informe!.firmante_sexo)}</small>}</div>
      <div><span className="ck-fila__lbl">Informe</span><InformeVig e={e} meses={op.vigenciaMeses} /></div>
      <div className="px-tags">
        <TagEstado e={e.estado} />
        {urg && <span className="ck-tag ck-tag--danger"><Icono n="siren" /> Urgente</span>}
        <ChipCobro c={e.cobro} />
        {(e.entregado || e.imagenes > 0) && <span className="px-tags__fila">
          {e.entregado && <span className="px-mini" title={`Entregado el ${fecha(e.entregado)}`}><Icono n="package-check" /></span>}
          {e.imagenes > 0 && <span className="px-mini px-mini--img" title={`${nf(e.imagenes)} imagen(es)`}><Icono n="image" /><b>{nf(e.imagenes)}</b></span>}</span>}
      </div>
      <div className="ck-fila__acts">
        <BotonIcono icono="scan-eye" etiqueta="Vista rápida" onClick={() => a.rapida(e)} />
        {puedeInf && <Link className="ck-iconbtn" to={rutas.informe(e.id)} title={e.informe ? 'Informe' : 'Crear informe'} aria-label={e.informe ? 'Informe' : 'Crear informe'}><Icono n={e.informe?.estado === 'final' ? 'file-text' : e.informe ? 'pencil' : 'signature'} /></Link>}
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => menuFila(ev.currentTarget, e, op, { rapida: () => a.rapida(e), historia: () => a.historia(e), cambio: a.cambio })} />
      </div>
    </div>
  );
}
