import type { FilaPacs, OpcionesPacs, PaginaPacs } from '@ecovita/shared';
import { LADO_PACS } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, fecha, hace, iniciales, nf, plural, Vacio } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { menuFila } from '../acciones';
import { ENLACE, PUNTO_MOD, SUB } from '../comun/clases';
import { InformeVig, TagEstado, TagModal, cedula, mesAnio, nombreMed, nombrePac } from '../comun/piezas';
import { ChipCobro } from '../../ventas/ChipCobro';

/**
 * Tabla de estudios con la lista del kit (.ck-filas, la de Órdenes). Decisión 3 de Carlos: la franja roja y la
 * etiqueta solo en el urgente; en «Estado», el estado, la urgencia, el cobro y las imágenes como texto; el resto va
 * neutro. Cinta del historial del paciente (vista por paciente). Clic en la fila: historia (varios estudios) o vista
 * rápida. Acciones: vista rápida y ⋯ (el informe, el PDF y el envío están en el menú).
 */
export interface AbrirFila { rapida: (e: FilaPacs) => void; historia: (e: FilaPacs) => void; cambio: () => void }
interface Props { d: PaginaPacs; op: OpcionesPacs; sel: number[]; setSel: (v: number[]) => void; filtrado: boolean; limpiar: () => void; a: AbrirFila }

const CAB = ['Paciente', 'Estudio', 'Solicitado', 'Realizado por', 'Informe', 'Estado'];

export function TablaPacs({ d, op, sel, setSel, filtrado, limpiar, a }: Props) {
  const ids = d.items.map((e) => e.id), todos = ids.length > 0 && ids.every((x) => sel.includes(x));
  if (!d.items.length) return (
    <Vacio icono="microscope" titulo={filtrado ? 'Sin resultados' : 'Aún no hay estudios'}
      detalle={filtrado ? 'Prueba con otra pestaña o quita algún filtro.' : 'Registra el primero con «Nuevo estudio».'}
      extra={filtrado ? <Boton variante="ghost" tamano="sm" icono="filter-x" onClick={limpiar}>Quitar filtros</Boton> : undefined} />);
  return (
    <div className="ck-filas-cont"><div className="ck-filas filas-pacs" role="table" aria-label="Estudios de imagen">
      <div className="ck-fila is-cab" role="row">
        <label className="ck-fila__chk"><input type="checkbox" aria-label="Seleccionar página" checked={todos}
          ref={(el) => { if (el) el.indeterminate = !todos && ids.some((x) => sel.includes(x)); }}
          onChange={() => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])])} /></label>
        <span className="ck-fila__cab-tarj">Seleccionar página</span>
        {CAB.map((c) => <span key={c} role="columnheader">{c}</span>)}
        <span role="columnheader" className="ck-fila__acts">Acciones</span>
      </div>
      {d.items.map((e) => <Fila key={e.id} e={e} op={op} marcada={sel.includes(e.id)} a={a}
        alternar={() => setSel(sel.includes(e.id) ? sel.filter((x) => x !== e.id) : [...sel, e.id])} />)}
    </div></div>
  );
}

/** Cinta del historial: un punto por estudio (el color de su modalidad), el actual más grande. */
function Cinta({ e, ver }: { e: FilaPacs; ver: () => void }) {
  const h = e.hist!;
  return (
    <button type="button" onClick={ver} title="Ver la historia de imágenes del paciente"
      className="mt-2 inline-flex max-w-full min-w-0 cursor-pointer items-center gap-2 rounded-full border border-border bg-muted px-4 py-2 text-left text-xs text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 pointer-coarse:min-h-12">
      <span className="inline-flex flex-none items-center gap-2" aria-hidden="true">
        {h.total > 6 && <em className="mr-0.5 text-2xs font-bold not-italic">+{nf(h.total - 6)}</em>}
        {h.puntos.map((x) => <i key={x.id} title={`${x.m} · ${fecha(x.f)}`}
          className={cn('rounded-full', PUNTO_MOD[x.m] ?? PUNTO_MOD.OTR, x.id === e.id ? 'size-2.5 ring-2 ring-foreground/40 ring-offset-1 ring-offset-muted' : 'size-2 opacity-75')} />)}
      </span>
      <span className="min-w-0 leading-tight">
        <b className="text-foreground tabular-nums">{nf(h.total)}</b> estudios · desde {mesAnio(h.desde)}{h.coinciden > 1 && h.coinciden < h.total ? ` · ${nf(h.coinciden)} coinciden` : ''}
      </span>
    </button>
  );
}

function Fila({ e, op, marcada, alternar, a }: { e: FilaPacs; op: OpcionesPacs; marcada: boolean; alternar: () => void; a: AbrirFila }) {
  const pac = nombrePac(e.paciente), urg = e.urgente && !['entregado', 'cancelado'].includes(e.estado);
  const clic = () => (e.hist && e.hist.total > 1 ? a.historia(e) : a.rapida(e));
  const sub = [e.region, e.lado && `Lado ${LADO_PACS[e.lado].l.toLowerCase()}`].filter(Boolean).join(' · ');
  const firmo = e.informe?.firmante && e.informe.firmante_id !== (e.interpreta?.id ?? null) && ['final', 'corregido'].includes(e.informe.estado);
  return (
    <div role="row" className={cn('ck-fila is-click', urg && 'fila-urgente', marcada && 'is-sel')}
      onClick={(ev) => { if (!(ev.target as HTMLElement).closest('a, button, input, label')) clic(); }}>
      <label className="ck-fila__chk"><input type="checkbox" checked={marcada} onChange={alternar} aria-label={`Seleccionar ${e.numero}`} /></label>
      <div className="ck-fila__main flex min-w-0 items-start gap-2">
        <span className="grid size-9 flex-none place-items-center rounded-full bg-muted text-xs font-bold text-muted-foreground" aria-hidden="true">{iniciales(pac)}</span>
        <div className="grid min-w-0">
          <button type="button" className={cn(ENLACE, 'text-sm font-semibold', e.estado === 'cancelado' && 'line-through decoration-muted-foreground/50')} onClick={() => a.rapida(e)}>{pac}</button>
          <span className={SUB}>{e.paciente.cedula ? `${cedula(e.paciente.cedula)} · ` : ''}<span className="ck-code">{e.numero}</span></span>
          {e.critico && <span><Insignia tono="peligro" icono="triangle-alert">Crítico sin avisar</Insignia></span>}
          {e.hist && e.hist.total > 1 && <Cinta e={e} ver={() => a.historia(e)} />}
        </div>
      </div>
      <div className="grid min-w-0 gap-2">
        <span className="ck-fila__lbl">Estudio</span>
        <TagModal m={e.modalidad} />
        <b className="text-sm font-semibold break-words">{e.tipo}</b>
        {sub && <small className={SUB}>{sub}</small>}
        {e.anterior && <small className={cn(SUB, 'italic')} title="Estudio anterior de la misma modalidad">Anterior: {e.anterior.tipo} · {hace(e.anterior.fecha)}</small>}
      </div>
      <div className="ck-fila__t"><span className="ck-fila__lbl">Solicitado</span><b>{fecha(e.solicitado)}</b><small>{hace(e.solicitado)}</small></div>
      <div className="grid min-w-0"><span className="ck-fila__lbl">Realizado por</span>
        {e.interpreta
          ? <><b className="text-sm font-semibold break-words">{nombreMed(e.interpreta.nombre, e.interpreta.sexo)}</b>{e.interpreta.esp && <small className={SUB}>{e.interpreta.esp}</small>}</>
          : <span className="text-sm text-muted-foreground">Sin asignar</span>}
        {firmo && <small className={cn(SUB, 'inline-flex items-center gap-2 [&>svg]:size-3.5')}><Icono n="signature" /> Firmó: {nombreMed(e.informe!.firmante, e.informe!.firmante_sexo)}</small>}
      </div>
      <div className="min-w-0"><span className="ck-fila__lbl">Informe</span><InformeVig e={e} meses={op.vigenciaMeses} /></div>
      <div className="flex min-w-0 flex-wrap items-start gap-2">
        <TagEstado e={e.estado} />
        {urg && <Insignia tono="peligro" icono="siren">Urgente</Insignia>}
        <ChipCobro c={e.cobro} />
        {(e.imagenes > 0 || e.entregado) && <small className="w-full text-xs text-muted-foreground tabular-nums">{[e.imagenes > 0 && plural(e.imagenes, 'imagen', 'imágenes'), e.entregado && `entregado ${fecha(e.entregado)}`].filter(Boolean).join(' · ')}</small>}
      </div>
      <div className="ck-fila__acts">
        <BotonIcono icono="scan-eye" etiqueta="Vista rápida" onClick={() => a.rapida(e)} />
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(ev) => menuFila(ev.currentTarget, e, op, { rapida: () => a.rapida(e), historia: () => a.historia(e), cambio: a.cambio })} />
      </div>
    </div>
  );
}
