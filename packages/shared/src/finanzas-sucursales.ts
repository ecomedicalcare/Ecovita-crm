/**
 * fac-1 (docs/plan-facturacion-sucursales.md): sucursales donde se factura, tipos de vendedor (catálogo editable) y
 * vendedores. Una sola secuencia NCF para toda la empresa: la sucursal no cambia el comprobante.
 */
export interface Sucursal {
  id: number; codigo: string; nombre: string; direccion: string; telefono: string; correo: string;
  almacen_id: number | null; almacen: string; centro_costo_id: number | null; centro_costo: string;
  principal: boolean; activo: boolean; facturas: number;
}
export interface TipoVendedor { id: number; nombre: string; activo: boolean; vendedores: number }
export interface Vendedor {
  id: number; usuario_id: number | null; usuario: string; nombre: string; tipo_id: number | null; tipo: string;
  sucursal_id: number | null; sucursal: string; activo: boolean; facturas: number;
}
/** Lo que necesita la pantalla de Configuraciones › Finanzas › Sucursales y vendedores. */
export interface DatosSucursales {
  sucursales: Sucursal[]; tipos: TipoVendedor[]; vendedores: Vendedor[];
  usuarios: { id: number; nombre: string }[]; almacenes: { id: number; nombre: string }[]; centros: { id: number; nombre: string }[];
}
/** Opciones al facturar (Ventas, POS y Agenda): solo lo activo, con lo que toca por defecto a quien emite. */
export interface OpcionesVenta {
  sucursales: { id: number; nombre: string; principal: boolean }[];
  vendedores: { id: number; nombre: string; tipo: string; sucursal_id: number | null }[];
  vendedor_id: number | null; sucursal_id: number | null;
}
