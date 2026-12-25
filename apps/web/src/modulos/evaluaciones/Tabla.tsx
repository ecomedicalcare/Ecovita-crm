import { Link } from 'react-router-dom';
import type { EvalFila, OpcionesEval, PaginaEval } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, fecha, hace, iniciales, nf } from '@/kit';
import { crm } from './api';
import { menuFila } from './acciones';
import { CLASIF, ESTADO, POR_VENCER, colorSexo, documento, nombre, seEdita } from './util';
import { menuPdf } from './pdf/acciones';
import { ChipCobro } from '../ventas/ChipCobro';

/**
 * Tabla de evaluaciones (Lista.fila de evaluacion_medica.js) con la lista del kit (.ck-filas, la de Órdenes): filas-tarjeta
 * con la franja del estado; cuando no cabe en su ancho pasa a tarjetas. Clic en la fila = historia del paciente.
 */
interface Props {
  d: PaginaEval; op: OpcionesEval; sel: number[]; setSel: (v: number[]) => void; filtrado: boolean;
  limpiar: () => void; nueva: () => void; historia: (e: EvalFila) => void; borrado: (id: number) => void;
}

/** Anillo de vigencia: días que quedan de las finalizadas; en borrador, los días que contará al finalizar. */
export function Vigencia({ e }: { e: Pick<EvalFila, 'estado' | 'fecha_vencimiento' | 'dias_restantes' | 'dias_vigencia'> }) {
  if (e.estado === 'finalizado' && e.fecha_vencimiento && e.dias_restantes !== null) {
    const dias = e.dias_restantes, total = Math.max(1, e.dias_vigencia || 90);
    const pct = dias < 0 ? 100 : Math.max(4, Math.min(100, Math.round((dias / total) * 100)));
    return (
      <div className={`ck-ringwrap${dias < 0 ? ' is-danger' : dias <= POR_VENCER ? ' is-warn' : ''}`} title={`Vigencia de ${nf(total)} días · vence el ${fecha(e.fecha_vencimiento)}`}>
        <span className="ck-ring" style={{ ['--ck-p' as string]: pct }}><b>{dias < 0 ? <Icono n="calendar-x-2" /> : dias === 0 ? 'hoy' : nf(dias)}</b></span>
        <span className="ck-ringwrap__t"><b>{dias < 0 ? 'Vencida' : dias === 0 ? 'Vence hoy' : `${nf(dias)} día${dias === 1 ? '' : 's'}`}</b>
          <small>{dias < 0 ? 'desde el' : 'hasta el'} {fecha(e.fecha_vencimiento)}</small></span>
      </div>);
  }
  if (e.estado === 'borrador' && (e.dias_vigencia ?? 0) > 0) {
    return (
      <div className="ck-ringwrap is-off" title="La vigencia empieza a contar al finalizar">
        <span className="ck-ring" style={{ ['--ck-p' as string]: 0 }}><b><Icono n="timer" /></b></span>
        <span className="ck-ringwrap__t"><b>{nf(e.dias_vigencia)} días</b><small>al finalizar</small></span>
      </div>);
  }
  return <span className="ck-muted">—</span>;
}

const COLOR: Record<string, string> = { solicitada: '#06b6d4', finalizado: '#10b981', borrador: '#f59e0b', anulado: '#94a3b8' };

export function TablaEval({ d, op, sel, setSel, filtrado, limpiar, nueva, historia, borrado }: Props) {
  const ids = d.items.map((e) => e.id), todos = ids.length > 0 && ids.every((x) => sel.includes(x));
  const alternar = (id: number) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  if (!d.items.length) return (
    <div className="ck-empty"><div className="ck-empty__ico"><Icono n="stethoscope" /></div>
      <div className="ck-empty__t">{filtrado ? 'Sin resultados' : 'Aún no hay evaluaciones'}</div>
      <div className="ck-empty__s">{filtrado ? 'Prueba con otra pestaña o quita algún filtro.' : 'Crea la primera con «Nueva evaluación».'}</div>
      {filtrado ? <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={limpiar}>Quitar filtros</Boton>
        : op.perm.crear && <Boton variante="primary" icono="plus" onClick={nueva}>Nueva evaluación</Boton>}
    </div>);
  return (
    <div className="ck-filas-cont"><div className="ck-filas em-filas" role="table" aria-label="Evaluaciones">
      <div className="ck-fila is-cab" role="row">
        <label className="ck-fila__chk"><input type="checkbox" aria-label="Seleccionar página" checked={todos}
          ref={(el) => { if (el) el.indeterminate = !todos && ids.some((x) => sel.includes(x)); }}
          onChange={() => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])])} /></label>
        <span className="ck-fila__cab-tarj">Seleccionar página</span>
        <span role="columnheader">Paciente</span><span role="columnheader">Fecha</span><span role="columnheader">Empresa</span><span role="columnheader">Médico que firma</span>
        <span role="columnheader">Vigencia</span><span role="columnheader">Estado</span><span role="columnheader" className="ck-fila__acts">Acciones</span>
      </div>
      {d.items.map((e, i) => <Fila key={e.id} e={e} i={i} op={op} marcada={sel.includes(e.id)} alternar={() => alternar(e.id)} historia={() => historia(e)} borrado={() => borrado(e.id)} />)}
    </div></div>
  );
}

function Fila({ e, i, op, marcada, alternar, historia, borrado }: { e: EvalFila; i: number; op: OpcionesEval; marcada: boolean; alternar: () => void; historia: () => void; borrado: () => void }) {
  const pac = nombre(e.paciente), doc = documento(e.paciente), est = ESTADO[e.estado] ?? [e.estado, 'warn', 'circle'], cl = e.clasificacion ? CLASIF[e.clasificacion] : null;
  const fin = e.estado === 'finalizado';
  return (
    <div role="row" className={`ck-fila is-click em-fila em-fila--${e.estado}${marcada ? ' is-sel' : ''}`} style={{ ['--i' as string]: i, ['--k' as string]: COLOR[e.estado] ?? '#60a5fa' }}
      title="Clic para ver la historia del paciente" onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button, input, label')) historia(); }}>
      <label className="ck-fila__chk"><input type="checkbox" checked={marcada} onChange={alternar} aria-label={`Seleccionar ${e.codigo || `#${e.id}`}`} /></label>
      <div className="ck-fila__main ck-rec">
        <span className="ck-rec__ico ck-rec__ico--av" style={{ ['--k' as string]: colorSexo(e.paciente.sexo) }}>{iniciales(pac)}</span>
        <div className="ck-rec__t">
          <Link className="ck-rec__name em-link" to={crm.ver(e.id)}>{pac}</Link>
          <span className="ck-rec__sub">{doc ? `${doc} · ` : ''}<span className="ck-code">{e.codigo || `#${e.id}`}</span></span>
        </div>
      </div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Fecha</span><b>{fecha(e.creado)}</b><small>{hace(e.creado)}</small></div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Empresa</span>{e.empresa ? <span className="em-emp"><Icono n="building-2" /> {e.empresa}</span> : <span className="ck-muted">Particular</span>}</div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Médico</span>{e.medico ?? <span className="ck-muted">Médico del sistema</span>}</div>
      <div><Vigencia e={e} /></div>
      <div className="em-tags">
        <span className={`ck-tag ck-tag--${est[1]}`}><Icono n={est[2]} /> {est[0]}</span>
        {cl && <span className={`ck-tag ck-tag--${cl[1]}`} title="Clasificación clínica"><Icono n={cl[2]} /> {cl[0]}</span>}
        <ChipCobro c={e.cobro} />
        {e.tiene_evolucion && <span className="em-mini" title="Tiene nota de evolución"><Icono n="notebook-pen" /></span>}
        {e.doc_id && <span className="em-mini" title="Tiene consentimiento firmado"><Icono n="file-signature" /></span>}
      </div>
      <div className="ck-fila__acts">
        <Link className="ck-iconbtn" to={crm.ver(e.id)} title="Ver evaluación" aria-label="Ver evaluación"><Icono n="eye" /></Link>
        {fin && <BotonIcono icono="file-text" etiqueta="PDF" title="PDF de la evaluación" onClick={(ev) => menuPdf(ev.currentTarget, e.id)} />}
        {op.perm.crear && seEdita(e.estado) && <Link className="ck-iconbtn" to={crm.editar(e.id)} title="Editar" aria-label="Editar"><Icono n="pencil" /></Link>}
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => menuFila(ev.currentTarget, e, op, historia, borrado)} />
      </div>
    </div>
  );
}
