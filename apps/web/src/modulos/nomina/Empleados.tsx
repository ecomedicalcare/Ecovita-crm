import { useEffect, useState } from 'react';
import { TIPOS_EMPLEADO, nombreDe, type EmpleadoNomFila, type FiltrosEmpleadosNom, type TipoEmpleado } from '@ecovita/shared';
import { BarraLista, Boton, BotonIcono, Buscador, Celda, CeldaAcciones, CeldaPrincipal, Fila, Lista, Paginacion, Seleccion, Tabla, Vacio, abrirMenu, confirmar, iniciales, money, toast } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_ESTRUCTURA, claveEmpleados, eliminarEmpleado, empleados, estructura, reactivar } from './api';
import { INICIALES } from './clases';
import { dia } from './textos';

/**
 * Pestaña Empleados (nom-1): la tabla del kit con cargo, tipo, ingreso y salario vigente; búsqueda, filtro por tipo y
 * departamento, y las acciones de cada fila (ficha, baja, reingreso, eliminar). Las cifras de arriba filtran por estado.
 */
// D5 (nom-9): la columna del salario solo para quien calcula o aprueba
const COLS = 'minmax(14rem, 2fr) minmax(10rem, 1.2fr) minmax(8rem, .9fr) minmax(7rem, .7fr) minmax(8rem, .8fr) 5.5rem';
/** Filtros: «Todos» va como valor propio porque la lista no admite el valor vacío; en el celular, a todo el ancho. */
const TODOS = '_todos';
const FILTRO = 'sm:w-auto sm:min-w-40';
const COLS_SIN = 'minmax(14rem, 2fr) minmax(10rem, 1.2fr) minmax(8rem, .9fr) minmax(7rem, .7fr) 5.5rem';

export function Empleados({ f, poner, editar, detalle, abrir, nuevo, importar, darBaja }: {
  f: FiltrosEmpleadosNom; poner: (x: Partial<FiltrosEmpleadosNom>) => void; editar: boolean; detalle: boolean;
  abrir: (id: number) => void; nuevo: () => void; importar: () => void; darBaja: (e: EmpleadoNomFila) => void;
}) {
  const [q, setQ] = useState(f.q);
  useEffect(() => { const t = window.setTimeout(() => { if (q.trim() !== f.q) poner({ q: q.trim() }); }, 280); return () => window.clearTimeout(t); }, [q, f.q, poner]);
  const { datos: l, error } = useConsulta(claveEmpleados(f), () => empleados(f), { mantener: true });
  const { datos: est } = useConsulta(CLAVE_ESTRUCTURA, estructura);
  const quitar = async (e: EmpleadoNomFila) => {
    const ok = await confirmar({ title: `¿Eliminar a ${e.nombre}?`, icon: 'warning', confirmButtonText: 'Eliminar empleado',
      text: 'Úsalo solo si se registró por error. Si dejó de trabajar, dale de baja: así queda su historial.' });
    if (!ok.isConfirmed) return;
    try { toast('ok', (await eliminarEmpleado(e.id)).mensaje); } catch (x) { toast('error', (x as Error).message); }
  };
  const volver = async (e: EmpleadoNomFila) => {
    try { toast('ok', (await reactivar(e.id)).mensaje); } catch (x) { toast('error', (x as Error).message); }
  };
  const hay = !!(f.q || f.tipo || f.dep);
  return (
    <Lista>
      <BarraLista>
        <Buscador valor={q} onCambiar={setQ} placeholder="Nombre, cédula o código…" etiqueta="Buscar empleado" />
        <Seleccion aria-label="Estado" className={FILTRO} valor={f.estado || TODOS} onCambiar={(v) => poner({ estado: (v === TODOS ? '' : v) as FiltrosEmpleadosNom['estado'] })}
          opciones={[{ valor: 'activo', etiqueta: 'Activos' }, { valor: 'baja', etiqueta: 'Salieron' }, { valor: TODOS, etiqueta: 'Todos' }]} />
        <Seleccion aria-label="Tipo de empleado" className={FILTRO} valor={f.tipo || TODOS} onCambiar={(v) => poner({ tipo: (v === TODOS ? '' : v) as TipoEmpleado | '' })}
          opciones={[{ valor: TODOS, etiqueta: 'Todos los tipos' }, ...TIPOS_EMPLEADO.map(([k, n]) => ({ valor: k, etiqueta: n }))]} />
        <Seleccion aria-label="Departamento" className={FILTRO} valor={f.dep || TODOS} onCambiar={(v) => poner({ dep: v === TODOS ? '' : v })}
          opciones={[{ valor: TODOS, etiqueta: 'Todos los departamentos' }, ...(est?.departamentos ?? []).map((d) => ({ valor: String(d.id), etiqueta: d.nombre }))]} />
        {editar && <>
          <Boton icono="file-spreadsheet" onClick={importar}>Importar</Boton>
          <Boton variante="primary" icono="user-round-plus" onClick={nuevo}>Nuevo empleado</Boton>
        </>}
      </BarraLista>
      {error && !l ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar los empleados" detalle={String(error)} />
        : !l ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : !l.filas.length ? <Vacio icono={hay ? 'search-x' : 'users-round'} titulo={hay ? 'Nadie con ese filtro' : f.estado === 'baja' ? 'Nadie ha salido' : 'Aún no hay empleados'}
            detalle={hay ? 'Cambia la búsqueda o quita los filtros.' : 'Agrega a cada persona que trabaja en el centro, también a los socios que cobran salario.'}
            extra={!hay && editar && f.estado !== 'baja' ? <Boton variante="soft" tamano="sm" icono="user-round-plus" onClick={nuevo}>Nuevo empleado</Boton> : undefined} />
        : <>
          <Tabla etiqueta="Empleados" cols={detalle ? COLS : COLS_SIN} cabeceras={['Empleado', 'Cargo y departamento', 'Tipo', 'Ingreso', ...(detalle ? [{ texto: 'Salario', num: true }] : [])]}>
            {l.filas.map((e) => (
              <Fila key={e.id}>
                {/* M1 (Carlos, 23-dic-2026): el código va en gris junto al nombre, no en una pastilla debajo */}
                <CeldaPrincipal inicio={<span className={INICIALES}>{iniciales(e.nombre)}</span>} nombre={e.nombre} onAbrir={() => abrir(e.id)}
                  junto={<span className="text-xs text-muted-foreground tabular-nums">{e.codigo}</span>}
                  detalle={e.socio || e.medico || e.estado === 'baja' ? <span className="flex flex-wrap gap-2">
                    {e.socio && <Insignia>Socio</Insignia>}
                    {e.medico && <Insignia icono="stethoscope">Médico<span className="sr-only"> (enlazado con su ficha de médico)</span></Insignia>}
                    {e.estado === 'baja' && <Insignia tono="peligro">Salió el {dia(e.salida!)}</Insignia>}</span> : undefined} />
                <Celda etiqueta="Cargo y departamento"><b className="font-semibold">{e.cargo || 'Sin cargo'}</b>{e.departamento && <small>{e.departamento}</small>}</Celda>
                <Celda etiqueta="Tipo">{nombreDe(TIPOS_EMPLEADO, e.tipo)}</Celda>
                <Celda etiqueta="Ingreso"><span className="tabular-nums">{dia(e.ingreso)}</span></Celda>
                {detalle && <Celda etiqueta="Salario" num>{e.salario === null ? <Insignia tono="aviso">Sin salario</Insignia> : <b className="tabular-nums">{money(e.salario)}</b>}</Celda>}
                <CeldaAcciones>
                  <BotonIcono icono="id-card" etiqueta={`Ficha de ${e.nombre}`} onClick={() => abrir(e.id)} />
                  {editar && <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => abrirMenu(x.currentTarget, [
                    e.estado === 'activo' ? { ico: 'user-x', txt: e.tipo === 'honorarios' ? 'Dar de baja' : 'Registrar salida', fn: () => darBaja(e) } : { ico: 'user-check', txt: 'Reingresar', fn: () => void volver(e) },
                    { ico: 'trash-2', txt: 'Eliminar (registro por error)', danger: true, fn: () => void quitar(e) },
                  ])} />}
                </CeldaAcciones>
              </Fila>))}
          </Tabla>
          {l.total > l.porPagina && <Paginacion pagina={f.p} paginas={Math.ceil(l.total / l.porPagina)} total={l.total} desde={(f.p - 1) * l.porPagina + 1}
            hasta={Math.min(f.p * l.porPagina, l.total)} onIr={(p) => poner({ p })} />}
        </>}
    </Lista>
  );
}
