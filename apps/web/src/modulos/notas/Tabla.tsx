import type { NotaFila, OpcionesNotas, PaginaNotas } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Codigo, Fila, Icono, Marca, Tabla, Vacio, fecha, iniciales, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { conPdf, pdf, rutasNotas } from './api';
import { menuFila } from './acciones';
import { INICIALES, MARCA_MINI } from './clases';
import { InsigniaEstado, InsigniaEvol, SignosFila } from './Piezas';
import { COLOR_TONO, ESTADO, adendasTxt, doctor } from './util';

/**
 * Tabla de notas con la lista del kit (la de Órdenes); cuando no cabe en su ancho, cada fila pasa a tarjeta. Clic en la
 * fila = vista rápida; el nombre abre la nota.
 */
interface Props { d: PaginaNotas; op: OpcionesNotas; sel: number[]; setSel: (v: number[]) => void; filtrado: boolean; limpiar: () => void; nueva: () => void; rapida: (n: NotaFila) => void; listo: () => void }
/* La suma de los mínimos cabe en 56rem, donde la tabla deja de ser tarjetas: nunca se corta la columna «Acciones». */
const COLS = 'minmax(13rem, 1.8fr) 6.25rem minmax(8rem, 1.2fr) minmax(7rem, 1fr) minmax(7rem, 1.3fr) 7rem';

export function TablaNotas({ d, op, sel, setSel, filtrado, limpiar, nueva, rapida, listo }: Props) {
  const ids = d.items.map((n) => n.id), todos = ids.length > 0 && ids.every((x) => sel.includes(x));
  if (!d.items.length)
    return filtrado
      ? <Vacio icono="search-x" titulo="Ninguna nota con ese filtro" detalle="Prueba con otra pestaña o quita algún filtro." extra={<Boton variante="ghost" icono="filter-x" onClick={limpiar}>Quitar filtros</Boton>} />
      : <Vacio icono="notebook-pen" titulo="Aún no hay notas de evolución" detalle="La primera sale de una evaluación finalizada o de una consulta cerrada."
          extra={op.perm.crear ? <Boton variante="soft" icono="plus" onClick={nueva}>Nueva nota</Boton> : undefined} />;
  return (
    <Tabla etiqueta="Notas de evolución" cols={COLS} cabeceras={['Paciente', 'Fecha', 'Origen y médico', 'Signos vitales', 'Estado']}
      seleccion={{ todos, parcial: !todos && ids.some((x) => sel.includes(x)), alternar: () => setSel(todos ? sel.filter((x) => !ids.includes(x)) : [...new Set([...sel, ...ids])]) }}>
      {d.items.map((n) => <FilaNota key={n.id} n={n} op={op} marcada={sel.includes(n.id)} alternar={() => setSel(sel.includes(n.id) ? sel.filter((x) => x !== n.id) : [...sel, n.id])}
        rapida={() => rapida(n)} listo={listo} />)}
    </Tabla>
  );
}

function FilaNota({ n, op, marcada, alternar, rapida, listo }: { n: NotaFila; op: OpcionesNotas; marcada: boolean; alternar: () => void; rapida: () => void; listo: () => void }) {
  const continuar = n.estado === 'borrador' && op.perm.crear && !n.de_control;
  return (
    <Fila clase="@4xl/ckfilas:py-2" marcada={marcada} color={COLOR_TONO[ESTADO[n.estado][1]]} onAbrir={rapida}>
      <Marca marcada={marcada} alternar={alternar} etiqueta={`Seleccionar ${n.codigo}`} />
      <CeldaPrincipal inicio={<span className={INICIALES} aria-hidden="true">{iniciales(n.paciente.nombre)}</span>} nombre={n.paciente.nombre} href={rutasNotas.nota(n.id)}
        detalle={<><span className="block">{[n.paciente.edad, n.paciente.documento].filter(Boolean).join(' · ')}</span>
          {n.extracto && <span className="mt-1 line-clamp-1 text-foreground" title={n.extracto}>{n.extracto}</span>}</>} />
      <Celda etiqueta="Fecha"><span className="flex flex-wrap gap-x-2 @4xl/ckfilas:grid"><b>{fecha(n.fecha)}</b>{n.hora && <small>{n.hora}</small>}</span></Celda>
      <Celda etiqueta="Origen y médico">
        <Codigo>{n.codigo}</Codigo>
        <span className="text-xs text-muted-foreground">{n.de_control ? 'Control' : n.origen === 'consulta' ? 'Consulta' : 'Evaluación'}{' · '}{n.medico ? doctor(n.medico) : n.redacto ? `redactó ${n.redacto}` : 'sin médico'}</span>
      </Celda>
      <Celda etiqueta="Signos vitales"><SignosFila v={n.vitales} /></Celda>
      <Celda etiqueta="Estado">
        <span className="flex flex-wrap items-center gap-2">
          <InsigniaEstado e={n.estado} /><InsigniaEvol e={n.evolucion} />
          {n.viejo && <Insignia tono="peligro" icono="clock-alert">Más de 3 días</Insignia>}
          {n.adendas > 0 && <span className={MARCA_MINI} role="img" aria-label={`Tiene ${adendasTxt(n.adendas)}`} title={`Tiene ${adendasTxt(n.adendas)}`}><Icono n="file-plus-2" />{n.adendas}</span>}
          {n.estudios > 0 && <span className={MARCA_MINI} role="img" aria-label={`Con ${nf(n.estudios)} ${n.estudios === 1 ? 'estudio' : 'estudios'}`} title={`Con ${nf(n.estudios)} ${n.estudios === 1 ? 'estudio' : 'estudios'}`}><Icono n="paperclip" />{nf(n.estudios)}</span>}
        </span>
      </Celda>
      <CeldaAcciones>
        <BotonIcono icono={continuar ? 'pencil' : 'eye'} etiqueta={`${continuar ? 'Continuar' : 'Ver'} ${n.codigo}`} href={rutasNotas.nota(n.id)} />
        {conPdf(n) && <BotonIcono icono="file-text" etiqueta={`PDF de ${n.codigo}`} onClick={() => pdf(n.id)} />}
        <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de ${n.codigo}`} onClick={(e) => menuFila(e.currentTarget, n, op.perm.eliminar, listo, rapida)} />
      </CeldaAcciones>
    </Fila>
  );
}
