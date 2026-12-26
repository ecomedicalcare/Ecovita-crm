import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { APTITUD_EVAL, ESTADOS_EMPLEADO, type EmpleadoFila, type FichaEmp, type FiltrosEmpleados } from '@ecovita/shared';
import { BarraLista, Boton, BotonIcono, Buscador, Cargando, Celda, CeldaAcciones, CeldaPrincipal, Codigo, ConteoElegidos, Fila, Icono, Lista, Marca, Paginacion, Seleccion, Tabla, Vacio, abrirMenu, confirmar, fecha, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { Chip } from '@/components/ecognia/Chips';
import { useConsulta, useVista } from '@/lib/consulta';
import { bajaAlta, claveEmpleados, listarEmpleados } from './api-empleados';
import { ModalEmpleado } from './ModalEmpleado';
import { ModalJornada } from './ModalJornada';
import { ModalLotes } from './ModalLotes';
import { ModalNomina } from './ModalNomina';
import { INICIALES, TONO } from '../clases';

const INICIAL: FiltrosEmpleados = { q: '', estado: '', area: '', cargo: '', riesgo: '', bajas: '', p: 1 };
const TODOS = '_todos';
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
    <Lista etiqueta="Empleados de la empresa">
      <BarraLista>
        <Buscador valor={f.q} onCambiar={(v) => poner({ q: v })} placeholder="Empleado, código, documento, cargo o área…" etiqueta="Buscar empleado" />
        <Seleccion className="min-w-0 sm:w-48" aria-label="Área" valor={f.area || TODOS} onCambiar={(v) => poner({ area: v === TODOS ? '' : v })}
          opciones={[{ valor: TODOS, etiqueta: 'Todas las áreas' }, ...(l?.areas ?? []).map((a) => ({ valor: a, etiqueta: a }))]} />
        <Seleccion className="min-w-0 sm:w-48" aria-label="Cargo" valor={f.cargo || TODOS} onCambiar={(v) => poner({ cargo: v === TODOS ? '' : v })}
          opciones={[{ valor: TODOS, etiqueta: 'Todos los cargos' }, ...(l?.cargos ?? []).map((a) => ({ valor: a, etiqueta: a }))]} />
        {puede && <Boton variante="primary" icono="file-spreadsheet" onClick={() => setModal('nomina')}>Importar nómina</Boton>}
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más opciones" onClick={(x) => abrirMenu(x.currentTarget, [
          { ico: 'history', txt: 'Importaciones (deshacer)', fn: () => setModal('lotes') },
          { ico: f.bajas ? 'users-round' : 'user-x', txt: f.bajas ? 'Ver los activos' : 'Ver los que ya no laboran', fn: () => poner({ bajas: f.bajas ? '' : '1', estado: '' }) },
        ])} />
      </BarraLista>
      {!f.bajas && <div className="flex flex-wrap gap-2 px-4" role="group" aria-label="Estado de atención">
        <Chip seleccionado={!f.estado} contador={l?.kpi.registrados} onClick={() => poner({ estado: '' })}>Todos</Chip>
        {ESTADOS_EMPLEADO.map(([k, t]) => <Chip key={k} seleccionado={f.estado === k} contador={l?.kpi.por_estado[k]} onClick={() => poner({ estado: f.estado === k ? '' : k })}>{t}</Chip>)}
        <Chip seleccionado={f.riesgo === '1'} icono="triangle-alert" onClick={() => poner({ riesgo: f.riesgo ? '' : '1' })}>Puesto de riesgo</Chip>
      </div>}
      {elegidos.length > 0 && <div className="flex flex-wrap items-center gap-2 px-4" role="group" aria-label="Empleados elegidos">
        <ConteoElegidos n={elegidos.length} texto={elegidos.length === 1 ? 'elegido' : 'elegidos'} />
        <Boton variante="primary" tamano="sm" icono="calendar-plus" onClick={() => setJornada(true)}>Agendar jornada</Boton>
        <Boton variante="ghost" tamano="sm" onClick={() => setSel({})}>Quitar selección</Boton>
      </div>}
      {f.bajas && <p className="m-0 flex flex-wrap items-center gap-2 px-4 text-sm text-muted-foreground"><Icono n="user-x" /> Empleados que ya no laboran en la empresa.
        <Boton variante="ghost" tamano="sm" onClick={() => poner({ bajas: '' })}>Ver los activos</Boton></p>}
      {error ? <Vacio error icono="circle-x" titulo="No se pudieron cargar los empleados" detalle={String(error)} />
        : !l ? <Cargando clase="px-4" />
        : !l.filas.length ? <Vacio icono={hay ? 'search-x' : 'hard-hat'} titulo={hay ? 'Nadie con ese filtro' : f.bajas ? 'Nadie ha dejado de laborar' : 'Sin empleados todavía'}
            detalle={hay ? 'Cambia la búsqueda o quita los filtros.' : 'Importa la nómina o vincula pacientes desde su ficha (paso Empresa).'}
            extra={!hay && puede && !f.bajas ? <Boton variante="primary" tamano="sm" icono="file-spreadsheet" onClick={() => setModal('nomina')}>Importar nómina</Boton> : undefined} />
        : <>
          <Tabla etiqueta="Empleados" cols="minmax(14rem, 2fr) minmax(9rem, 1.1fr) minmax(7rem, .8fr) minmax(8rem, .9fr) minmax(7rem, .8fr) 7.5rem"
            cabeceras={['Empleado', 'Cargo y área', 'Estado', 'Aptitud', 'Vigencia']} seleccion={seleccion}>
            {l.filas.map((e) => { const est = ESTADOS_EMPLEADO.find(([k]) => k === e.estado)!, a = apt(e.aptitud);
              return (
                <Fila key={e.id} marcada={!!sel[e.paciente_id]}>
                  {seleccion && <Marca marcada={!!sel[e.paciente_id]} alternar={() => marcar(e)} etiqueta={`Elegir a ${e.nombre}`} />}
                  <CeldaPrincipal inicio={<span className={INICIALES} aria-hidden="true">{iniciales(e.nombre)}</span>} nombre={e.nombre} href={`/pacientes/${e.paciente_id}`}
                    detalle={<span className="flex flex-wrap items-center gap-1"><Codigo>{e.documento || e.codigo}</Codigo>{e.puesto_riesgo && <Insignia tono="aviso" icono="triangle-alert">Riesgo</Insignia>}</span>} />
                  <Celda etiqueta="Cargo y área"><b className="font-semibold">{e.cargo || '—'}</b>{e.area && <small>{e.area}</small>}</Celda>
                  <Celda etiqueta="Estado"><Insignia tono={TONO[est[2]] ?? 'neutro'}>{est[1]}</Insignia>{e.ultima && <small>{fecha(e.ultima)}</small>}</Celda>
                  <Celda etiqueta="Aptitud">{a ? <span title={e.restricciones || a[1]}><Insignia tono={TONO[a[2]] ?? 'neutro'}>{APT_CORTA[a[0]]}</Insignia></span> : '—'}</Celda>
                  <Celda etiqueta="Vigencia"><span className="tabular-nums">{e.vence ? fecha(e.vence) : '—'}</span></Celda>
                  <CeldaAcciones>
                    {crearEval && e.activo && <BotonIcono icono="stethoscope" etiqueta={`Nueva evaluación de ${e.nombre}`} onClick={() => nav(`/evaluacion_medica/nueva?paciente_id=${e.paciente_id}`)} />}
                    {e.eval_id && <BotonIcono icono="eye" etiqueta="Ver su última evaluación" onClick={() => nav(`/evaluacion_medica/${e.eval_id}`)} />}
                    {puede && <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => abrirMenu(x.currentTarget, [
                      { ico: 'user-round', txt: 'Ver la ficha del paciente', fn: () => nav(`/pacientes/${e.paciente_id}`) },
                      e.activo && { ico: 'pencil', txt: 'Cargo, área y examen', fn: () => setEditar(e) },
                      { ico: e.activo ? 'user-x' : 'user-check', txt: e.activo ? 'Ya no labora aquí' : 'Vuelve a laborar aquí', danger: e.activo, fn: () => void cambiar(e) },
                    ])} />}
                  </CeldaAcciones>
                </Fila>); })}
          </Tabla>
          {l.total > l.porPagina && <Paginacion pagina={f.p} paginas={Math.ceil(l.total / l.porPagina)} total={l.total} desde={(f.p - 1) * l.porPagina + 1}
            hasta={Math.min(f.p * l.porPagina, l.total)} onIr={(p) => setF((a) => ({ ...a, p }))} />}
        </>}
      <ModalNomina empresa={id} nombre={d.empresa.nombre} abierto={modal === 'nomina'} onCerrar={() => setModal('')} />
      <ModalLotes empresa={id} abierto={modal === 'lotes'} onCerrar={() => setModal('')} editar={puede} />
      {agendar && <ModalJornada empresa={id} direccion={d.empresa.direccion} pacientes={elegidos} tipos={l?.tipos ?? []} evaluar={crearEval}
        abierto={jornada} onCerrar={() => setJornada(false)} onCreada={() => { setJornada(false); setSel({}); alAgendar(); }} />}
      <ModalEmpleado empresa={id} e={editar} tipos={l?.tipos ?? []} onCerrar={() => setEditar(null)} />
    </Lista>
  );
}
