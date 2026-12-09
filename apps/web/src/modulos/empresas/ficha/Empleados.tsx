import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { APTITUD_EVAL, ESTADOS_EMPLEADO, type EmpleadoFila, type FichaEmp, type FiltrosEmpleados } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Filas, Icono, Marca, Paginacion, Vacio, abrirMenu, confirmar, fecha, nf, toast } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { useConsulta, useVista } from '@/lib/consulta';
import { bajaAlta, claveEmpleados, listarEmpleados } from './api-empleados';
import { ModalEmpleado } from './ModalEmpleado';
import { ModalJornada } from './ModalJornada';
import { ModalLotes } from './ModalLotes';
import { ModalNomina } from './ModalNomina';
import { INICIALES } from '../clases';

const INICIAL: FiltrosEmpleados = { q: '', estado: '', area: '', cargo: '', riesgo: '', bajas: '', p: 1 };
const TONO_EST: Record<string, string> = { neutro: '', info: 'info', aviso: 'warn', ok: 'ok', peligro: 'danger' };
const iniciales = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
const apt = (k: string | null) => APTITUD_EVAL.find(([c]) => c === k);
const APT_CORTA: Record<string, string> = { apto: 'Apto', apto_restricciones: 'Con restricciones', pendiente: 'Pendiente', no_apto: 'No apto' };

/**
 * Pestaña Empleados (empresas-3, plan-empresas §5): la tabla del kit con estado de atención, aptitud y vigencia (sin datos
 * clínicos), fichas por estado con su conteo, filtros de área, cargo, puesto de riesgo y bajas, importar la nómina y sus lotes.
 * empresas-4: con permiso de crear citas, se eligen empleados (la selección se mantiene al paginar) y se agenda una jornada.
 */
export function Empleados({ d, id, crearEval, agendar, alAgendar }: { d: FichaEmp; id: number; crearEval: boolean; agendar: boolean; alAgendar: () => void }) {
  const nav = useNavigate();
  const [f, setF] = useVista<FiltrosEmpleados>(`emp-empleados-${id}`, INICIAL);
  const poner = (x: Partial<FiltrosEmpleados>) => setF((a) => ({ ...a, p: 1, ...x }));
  const { datos: l, error } = useConsulta(claveEmpleados(id, f), () => listarEmpleados(id, f), { mantener: true });
  const [modal, setModal] = useState<'' | 'nomina' | 'lotes'>('');
  const [editar, setEditar] = useState<EmpleadoFila | null>(null);
  const [sel, setSel] = useState<Record<number, string>>({});
  const [jornada, setJornada] = useState(false);
  const elegidos = Object.entries(sel).map(([k, nombre]) => ({ id: Number(k), nombre }));
  const pagina = (l?.filas ?? []).filter((e) => e.activo);
  const marcar = (e: EmpleadoFila) => setSel(({ [e.paciente_id]: ya, ...resto }) => (ya ? resto : { ...resto, [e.paciente_id]: e.nombre }));
  const todos = pagina.length > 0 && pagina.every((e) => sel[e.paciente_id]);
  const seleccion = agendar && !f.bajas ? { todos, parcial: !todos && pagina.some((e) => sel[e.paciente_id]),
    alternar: () => setSel((a) => { const n = { ...a }; for (const e of pagina) { if (todos) delete n[e.paciente_id]; else n[e.paciente_id] = e.nombre; } return n; }) } : undefined;
  const puede = d.perm.editar;
  const cambiar = async (e: EmpleadoFila) => {
    if (e.activo && !(await confirmar({ title: `¿${e.nombre} ya no labora aquí?`, text: 'El paciente no se borra; solo deja de contar como empleado activo.', icon: 'question', confirmButtonText: 'Ya no labora' })).isConfirmed) return;
    try { toast('ok', (await bajaAlta(id, e.id, !e.activo)).mensaje); } catch (x) { toast('error', (x as Error).message); }
  };
  const hay = !!(f.q || f.estado || f.area || f.cargo || f.riesgo);
  return (
    <section className="ck-card ck-lista">
      <div className="ck-lista__tools">
        <div className="ck-search min-w-0 flex-1 basis-56"><Icono n="search" />
          <input type="search" className="ck-input" placeholder="Empleado, código, documento, cargo o área…" value={f.q} onChange={(x) => poner({ q: x.target.value })} aria-label="Buscar empleado" /></div>
        <select className="ck-select min-w-0 max-xs:w-full" aria-label="Área" value={f.area} onChange={(x) => poner({ area: x.target.value })}>
          <option value="">Todas las áreas</option>{l?.areas.map((a) => <option key={a}>{a}</option>)}</select>
        <select className="ck-select min-w-0 max-xs:w-full" aria-label="Cargo" value={f.cargo} onChange={(x) => poner({ cargo: x.target.value })}>
          <option value="">Todos los cargos</option>{l?.cargos.map((a) => <option key={a}>{a}</option>)}</select>
        {puede && <Boton variante="primary" icono="file-spreadsheet" onClick={() => setModal('nomina')}>Importar nómina</Boton>}
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(x) => abrirMenu(x.currentTarget, [
          { ico: 'history', txt: 'Importaciones (deshacer)', fn: () => setModal('lotes') },
          { ico: f.bajas ? 'users-round' : 'user-x', txt: f.bajas ? 'Ver los activos' : 'Ver los que ya no laboran', fn: () => poner({ bajas: f.bajas ? '' : '1', estado: '' }) },
        ])} />
      </div>
      {!f.bajas && <div className="flex flex-wrap gap-1.5 px-1" role="group" aria-label="Estado de atención">
        <Chip seleccionado={!f.estado} contador={l?.kpi.registrados} onClick={() => poner({ estado: '' })}>Todos</Chip>
        {ESTADOS_EMPLEADO.map(([k, t]) => <Chip key={k} seleccionado={f.estado === k} contador={l?.kpi.por_estado[k]} onClick={() => poner({ estado: f.estado === k ? '' : k })}>{t}</Chip>)}
        <Chip seleccionado={f.riesgo === '1'} icono="triangle-alert" onClick={() => poner({ riesgo: f.riesgo ? '' : '1' })}>Puesto de riesgo</Chip>
      </div>}
      {elegidos.length > 0 && <div className="ck-bulk px-1" role="group" aria-label="Empleados elegidos">
        <span className="ck-bulk__count">{nf(elegidos.length)} {elegidos.length === 1 ? 'elegido' : 'elegidos'}</span>
        <Boton variante="primary" tamano="sm" icono="calendar-plus" onClick={() => setJornada(true)}>Agendar jornada</Boton>
        <Boton variante="ghost" tamano="sm" onClick={() => setSel({})}>Quitar selección</Boton>
      </div>}
      {f.bajas && <p className="m-0 flex items-center gap-2 px-1 text-sm text-muted-foreground"><Icono n="user-x" /> Empleados que ya no laboran en la empresa.
        <button type="button" className="ck-link" onClick={() => poner({ bajas: '' })}>Ver los activos</button></p>}
      {error ? <Vacio error icono="circle-x" titulo="No se pudieron cargar los empleados" detalle={String(error)} />
        : !l ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : !l.filas.length ? <Vacio icono={hay ? 'search-x' : 'hard-hat'} titulo={hay ? 'Nadie con ese filtro' : f.bajas ? 'Nadie ha dejado de laborar' : 'Sin empleados todavía'}
            detalle={hay ? 'Cambia la búsqueda o quita los filtros.' : 'Importa la nómina o vincula pacientes desde su ficha (paso Empresa).'}
            extra={!hay && puede && !f.bajas ? <Boton variante="primary" tamano="sm" icono="file-spreadsheet" onClick={() => setModal('nomina')}>Importar nómina</Boton> : undefined} />
        : <>
          <Filas etiqueta="Empleados" cols="minmax(14rem, 2fr) minmax(9rem, 1.1fr) minmax(7rem, .8fr) minmax(8rem, .9fr) minmax(7rem, .8fr) 7.5rem"
            cabeceras={['Empleado', 'Cargo y área', 'Estado', 'Aptitud', 'Vigencia']} seleccion={seleccion}>
            {l.filas.map((e) => { const est = ESTADOS_EMPLEADO.find(([k]) => k === e.estado)!, a = apt(e.aptitud);
              return (
                <div key={e.id} role="row" className={`ck-fila${sel[e.paciente_id] ? ' is-sel' : ''}`}>
                  {seleccion && <Marca marcada={!!sel[e.paciente_id]} alternar={() => marcar(e)} etiqueta={`Elegir a ${e.nombre}`} />}
                  <div className="ck-fila__main ck-rec" role="cell"><span className={INICIALES}>{iniciales(e.nombre)}</span>
                    <div className="ck-rec__t"><Link className="ck-rec__name text-foreground no-underline hover:text-marca" to={`/pacientes/${e.paciente_id}`}>{e.nombre}</Link>
                      <span className="ck-rec__sub"><span className="ck-code">{e.documento || e.codigo}</span>{e.puesto_riesgo && <span className="ck-tag ck-tag--warn" title="Puesto de riesgo"><Icono n="triangle-alert" /> Riesgo</span>}</span></div></div>
                  <Celda etiqueta="Cargo y área"><b className="font-semibold">{e.cargo || '—'}</b>{e.area && <small>{e.area}</small>}</Celda>
                  <Celda etiqueta="Estado"><span className={`ck-tag ck-tag--${TONO_EST[est[2]]}`}>{est[1]}</span>{e.ultima && <small>{fecha(e.ultima)}</small>}</Celda>
                  <Celda etiqueta="Aptitud">{a ? <span className={`ck-tag ck-tag--${a[2]}`} title={e.restricciones || a[1]}>{APT_CORTA[a[0]]}</span> : '—'}</Celda>
                  <Celda etiqueta="Vigencia"><span className="tabular-nums">{e.vence ? fecha(e.vence) : '—'}</span></Celda>
                  <div className="ck-fila__acts" role="cell">
                    {crearEval && e.activo && <BotonIcono icono="stethoscope" etiqueta={`Nueva evaluación de ${e.nombre}`} onClick={() => nav(`/evaluacion_medica/nueva?paciente_id=${e.paciente_id}`)} />}
                    {e.eval_id && <BotonIcono icono="eye" etiqueta="Ver su última evaluación" onClick={() => nav(`/evaluacion_medica/${e.eval_id}`)} />}
                    {puede && <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => abrirMenu(x.currentTarget, [
                      { ico: 'user-round', txt: 'Ver la ficha del paciente', fn: () => nav(`/pacientes/${e.paciente_id}`) },
                      e.activo && { ico: 'pencil', txt: 'Cargo, área y examen', fn: () => setEditar(e) },
                      { ico: e.activo ? 'user-x' : 'user-check', txt: e.activo ? 'Ya no labora aquí' : 'Vuelve a laborar aquí', danger: e.activo, fn: () => void cambiar(e) },
                    ])} />}
                  </div>
                </div>); })}
          </Filas>
          {l.total > l.porPagina && <Paginacion pagina={f.p} paginas={Math.ceil(l.total / l.porPagina)} total={l.total} desde={(f.p - 1) * l.porPagina + 1}
            hasta={Math.min(f.p * l.porPagina, l.total)} onIr={(p) => setF((a) => ({ ...a, p }))} />}
        </>}
      <ModalNomina empresa={id} nombre={d.empresa.nombre} abierto={modal === 'nomina'} onCerrar={() => setModal('')} />
      <ModalLotes empresa={id} abierto={modal === 'lotes'} onCerrar={() => setModal('')} editar={puede} />
      {agendar && <ModalJornada empresa={id} direccion={d.empresa.direccion} pacientes={elegidos} tipos={l?.tipos ?? []} evaluar={crearEval}
        abierto={jornada} onCerrar={() => setJornada(false)} onCreada={() => { setJornada(false); setSel({}); alAgendar(); }} />}
      <ModalEmpleado empresa={id} e={editar} tipos={l?.tipos ?? []} onCerrar={() => setEditar(null)} />
    </section>
  );
}
