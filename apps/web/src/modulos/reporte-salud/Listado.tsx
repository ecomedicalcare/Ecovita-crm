import { useEffect, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import { CLASIF_RS, ORDEN_CLASIF, type DatosRs, type FilaRs, type FiltrosRs } from '@ecovita/shared';
import { BarraLista, BotonIcono, Buscador, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Codigo, EstadoCarga, Fila, Icono, Lista, Paginacion, Tabla, Vacio, fecha, iniciales, nf } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Insignia } from '@/components/ecognia/Insignias';
import { Actualizado } from '@/components/ecognia/Actualizado';
import { useConsulta } from '@/lib/consulta';
import { claveLista, lista, rutas } from './api';
import { INICIALES_K } from './clases';

/**
 * «Listado de pacientes evaluados» con la tabla del kit (la de Órdenes): búsqueda y filtro por clasificación o estudios
 * pendientes en el servidor, 25 por página. Cada fila abre la evaluación (si la persona se puede identificar).
 */
const HAB: Record<string, [string, string]> = { tabaco: ['cigarette', 'Tabaquismo'], alcohol: ['wine', 'Alcohol'], drogas: ['pill', 'Sustancias'] };
const APT = { apto: ['Apto', 'ok'], apto_restricciones: ['Apto con restricciones', 'aviso'], pendiente: ['Pendiente', 'info'], no_apto: ['No apto', 'peligro'] } as const;
const TONO = { ok: 'ok', warn: 'aviso', info: 'info', danger: 'peligro', viol: 'info' } as const;
const COLS = 'minmax(12rem, 1.5fr) minmax(7rem, 1fr) minmax(8rem, 1.4fr) 5.5rem 6.5rem minmax(9rem, 1fr) 4rem';

export function ListadoRs({ f, d, clas, setClas, verEval }: { f: FiltrosRs; d: DatosRs; clas: string; setClas: (c: string) => void; verEval: boolean }) {
  const [q, setQ] = useState(''), [qq, setQq] = useState(''), [page, setPage] = useState(1);
  const nav = useNavigate();
  useEffect(() => { const t = window.setTimeout(() => { setQq(q.trim()); setPage(1); }, 300); return () => window.clearTimeout(t); }, [q]);
  useEffect(() => setPage(1), [clas, f]);
  const k = claveLista(f, page, qq, clas);
  const l = useConsulta(k, () => lista(k), { mantener: true }), p = l.datos;
  const ver = (x: FilaRs) => verEval && (d.modo !== 'empresa' || x.identificable);
  return (
    <Lista etiqueta="Listado de pacientes evaluados">
      <BarraLista>
        <Buscador valor={q} onCambiar={setQ} placeholder="Paciente, empresa, código o diagnóstico…" etiqueta="Buscar en el listado" />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por clasificación">
          <Chip seleccionado={!clas} contador={d.total} onClick={() => setClas('')}>Todos</Chip>
          {ORDEN_CLASIF.filter((c) => d.kpi[c] > 0).map((c) => <Chip key={c} seleccionado={clas === c} contador={d.kpi[c]} color={CLASIF_RS[c].color} onClick={() => setClas(c)}>{CLASIF_RS[c].t}</Chip>)}
          {d.kpi.pendientes > 0 && <Chip seleccionado={clas === 'pendientes'} contador={d.kpi.pendientes} icono="hourglass" onClick={() => setClas('pendientes')}>Estudios pendientes</Chip>}
        </div>
      </BarraLista>
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-2">
        <span className="text-sm text-muted-foreground"><b className="font-semibold text-foreground tabular-nums">{nf(p?.total ?? 0)}</b> {p?.total === 1 ? 'paciente' : 'pacientes'}</span>
        <Actualizado en={l.en} actualizando={l.actualizando} onRefrescar={() => void l.recargar()} />
      </div>
      {!p && l.error ? <EstadoCarga q={l} titulo="No se pudo cargar la lista" /> : !p ? <Cargando n={2} clase="px-4" />
        : !p.items.length ? <Vacio icono="search-x" titulo="Ningún paciente coincide" detalle="Cambia la búsqueda o la clasificación." />
        : <Tabla etiqueta="Pacientes evaluados" cols={COLS} cabeceras={['Paciente', 'Empresa', 'Diagnóstico principal', 'Hábitos', 'Estudios', 'Clasificación']}
            paginacion={<Paginacion pagina={p.page} paginas={p.pages} total={p.total} desde={p.desde_n} hasta={p.hasta_n} onIr={setPage} />}>
            {p.items.map((x) => <FilaListado key={x.id} x={x} ver={ver(x)} abrir={() => nav(rutas.evaluacion(x.id))} />)}
          </Tabla>}
    </Lista>
  );
}

function FilaListado({ x, ver, abrir }: { x: FilaRs; ver: boolean; abrir: () => void }) {
  const c = CLASIF_RS[x.clasificacion], apt = x.aptitud ? APT[x.aptitud as keyof typeof APT] : null, nom = `${x.nombre} ${x.apellido}`.trim();
  return (
    <Fila color={c.color} onAbrir={ver ? abrir : undefined}>
      <CeldaPrincipal inicio={<span className={INICIALES_K} style={{ '--k': c.color } as CSSProperties} aria-hidden="true">{iniciales(nom)}</span>} nombre={nom}
        href={ver ? rutas.evaluacion(x.id) : undefined}
        detalle={<>{[x.edad != null ? `${x.edad} años` : '', x.sexo || '', fecha(x.fecha)].filter(Boolean).join(' · ')} · <Codigo>{x.codigo}</Codigo></>} />
      <Celda etiqueta="Empresa">{x.empresa ?? <span className="text-muted-foreground">Particular</span>}</Celda>
      <Celda etiqueta="Diagnóstico principal" clase="wrap-break-word">{x.diagnostico}</Celda>
      <Celda etiqueta="Hábitos">{x.habitos.length ? <span className="inline-flex gap-1 text-aviso-texto [&_svg]:size-4">{x.habitos.map((h) =>
        <span key={h.tipo} title={`${HAB[h.tipo]![1]}${h.detalle ? `: ${h.detalle}` : ''}`}><Icono n={HAB[h.tipo]![0]} /><span className="sr-only">{HAB[h.tipo]![1]}</span></span>)}</span> : <span className="text-muted-foreground">—</span>}</Celda>
      <Celda etiqueta="Estudios">{x.pendientes.length
        ? <span title={x.pendientes.join(', ')}><Insignia tono="info" icono="hourglass">{x.pendientes.length} pend.</Insignia></span>
        : <span className="text-ok-texto [&_svg]:size-4" title="Sin estudios pendientes"><Icono n="circle-check" /><span className="sr-only">Sin pendientes</span></span>}</Celda>
      <Celda etiqueta="Clasificación"><span className="flex flex-wrap gap-1"><Insignia tono={TONO[c.tono as keyof typeof TONO] ?? 'neutro'} icono={c.ico}>{c.t}</Insignia>
        {apt && <Insignia tono={apt[1]} icono="badge-check"><span className="sr-only">Aptitud: </span>{apt[0]}</Insignia>}</span></Celda>
      <CeldaAcciones>{ver && <BotonIcono icono="eye" etiqueta={`Ver la evaluación de ${nom}`} href={rutas.evaluacion(x.id)} />}</CeldaAcciones>
    </Fila>
  );
}
