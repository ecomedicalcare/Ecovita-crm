import type { ReactNode } from 'react';
import type { Sucursal, TipoVendedor, Vendedor } from '@ecovita/shared';
import { BotonIcono, Celda, CeldaAcciones, CeldaPrincipal, Fila, Icono, Tabla, Vacio, confirmar, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { ICONO_FILA, ITEM, ITEM_TEXTO } from '../../clases';

/** Listas de Sucursales y vendedores (fac-1): la tabla del kit, con «Acciones» a la derecha. */
type Acc = (id: number, a: 'alternar' | 'eliminar') => void;

async function borrar(nombre: string, accion: Acc, id: number) {
  if ((await confirmar({ title: `¿Eliminar ${nombre}?`, text: 'Solo se puede porque nunca se usó en una factura.', icon: 'warning', confirmButtonText: 'Eliminar' })).isConfirmed) accion(id, 'eliminar');
}

function Botones({ activo, usado, bloqueado = false, nombre, id, editar, accion }: { activo: boolean; usado: number; bloqueado?: boolean; nombre: string; id: number; editar: () => void; accion: Acc }) {
  return <>
    <BotonIcono icono={activo ? 'pause' : 'play'} etiqueta={activo ? 'Desactivar' : 'Activar'} disabled={bloqueado} onClick={() => accion(id, 'alternar')} />
    <BotonIcono icono="pencil" etiqueta="Editar" onClick={editar} />
    <BotonIcono icono="trash-2" etiqueta="Eliminar" tono="danger" disabled={bloqueado || usado > 0} onClick={() => void borrar(nombre, accion, id)} />
  </>;
}

const estado = (activo: boolean, f = false) => <Insignia tono={activo ? 'ok' : 'neutro'}>{activo ? (f ? 'Activa' : 'Activo') : (f ? 'Inactiva' : 'Inactivo')}</Insignia>;
const dato = (b: ReactNode, s?: ReactNode) => <><b>{b}</b>{s && <small className="text-xs text-muted-foreground">{s}</small>}</>;
const COLS = 'minmax(14rem, 2.2fr) minmax(8rem, 1.1fr) minmax(9rem, 1.2fr) minmax(5rem, .5fr) minmax(6rem, .6fr) 7.5rem';

export function ListaSucursales({ lista, editar, accion }: { lista: Sucursal[]; editar: (x: Sucursal) => void; accion: Acc }) {
  if (!lista.length) return <Vacio icono="building-2" titulo="Sin sucursales" detalle="Agrega la sucursal principal: es donde se emiten las facturas." />;
  return (
    <Tabla etiqueta="Sucursales" cols={COLS} cabeceras={['Sucursal', 'Contacto', 'Almacén · Centro de costo', { texto: 'Facturas', num: true }, 'Estado']}>
      {lista.map((x) => (
        <Fila key={x.id} clase={cn(!x.activo && 'opacity-60')}>
          <CeldaPrincipal inicio={<span className={ICONO_FILA}><Icono n={x.principal ? 'star' : 'building-2'} /></span>} nombre={x.nombre}
            detalle={`${x.principal ? 'Principal' : x.codigo || 'Sucursal'}${x.direccion ? ` · ${x.direccion}` : ''}`} />
          <Celda etiqueta="Contacto">{dato(x.telefono || '—', x.correo || 'Sin correo')}</Celda>
          <Celda etiqueta="Almacén">{dato(x.almacen || 'Almacén central', x.centro_costo || 'Sin centro de costo')}</Celda>
          <Celda etiqueta="Facturas" num><b>{nf(x.facturas)}</b></Celda>
          <Celda etiqueta="Estado">{estado(x.activo, true)}</Celda>
          <CeldaAcciones><Botones activo={x.activo} usado={x.facturas} bloqueado={x.principal} nombre={`la sucursal ${x.nombre}`} id={x.id} editar={() => editar(x)} accion={accion} /></CeldaAcciones>
        </Fila>))}
    </Tabla>);
}

export function ListaVendedores({ lista, editar, accion }: { lista: Vendedor[]; editar: (x: Vendedor) => void; accion: Acc }) {
  if (!lista.length) return <Vacio icono="user-check" titulo="Sin vendedores todavía" detalle="Quien facture se registra solo como «Cajero»; aquí puedes agregar otros o cambiarles el tipo." />;
  return (
    <Tabla etiqueta="Vendedores" cols={COLS} cabeceras={['Vendedor', 'Tipo', 'Sucursal', { texto: 'Facturas', num: true }, 'Estado']}>
      {lista.map((x) => (
        <Fila key={x.id} clase={cn(!x.activo && 'opacity-60')}>
          <CeldaPrincipal inicio={<span className={ICONO_FILA}><Icono n={x.usuario_id ? 'user-check' : 'user-round'} /></span>} nombre={x.nombre}
            detalle={x.usuario_id ? `Usuario: ${x.usuario}` : 'Sin acceso'} />
          <Celda etiqueta="Tipo"><b>{x.tipo || 'Sin tipo'}</b></Celda>
          <Celda etiqueta="Sucursal"><b>{x.sucursal || 'La principal'}</b></Celda>
          <Celda etiqueta="Facturas" num><b>{nf(x.facturas)}</b></Celda>
          <Celda etiqueta="Estado">{estado(x.activo)}</Celda>
          <CeldaAcciones><Botones activo={x.activo} usado={x.facturas} nombre={`a ${x.nombre}`} id={x.id} editar={() => editar(x)} accion={accion} /></CeldaAcciones>
        </Fila>))}
    </Tabla>);
}

export function TiposVendedor({ lista, editar, accion }: { lista: TipoVendedor[]; editar: (x: TipoVendedor) => void; accion: Acc }) {
  if (!lista.length) return <Vacio icono="tags" titulo="Sin tipos" detalle="Agrega los tipos que usa la clínica: Cajero, Recepción, Médico, Promotor…" />;
  return (
    <ul className="m-0 grid list-none grid-cols-cfg-tipos gap-2 p-0">{lista.map((t) => (
      <li key={t.id} className={cn(ITEM, !t.activo && 'opacity-60')}>
        <span className={ITEM_TEXTO}><b>{t.nombre}</b><small>{t.vendedores ? `${nf(t.vendedores)} vendedor${t.vendedores === 1 ? '' : 'es'}` : 'Sin vendedores'}</small></span>
        <span className="flex flex-none gap-1"><Botones activo={t.activo} usado={t.vendedores} nombre={`el tipo ${t.nombre}`} id={t.id} editar={() => editar(t)} accion={accion} /></span>
      </li>))}</ul>);
}
