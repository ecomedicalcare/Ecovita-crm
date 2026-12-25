import { useEffect } from 'react';
import type { OpcionesVenta } from '@ecovita/shared';
import { api } from '@/lib/api';
import { useConsulta } from '@/lib/consulta';
import { Seleccion } from '@/kit';

/**
 * fac-1: vendedor (con su tipo) y sucursal de la factura, la misma pieza en Ventas, POS y el cobro de la Agenda. Por
 * defecto, quien emite y su sucursal (o la principal); se puede cambiar. «0» = quien emite (si todavía no es vendedor,
 * se registra solo al emitir). Los vendedores y sucursales se administran en Configuraciones › Finanzas.
 */
export interface ValVendedor { vendedor_id: number; sucursal_id: number }
export const CLAVE_OPC_VENTA = '/api/ventas/opciones_venta';
const pedir = () => api<OpcionesVenta>(CLAVE_OPC_VENTA, { cache: 'no-store' });

export function useOpcionesVenta(activa = true) { return useConsulta(CLAVE_OPC_VENTA, pedir, { activa }).datos; }

/** Pone los valores por defecto la primera vez que llegan las opciones (sin pisar lo ya elegido). */
export function usePorDefecto(o: OpcionesVenta | undefined, v: ValVendedor, poner: (v: ValVendedor) => void) {
  useEffect(() => {
    if (!o || (v.vendedor_id && v.sucursal_id)) return;
    poner({ vendedor_id: v.vendedor_id || o.vendedor_id || 0, sucursal_id: v.sucursal_id || o.sucursal_id || 0 });
  }, [o, v.vendedor_id, v.sucursal_id]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Nombre del vendedor y de la sucursal elegidos (para la vista previa). */
export function nombresVendedor(o: OpcionesVenta | undefined, v: ValVendedor) {
  const ve = o?.vendedores.find((x) => x.id === v.vendedor_id);
  return { vendedor: ve?.nombre ?? '', vendedor_tipo: ve?.tipo ?? '', sucursal: o?.sucursales.find((x) => x.id === v.sucursal_id)?.nombre ?? '' };
}

export function CamposVendedor({ o, valor, onCambiar, ids = 'vt', compacto = false }: { o: OpcionesVenta | undefined; valor: ValVendedor; onCambiar: (v: ValVendedor) => void; ids?: string; compacto?: boolean }) {
  usePorDefecto(o, valor, onCambiar);
  const elegir = (vendedor_id: number) => {
    // Al cambiar de vendedor, su sucursal pasa a ser la de la factura (si tiene una y sigue activa)
    const suc = o?.vendedores.find((x) => x.id === vendedor_id)?.sucursal_id;
    onCambiar({ vendedor_id, sucursal_id: suc && o?.sucursales.some((s) => s.id === suc) ? suc : valor.sucursal_id });
  };
  const vendedores = [...(!o?.vendedor_id ? [{ valor: '0', etiqueta: compacto ? 'Vendedor: yo' : 'Yo (quien emite)' }] : []),
    ...(o?.vendedores ?? []).map((x) => ({ valor: String(x.id), etiqueta: `${compacto ? 'Vendedor: ' : ''}${x.nombre}${x.tipo ? ` · ${x.tipo}` : ''}` }))];
  const sucursales = o?.sucursales.length ? o.sucursales.map((x) => ({ valor: String(x.id), etiqueta: x.nombre })) : [{ valor: '0', etiqueta: 'Principal' }];
  const vend = <Seleccion id={`${ids}-vendedor`} etiqueta={compacto ? undefined : 'Vendedor'} aria-label={compacto ? 'Vendedor' : undefined} className={compacto ? 'min-w-0 flex-1 basis-40' : undefined}
    valor={String(valor.vendedor_id)} deshabilitada={!o} opciones={vendedores} onCambiar={(v) => elegir(Number(v))} />;
  const suc = <Seleccion id={`${ids}-sucursal`} etiqueta={compacto ? undefined : 'Sucursal'} aria-label={compacto ? 'Sucursal' : undefined} className={compacto ? 'min-w-0 flex-1 basis-40' : undefined}
    valor={String(valor.sucursal_id)} deshabilitada={!o || o.sucursales.length < 2} opciones={sucursales} onCambiar={(v) => onCambiar({ ...valor, sucursal_id: Number(v) })} />;
  // En el POS: solo lo que se puede elegir (una sola sucursal o un solo vendedor no ocupan lugar)
  if (compacto) return <>{(o?.vendedores.length ?? 0) > 1 && vend}{(o?.sucursales.length ?? 0) > 1 && suc}</>;
  return <>{vend}{suc}</>;
}
