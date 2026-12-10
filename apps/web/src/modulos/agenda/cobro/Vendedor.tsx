import type { OpcionesVenta } from '@ecovita/shared';
import { Seleccion } from '@/components/ecognia/Campos';
import { usePorDefecto, type ValVendedor } from '../../ventas/doc/Vendedor';

/**
 * fac-1 · Vendedor y sucursal de la factura que nace al cobrar la cita, con las listas del kit. Misma lógica que
 * `CamposVendedor` de Ventas: por defecto quien cobra y su sucursal; «0» = quien emite.
 */
export function VendedorCobro({
  o,
  valor,
  onCambiar,
}: {
  o: OpcionesVenta | undefined;
  valor: ValVendedor;
  onCambiar: (v: ValVendedor) => void;
}) {
  usePorDefecto(o, valor, onCambiar);
  const elegir = (vendedor_id: number) => {
    // Al cambiar de vendedor, su sucursal pasa a ser la de la factura (si tiene una y sigue activa)
    const suc = o?.vendedores.find((x) => x.id === vendedor_id)?.sucursal_id;
    onCambiar({ vendedor_id, sucursal_id: suc && o?.sucursales.some((s) => s.id === suc) ? suc : valor.sucursal_id });
  };
  const vendedores = [
    ...(o?.vendedor_id ? [] : [{ valor: '0', etiqueta: 'Yo (quien emite)' }]),
    ...(o?.vendedores ?? []).map((x) => ({
      valor: String(x.id),
      etiqueta: `${x.nombre}${x.tipo ? ` · ${x.tipo}` : ''}`,
    })),
  ];
  const sucursales = o?.sucursales.length
    ? o.sucursales.map((x) => ({ valor: String(x.id), etiqueta: x.nombre }))
    : [{ valor: '0', etiqueta: 'Principal' }];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Seleccion
        etiqueta="Vendedor"
        opciones={vendedores}
        valor={String(valor.vendedor_id)}
        deshabilitada={!o}
        onCambiar={(v) => elegir(Number(v))}
      />
      <Seleccion
        etiqueta="Sucursal"
        opciones={sucursales}
        valor={String(valor.sucursal_id)}
        deshabilitada={!o || o.sucursales.length < 2}
        onCambiar={(v) => onCambiar({ ...valor, sucursal_id: Number(v) })}
      />
    </div>
  );
}
