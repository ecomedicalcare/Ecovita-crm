import { useState, type ReactNode } from 'react';
import { Boton, BotonIcono, Celda, Tabla, Icono, Vacio, confirmar, money, nf, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { CLAVE_ESTRUCTURA, eliminarEstructura, estructura } from './api';
import { TITULO } from './clases';
import { ModalEstructura, type Pedido, type TipoEstructura } from './ModalEstructura';

/**
 * Pestaña Estructura (nom-1): departamentos, cargos con su escala salarial y centros de costo, cada uno con cuántos
 * empleados activos lo usan. No se elimina lo que está en uso.
 */
function Bloque({ titulo, icono, tipo, editar, nuevo, children }: { titulo: string; icono: string; tipo: TipoEstructura; editar: boolean; nuevo: (t: TipoEstructura) => void; children: ReactNode }) {
  return (
    <section className="ck-card ck-lista" aria-label={titulo}>
      <div className="ck-lista__tools"><h2 className={TITULO}><Icono n={icono} /> {titulo}</h2>
        {editar && <Boton tamano="sm" icono="plus" className="ml-auto" onClick={() => nuevo(tipo)}>Agregar</Boton>}</div>
      {children}
    </section>
  );
}

export function Estructura({ editar }: { editar: boolean }) {
  const { datos: d, error } = useConsulta(CLAVE_ESTRUCTURA, estructura);
  const [p, setP] = useState<Pedido>(null);
  if (error && !d) return <Vacio error icono="wifi-off" titulo="No se pudo cargar la estructura" detalle={String(error)} />;
  if (!d) return <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>;
  const quitar = async (tipo: TipoEstructura, id: number, nombre: string) => {
    if (!(await confirmar({ title: `¿Eliminar «${nombre}»?`, icon: 'warning', confirmButtonText: 'Eliminar' })).isConfirmed) return;
    try { toast('ok', (await eliminarEstructura(tipo, id)).mensaje); } catch (e) { toast('error', (e as Error).message); }
  };
  const A = editar ? ' 5.5rem' : '';
  const acciones = (tipo: TipoEstructura, id: number, nombre: string) => (editar ? (
    <div className="ck-fila__acts" role="cell">
      <BotonIcono icono="pencil" etiqueta={`Editar ${nombre}`} onClick={() => setP({ tipo, id })} />
      <BotonIcono icono="trash-2" etiqueta={`Eliminar ${nombre}`} onClick={() => void quitar(tipo, id, nombre)} /></div>) : null);
  const nuevo = (tipo: TipoEstructura) => setP({ tipo });
  const vacio = (t: string) => <Vacio icono="folder-plus" titulo={`Sin ${t} todavía`} />;
  const depNombre = (id: number | null) => d.departamentos.find((x) => x.id === id)?.nombre ?? 'Sin departamento';
  return (
    <section className="ck-apilado">
      <Bloque titulo="Departamentos" icono="folder-tree" tipo="departamento" editar={editar} nuevo={nuevo}>
        {d.departamentos.length ? <Tabla etiqueta="Departamentos" cols={`minmax(12rem, 2fr) minmax(7rem, 1fr)${A}`} cabeceras={['Departamento', { texto: 'Empleados', num: true }]} acciones={editar}>
          {d.departamentos.map((x) => <div key={x.id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{x.nombre}</b></div>
            <Celda etiqueta="Empleados" num><span className="tabular-nums">{nf(x.empleados)}</span></Celda>{acciones('departamento', x.id, x.nombre)}</div>)}
        </Tabla> : vacio('departamentos')}
      </Bloque>
      <Bloque titulo="Cargos y escala salarial" icono="briefcase-business" tipo="cargo" editar={editar} nuevo={nuevo}>
        {d.cargos.length ? <Tabla etiqueta="Cargos" cols={`minmax(12rem, 1.6fr) minmax(10rem, 1.2fr) minmax(12rem, 1.6fr) minmax(7rem, .7fr)${A}`}
          cabeceras={['Cargo', 'Departamento', 'Escala', 'Empleados']} acciones={editar}>
          {d.cargos.map((x) => <div key={x.id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b>{x.nombre}</b></div>
            <Celda etiqueta="Departamento">{depNombre(x.departamento_id)}</Celda>
            <Celda etiqueta="Escala">{x.niveles.length ? <span className="tabular-nums">{x.niveles.length} {x.niveles.length === 1 ? 'nivel' : 'niveles'}:{' '}
              {money(Math.min(...x.niveles.map((n) => n.minimo)))} a {money(Math.max(...x.niveles.map((n) => n.maximo)))}</span> : 'Sin escala'}</Celda>
            <Celda etiqueta="Empleados" num><span className="tabular-nums">{nf(x.empleados)}</span></Celda>{acciones('cargo', x.id, x.nombre)}</div>)}
        </Tabla> : vacio('cargos')}
      </Bloque>
      <Bloque titulo="Centros de costo" icono="target" tipo="centro" editar={editar} nuevo={nuevo}>
        {d.centros.length ? <Tabla etiqueta="Centros de costo" cols={`minmax(6rem, .7fr) minmax(12rem, 2fr) minmax(7rem, 1fr)${A}`} cabeceras={['Código', 'Centro de costo', 'Empleados']} acciones={editar}>
          {d.centros.map((x) => <div key={x.id} role="row" className="ck-fila">
            <div className="ck-fila__main ck-fila__t" role="cell"><b className="ck-code">{x.codigo}</b></div>
            <Celda etiqueta="Centro de costo">{x.nombre}</Celda>
            <Celda etiqueta="Empleados" num><span className="tabular-nums">{nf(x.empleados)}</span></Celda>{acciones('centro', x.id, x.nombre)}</div>)}
        </Tabla> : vacio('centros de costo')}
      </Bloque>
      <ModalEstructura p={p} est={d} onCerrar={() => setP(null)} />
    </section>
  );
}
