import { useEffect, useState } from 'react';
import { TIPOS_EMPLEADO, nombreDe, type EmpleadoNomFila, type FiltrosEmpleadosNom, type TipoEmpleado } from '@ecovita/shared';
import { Boton, BotonIcono, Celda, Tabla, Icono, Paginacion, Vacio, abrirMenu, confirmar, iniciales, money, toast } from '@/kit';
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
    const ok = await confirmar({ title: `¿Eliminar a ${e.nombre}?`, icon: 'warning', confirmButtonText: 'Eliminar',
      text: 'Úsalo solo si se registró por error. Si dejó de trabajar, dale de baja: así queda su historial.' });
    if (!ok.isConfirmed) return;
    try { toast('ok', (await eliminarEmpleado(e.id)).mensaje); } catch (x) { toast('error', (x as Error).message); }
  };
  const volver = async (e: EmpleadoNomFila) => {
    try { toast('ok', (await reactivar(e.id)).mensaje); } catch (x) { toast('error', (x as Error).message); }
  };
  const hay = !!(f.q || f.tipo || f.dep);
  return (
    <section className="ck-card ck-lista">
      <div className="ck-lista__tools" role="search">
        <label className="ck-search min-w-0 flex-1 basis-56"><Icono n="search" />
          <input type="search" className="ck-input" placeholder="Nombre, cédula o código…" value={q} onChange={(x) => setQ(x.target.value)}
            aria-label="Buscar empleado" autoComplete="off" /></label>
        <select className="ck-select min-w-0 max-xs:w-full" aria-label="Estado" value={f.estado} onChange={(x) => poner({ estado: x.target.value as FiltrosEmpleadosNom['estado'] })}>
          <option value="activo">Activos</option><option value="baja">Salieron</option><option value="">Todos</option></select>
        <select className="ck-select min-w-0 max-xs:w-full" aria-label="Tipo de empleado" value={f.tipo} onChange={(x) => poner({ tipo: x.target.value as TipoEmpleado | '' })}>
          <option value="">Todos los tipos</option>{TIPOS_EMPLEADO.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select>
        <select className="ck-select min-w-0 max-xs:w-full" aria-label="Departamento" value={f.dep} onChange={(x) => poner({ dep: x.target.value })}>
          <option value="">Todos los departamentos</option>{est?.departamentos.map((d) => <option key={d.id} value={d.id}>{d.nombre}</option>)}</select>
        {editar && <>
          <Boton icono="file-spreadsheet" onClick={importar}>Importar</Boton>
          <Boton variante="primary" icono="user-round-plus" onClick={nuevo}>Nuevo empleado</Boton>
        </>}
      </div>
      {error && !l ? <Vacio error icono="wifi-off" titulo="No se pudieron cargar los empleados" detalle={String(error)} />
        : !l ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : !l.filas.length ? <Vacio icono={hay ? 'search-x' : 'users-round'} titulo={hay ? 'Nadie con ese filtro' : f.estado === 'baja' ? 'Nadie ha salido' : 'Aún no hay empleados'}
            detalle={hay ? 'Cambia la búsqueda o quita los filtros.' : 'Agrega a cada persona que trabaja en el centro, también a los socios que cobran salario.'}
            extra={!hay && editar && f.estado !== 'baja' ? <Boton variante="primary" tamano="sm" icono="user-round-plus" onClick={nuevo}>Nuevo empleado</Boton> : undefined} />
        : <>
          <Tabla etiqueta="Empleados" cols={detalle ? COLS : COLS_SIN} cabeceras={['Empleado', 'Cargo y departamento', 'Tipo', 'Ingreso', ...(detalle ? [{ texto: 'Salario', num: true }] : [])]}>
            {l.filas.map((e) => (
              <div key={e.id} role="row" className="ck-fila">
                <div className="ck-fila__main ck-rec" role="cell"><span className={INICIALES}>{iniciales(e.nombre)}</span>
                  <div className="ck-rec__t"><button type="button" className="ck-rec__name ck-link text-left" onClick={() => abrir(e.id)}>{e.nombre}</button>
                    <span className="ck-rec__sub"><span className="ck-code">{e.codigo}</span>
                      {e.socio && <span className="ck-tag">Socio</span>}
                      {e.medico && <span className="ck-tag"><Icono n="stethoscope" /> Médico<span className="sr-only"> (enlazado con su ficha de médico)</span></span>}
                      {e.estado === 'baja' && <span className="ck-tag ck-tag--danger">Salió el {dia(e.salida!)}</span>}</span></div></div>
                <Celda etiqueta="Cargo y departamento"><b className="font-semibold">{e.cargo || 'Sin cargo'}</b>{e.departamento && <small>{e.departamento}</small>}</Celda>
                <Celda etiqueta="Tipo">{nombreDe(TIPOS_EMPLEADO, e.tipo)}</Celda>
                <Celda etiqueta="Ingreso"><span className="tabular-nums">{dia(e.ingreso)}</span></Celda>
                {detalle && <Celda etiqueta="Salario" num>{e.salario === null ? <span className="ck-tag ck-tag--warn">Sin salario</span> : <b className="tabular-nums">{money(e.salario)}</b>}</Celda>}
                <div className="ck-fila__acts" role="cell">
                  <BotonIcono icono="id-card" etiqueta={`Ficha de ${e.nombre}`} onClick={() => abrir(e.id)} />
                  {editar && <BotonIcono icono="ellipsis-vertical" etiqueta="Más acciones" onClick={(x) => abrirMenu(x.currentTarget, [
                    e.estado === 'activo' ? { ico: 'user-x', txt: e.tipo === 'honorarios' ? 'Dar de baja' : 'Registrar salida', fn: () => darBaja(e) } : { ico: 'user-check', txt: 'Reingresar', fn: () => void volver(e) },
                    { ico: 'trash-2', txt: 'Eliminar (registro por error)', danger: true, fn: () => void quitar(e) },
                  ])} />}
                </div>
              </div>))}
          </Tabla>
          {l.total > l.porPagina && <Paginacion pagina={f.p} paginas={Math.ceil(l.total / l.porPagina)} total={l.total} desde={(f.p - 1) * l.porPagina + 1}
            hasta={Math.min(f.p * l.porPagina, l.total)} onIr={(p) => poner({ p })} />}
        </>}
    </section>
  );
}
