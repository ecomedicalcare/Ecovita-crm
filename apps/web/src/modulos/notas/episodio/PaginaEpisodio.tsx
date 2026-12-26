import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { NOTAS_POR_PAGINA, type NotaFila } from '@ecovita/shared';
import { BarraHerramientas, Boton, BotonEnlace, BotonIcono, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Fila, Icono, Lista, Pagina, Paginacion, Tabla, Tarjeta, TarjetasCifra, Vacio, fecha, hace, nf, type Cifra } from '@/kit';
import { Actualizado } from '@/components/ecognia/Actualizado';
import { Insignia } from '@/components/ecognia/Insignias';
import { useConsulta } from '@/lib/consulta';
import { conPdf, pdf, refrescar } from '../api';
import { menuFila } from '../acciones';
import { TITULO } from '../clases';
import { InsigniaEstado, InsigniaEvol, SignosFila } from '../Piezas';
import { COLOR_TONO, ESTADO, adendasTxt, doctor } from '../util';
import * as api from '../nota/api';
import { Cabecera } from '../nota/Cabecera';
import { Estudios } from './Estudios';
import { TendenciaVitales } from './Tendencia';
import '@/estilos/modulos-propios.css';

/**
 * Todas las notas de una evaluación o de una consulta de Historia clínica (F1): cifras, las notas con sus acciones, la
 * tendencia de los signos vitales y los estudios de la evaluación. /notas-evolucion/evaluacion/:id o /consulta/:id.
 */
const COLS = 'minmax(14rem, 2fr) 6.25rem minmax(8rem, 1fr) minmax(7rem, 1fr) minmax(7rem, 1fr) 7rem';

export default function PaginaEpisodio() {
  const { origen: op, id: idp } = useParams(), origen = op === 'consulta' ? 'consulta' : 'evaluacion', id = Number(idp) || 0, ev = origen === 'evaluacion';
  const k = api.claveEpisodio(origen, id);
  const q = useConsulta(k, () => api.episodio(k), { cadaMs: 60_000 }), e = q.datos;
  const [pag, setPag] = useState(1);
  if (q.error && !e) return <Pagina><Vacio icono="circle-x" error titulo="No se pudieron abrir las notas" detalle={q.error}
    extra={<div className="flex flex-wrap justify-center gap-2"><Boton variante="ghost" icono="rotate-ccw" onClick={() => void q.recargar()}>Reintentar</Boton><BotonEnlace variante="ghost" href={api.rutas.lista}>Volver a las notas</BotonEnlace></div>} /></Pagina>;
  if (!e) return <Pagina><Cargando /></Pagina>;
  const r = e.resumen, puede = e.perm.crear && e.origen_abierto;
  const paginas = Math.max(1, Math.ceil(e.notas.length / NOTAS_POR_PAGINA)), p = Math.min(pag, paginas), vis = e.notas.slice((p - 1) * NOTAS_POR_PAGINA, p * NOTAS_POR_PAGINA);
  const nueva = (variante: 'primary' | 'soft') => puede && <BotonEnlace variante={variante} icono="plus" href={api.rutas.nueva(origen, id)}>Nueva nota</BotonEnlace>;
  const cifras: Cifra[] = [
    { icono: 'files', etiqueta: 'Notas', valor: nf(r.total) }, { icono: 'circle-check', etiqueta: 'Firmadas', valor: nf(r.firmadas) },
    { icono: 'hourglass', etiqueta: 'Borradores', valor: nf(r.borradores), nota: r.borradores ? 'Sin firmar todavía' : undefined },
    { icono: 'calendar-days', etiqueta: 'Última nota', valor: r.ultima ? fecha(r.ultima) : 'Ninguna', nota: r.ultima ? hace(r.ultima) : undefined },
  ];
  return (
    <Pagina>
      <Cabecera o={e.origen} titulo="Todas sus notas" acciones={nueva('primary')} />
      {r.total > 0 && <TarjetasCifra cifras={cifras} etiqueta="Resumen de las notas" />}
      <Lista etiqueta="Notas de evolución">
        <BarraHerramientas clase="justify-between print:hidden"><h2 className={TITULO}><Icono n="history" /> Historial de notas</h2>
          <Actualizado en={q.en} actualizando={q.actualizando} onRefrescar={() => void q.recargar()} /></BarraHerramientas>
        {!e.notas.length ? <Vacio icono="notebook-pen" titulo={`Aún no hay notas para ${ev ? 'esta evaluación' : 'esta consulta'}`} extra={nueva('soft') || undefined}
            detalle={!e.origen_abierto ? (ev ? 'La evaluación debe estar finalizada para agregarle notas.' : 'La consulta debe estar cerrada para agregarle notas.') : undefined} />
          : <Tabla etiqueta="Notas de evolución" cols={COLS} cabeceras={['Nota', 'Fecha', 'Médico', 'Signos vitales', 'Estado']}
              paginacion={paginas > 1 && <Paginacion pagina={p} paginas={paginas} total={e.notas.length} desde={(p - 1) * NOTAS_POR_PAGINA + 1} hasta={Math.min(e.notas.length, p * NOTAS_POR_PAGINA)} onIr={setPag} />}>
              {vis.map((n) => <FilaEpisodio key={n.id} n={n} perm={e.perm} />)}</Tabla>}
      </Lista>
      {e.tendencia.length >= 2 && <Tarjeta clase="gap-4" aria-label="Tendencia de signos vitales"><h2 className={TITULO}><Icono n="trending-up" /> Tendencia de signos vitales</h2><TendenciaVitales puntos={e.tendencia} /></Tarjeta>}
      {ev && <Tarjeta clase="gap-4" aria-label="Estudios de la evaluación"><h2 className={TITULO}><Icono n="folder-heart" /> Estudios de la evaluación</h2>
        <Estudios evalId={id} puedeSubir={e.perm.crear && e.origen.estado !== 'anulado'} /></Tarjeta>}
    </Pagina>
  );
}

function FilaEpisodio({ n, perm }: { n: NotaFila; perm: { crear: boolean; eliminar: boolean } }) {
  const editar = n.estado === 'borrador' && perm.crear;
  return (
    <Fila clase="@4xl/ckfilas:py-2" color={COLOR_TONO[ESTADO[n.estado][1]]}>
      <CeldaPrincipal nombre={n.codigo} href={api.rutas.nota(n.id)} detalle={<span className="line-clamp-2">{n.extracto || 'Sin contenido'}</span>} />
      <Celda etiqueta="Fecha"><span className="flex flex-wrap gap-x-2 @4xl/ckfilas:grid"><b>{fecha(n.fecha)}</b>{n.hora && <small>{n.hora}</small>}</span></Celda>
      <Celda etiqueta="Médico">{n.medico ? <><span>{doctor(n.medico)}</span>{n.medico.especialidad && <span className="text-xs text-muted-foreground">{n.medico.especialidad}</span>}</> : <span className="text-muted-foreground">Redactó: {n.redacto || 'sin dato'}</span>}</Celda>
      <Celda etiqueta="Signos vitales"><SignosFila v={n.vitales} /></Celda>
      <Celda etiqueta="Estado"><span className="flex flex-wrap items-center gap-2"><InsigniaEstado e={n.estado} /><InsigniaEvol e={n.evolucion} />{n.adendas > 0 && <Insignia tono="info" icono="file-plus-2">{adendasTxt(n.adendas)}</Insignia>}</span></Celda>
      <CeldaAcciones>
        <BotonIcono icono={editar ? 'pencil' : 'eye'} etiqueta={`${editar ? 'Continuar' : 'Ver'} ${n.codigo}`} href={api.rutas.nota(n.id)} />
        {conPdf(n) && <BotonIcono icono="file-text" etiqueta={`PDF de ${n.codigo}`} onClick={() => pdf(n.id)} />}
        {(conPdf(n) || perm.eliminar) && <BotonIcono icono="ellipsis-vertical" etiqueta={`Más acciones de ${n.codigo}`} onClick={(ev) => menuFila(ev.currentTarget, n, perm.eliminar, refrescar)} />}
      </CeldaAcciones>
    </Fila>
  );
}
