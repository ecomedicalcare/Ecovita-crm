import type { EvalFila, OpcionesEval, PaginaEval } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Fila, Icono, Marca, Tabla, Vacio, fecha, hace, iniciales } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { crm } from './api';
import { menuFila } from './acciones';
import { INICIALES, MARCA_MINI } from './clases';
import { CLASIF, COLOR_TONO, ESTADO, documento, nombre, seEdita } from './util';
import { menuPdf } from './pdf/acciones';
import { ChipCobro } from '../ventas/ChipCobro';
import { Vigencia } from './Vigencia';

/**
 * Tabla de evaluaciones con la lista del kit (la de Órdenes): el color del borde izquierdo es el del estado y, cuando no
 * cabe en su ancho, cada fila pasa a tarjeta. Clic en la fila = historia del paciente; el nombre abre la evaluación.
 */
interface Props {
  d: PaginaEval; op: OpcionesEval; sel: number[]; setSel: (v: number[]) => void; filtrado: boolean;
  limpiar: () => void; nueva: () => void; historia: (e: EvalFila) => void; borrado: (id: number) => void;
}
/* La suma de los mínimos cabe en 56rem, donde la tabla deja de ser tarjetas: nunca se corta la columna «Acciones». */
const COLS = 'minmax(11rem, 1.5fr) 5.5rem minmax(7rem, 1.2fr) minmax(9.5rem, 1fr) minmax(6rem, 1.3fr) 7rem';

export function TablaEval({ d, op, sel, setSel, filtrado, limpiar, nueva, historia, borrado }: Props) {
  const ids = d.items.map((e) => e.id), todos = ids.length > 0 && ids.every((x) => sel.includes(x));
  const alternar = (id: number) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  if (!d.items.length)
    return filtrado
      ? <Vacio icono="search-x" titulo="Ninguna evaluación con ese filtro" detalle="Prueba con otra pestaña o quita algún filtro." extra={<Boton variante="ghost" icono="filter-x" onClick={limpiar}>Quitar filtros</Boton>} />
      : <Vacio icono="stethoscope" titulo="Aún no hay evaluaciones" detalle="Crea la primera con «Nueva evaluación»."
          extra={op.perm.crear ? <Boton variante="soft" icono="plus" onClick={nueva}>Nueva evaluación</Boton> : undefined} />;
  return (
    <Tabla etiqueta="Evaluaciones" cols={COLS} cabeceras={['Paciente', 'Fecha', 'Empresa y médico', 'Vigencia', 'Estado']}
      seleccion={{ todos, parcial: !todos && ids.some((x) => sel.includes(x)), alternar: () => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])]) }}>
      {d.items.map((e) => <FilaEval key={e.id} e={e} op={op} marcada={sel.includes(e.id)} alternar={() => alternar(e.id)} historia={() => historia(e)} borrado={() => borrado(e.id)} />)}
    </Tabla>
  );
}

function FilaEval({ e, op, marcada, alternar, historia, borrado }: { e: EvalFila; op: OpcionesEval; marcada: boolean; alternar: () => void; historia: () => void; borrado: () => void }) {
  const pac = nombre(e.paciente), doc = documento(e.paciente), codigo = e.codigo || `#${e.id}`;
  const est = ESTADO[e.estado] ?? [e.estado, 'neutro', 'circle'], cl = e.clasificacion ? CLASIF[e.clasificacion] : null;
  return (
    <Fila clase="@4xl/ckfilas:py-1" marcada={marcada} color={COLOR_TONO[est[1]]} onAbrir={historia}>
      <Marca marcada={marcada} alternar={alternar} etiqueta={`Seleccionar ${codigo}`} />
      <CeldaPrincipal inicio={<span className={INICIALES} aria-hidden="true">{iniciales(pac)}</span>} nombre={pac} href={crm.ver(e.id)}
        detalle={[codigo, doc].filter(Boolean).join(' · ')} />
      <Celda etiqueta="Fecha"><b>{fecha(e.creado)}</b><small>{hace(e.creado)}</small></Celda>
      <Celda etiqueta="Empresa y médico que firma">
        <span>{e.empresa ?? 'Particular'}</span>
        <span className="text-xs text-muted-foreground">{e.medico ?? 'Médico del sistema'}</span>
      </Celda>
      <Celda etiqueta="Vigencia"><Vigencia e={e} /></Celda>
      <Celda etiqueta="Estado">
        <span className="flex flex-wrap items-center gap-2">
          <Insignia tono={est[1]} icono={est[2]}>{est[0]}</Insignia>
          {cl && <Insignia tono={cl[1]} icono={cl[2]}><span className="sr-only">Clasificación: </span>{cl[0]}</Insignia>}
          <ChipCobro c={e.cobro} />
          {e.tiene_evolucion && <span className={MARCA_MINI} role="img" aria-label="Tiene nota de evolución" title="Tiene nota de evolución"><Icono n="notebook-pen" /></span>}
          {e.doc_id && <span className={MARCA_MINI} role="img" aria-label="Tiene consentimiento firmado" title="Tiene consentimiento firmado"><Icono n="file-signature" /></span>}
        </span>
      </Celda>
      <CeldaAcciones>
        <BotonIcono icono="eye" etiqueta={`Ver ${codigo}`} href={crm.ver(e.id)} />
        {e.estado === 'finalizado' && <BotonIcono icono="file-text" etiqueta={`PDF de ${codigo}`} onClick={(ev) => menuPdf(ev.currentTarget, e.id)} />}
        {op.perm.crear && seEdita(e.estado) && <BotonIcono icono="pencil" etiqueta={`Editar ${codigo}`} href={crm.editar(e.id)} />}
        <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de ${codigo}`} onClick={(ev) => menuFila(ev.currentTarget, e, op, historia, borrado)} />
      </CeldaAcciones>
    </Fila>
  );
}
