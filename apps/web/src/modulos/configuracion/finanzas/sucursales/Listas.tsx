import type { Sucursal, TipoVendedor, Vendedor } from '@ecovita/shared';
import { BotonIcono, Icono, confirmar, nf } from '@/kit';

/** Listas de Sucursales y vendedores (fac-1): mismas filas del kit que Secuencias, con «Acciones» a la derecha. */
type Acc = (id: number, a: 'alternar' | 'eliminar') => void;

const vacio = (icono: string, t: string, s: string) => (
  <div className="ck-empty"><div className="ck-empty__ico"><Icono n={icono} /></div><div className="ck-empty__t">{t}</div><div className="ck-empty__s">{s}</div></div>);

async function borrar(nombre: string, accion: Acc, id: number) {
  if ((await confirmar({ title: `¿Eliminar ${nombre}?`, text: 'Solo se puede porque nunca se usó en una factura.', icon: 'warning', confirmButtonText: 'Eliminar' })).isConfirmed) accion(id, 'eliminar');
}

function Acciones({ activo, usado, bloqueado = false, nombre, id, editar, accion }: { activo: boolean; usado: number; bloqueado?: boolean; nombre: string; id: number; editar: () => void; accion: Acc }) {
  return (
    <div className="ck-fila__acts">
      <BotonIcono icono={activo ? 'pause' : 'play'} etiqueta={activo ? 'Desactivar' : 'Activar'} disabled={bloqueado} onClick={() => accion(id, 'alternar')} />
      <BotonIcono icono="pencil" etiqueta="Editar" onClick={editar} />
      <BotonIcono icono="trash-2" etiqueta="Eliminar" tono="danger" disabled={bloqueado || usado > 0} onClick={() => void borrar(nombre, accion, id)} />
    </div>);
}

const estado = (activo: boolean) => <span className={`ck-tag${activo ? ' ck-tag--ok' : ''}`}>{activo ? 'Activa' : 'Inactiva'}</span>;

export function ListaSucursales({ lista, editar, accion }: { lista: Sucursal[]; editar: (x: Sucursal) => void; accion: Acc }) {
  if (!lista.length) return vacio('building-2', 'Sin sucursales', 'Agrega la sucursal principal: es donde se emiten las facturas.');
  return (
    <div className="ck-filas-cont"><div className="ck-filas is-sinchk cfg-suc-filas" role="table" aria-label="Sucursales">
      <div className="ck-fila is-cab" role="row"><span role="columnheader">Sucursal</span><span role="columnheader">Contacto</span><span role="columnheader">Almacén · Centro de costo</span>
        <span role="columnheader">Facturas</span><span role="columnheader">Estado</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
      {lista.map((x, i) => (
        <div key={x.id} role="row" className={`ck-fila${x.activo ? '' : ' is-off'}`} style={{ ['--i' as string]: Math.min(i, 12) }}>
          <div className="ck-fila__main ck-rec"><span className="ck-rec__ico"><Icono n={x.principal ? 'star' : 'building-2'} /></span>
            <div className="ck-rec__t"><b className="ck-rec__name">{x.nombre}</b><span className="ck-rec__sub">{x.principal ? 'Principal' : x.codigo || 'Sucursal'}{x.direccion ? ` · ${x.direccion}` : ''}</span></div></div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Contacto</span><b>{x.telefono || '—'}</b><small>{x.correo || 'Sin correo'}</small></div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Almacén</span><b>{x.almacen || 'Almacén central'}</b><small>{x.centro_costo || 'Sin centro de costo'}</small></div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Facturas</span><b>{nf(x.facturas)}</b></div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Estado</span>{estado(x.activo)}</div>
          <Acciones activo={x.activo} usado={x.facturas} bloqueado={x.principal} nombre={`la sucursal ${x.nombre}`} id={x.id} editar={() => editar(x)} accion={accion} />
        </div>))}
    </div></div>);
}

export function ListaVendedores({ lista, editar, accion }: { lista: Vendedor[]; editar: (x: Vendedor) => void; accion: Acc }) {
  if (!lista.length) return vacio('user-check', 'Sin vendedores todavía', 'Quien facture se registra solo como «Cajero»; aquí puedes agregar otros o cambiarles el tipo.');
  return (
    <div className="ck-filas-cont"><div className="ck-filas is-sinchk cfg-ven-filas" role="table" aria-label="Vendedores">
      <div className="ck-fila is-cab" role="row"><span role="columnheader">Vendedor</span><span role="columnheader">Tipo</span><span role="columnheader">Sucursal</span>
        <span role="columnheader">Facturas</span><span role="columnheader">Estado</span><span role="columnheader" className="ck-fila__acts">Acciones</span></div>
      {lista.map((x, i) => (
        <div key={x.id} role="row" className={`ck-fila${x.activo ? '' : ' is-off'}`} style={{ ['--i' as string]: Math.min(i, 12) }}>
          <div className="ck-fila__main ck-rec"><span className="ck-rec__ico"><Icono n={x.usuario_id ? 'user-check' : 'user-round'} /></span>
            <div className="ck-rec__t"><b className="ck-rec__name">{x.nombre}</b><span className="ck-rec__sub">{x.usuario_id ? `Usuario: ${x.usuario}` : 'Sin acceso al CRM'}</span></div></div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Tipo</span><b>{x.tipo || 'Sin tipo'}</b></div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Sucursal</span><b>{x.sucursal || 'La principal'}</b></div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Facturas</span><b>{nf(x.facturas)}</b></div>
          <div className="ck-fila__t"><span className="ck-fila__lbl">Estado</span><span className={`ck-tag${x.activo ? ' ck-tag--ok' : ''}`}>{x.activo ? 'Activo' : 'Inactivo'}</span></div>
          <Acciones activo={x.activo} usado={x.facturas} nombre={`a ${x.nombre}`} id={x.id} editar={() => editar(x)} accion={accion} />
        </div>))}
    </div></div>);
}

export function TiposVendedor({ lista, editar, accion }: { lista: TipoVendedor[]; editar: (x: TipoVendedor) => void; accion: Acc }) {
  if (!lista.length) return vacio('tags', 'Sin tipos', 'Agrega los tipos que usa la clínica: Cajero, Recepción, Médico, Promotor…');
  return (
    <ul className="cfg-tipos-ven">{lista.map((t) => (
      <li key={t.id} className={t.activo ? 'is-on' : ''}>
        <span><b>{t.nombre}</b><small>{t.vendedores ? `${nf(t.vendedores)} vendedor${t.vendedores === 1 ? '' : 'es'}` : 'Sin vendedores'}</small></span>
        <Acciones activo={t.activo} usado={t.vendedores} nombre={`el tipo ${t.nombre}`} id={t.id} editar={() => editar(t)} accion={accion} />
      </li>))}</ul>);
}
