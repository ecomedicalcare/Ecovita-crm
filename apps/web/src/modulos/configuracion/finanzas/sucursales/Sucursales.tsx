import { useState } from 'react';
import type { Sucursal, TipoVendedor, Vendedor } from '@ecovita/shared';
import { Boton, Cargando, Icono, Interruptor, nf, toast } from '@/kit';
import { invalidar, useConsulta } from '@/lib/consulta';
import { Tarjeta } from '../../empresa/piezas';
import { MarcoSeccion, useSeccion } from '../../secciones/useSeccion';
import * as api from '../../api';
import { ListaSucursales, ListaVendedores, TiposVendedor } from './Listas';
import { FormSucursal, FormTipo, FormVendedor } from './Formularios';
import { CELDA, CELDA_PRINCIPAL, LOGO_CELDA, VISTAZO } from '../../clases';

/**
 * Configuraciones › Finanzas › Sucursales y vendedores (fac-1, docs/plan-facturacion-sucursales.md): dónde se factura,
 * quién vende y de qué tipo. Una sola secuencia NCF para toda la empresa (decisión de Carlos): la sucursal no cambia el NCF.
 * Cada factura guarda su vendedor y su sucursal; el vendedor se enlazará con el empleado de Nómina cuando exista.
 */
export function Sucursales() {
  const s = useSeccion('sucursales');
  const { datos: d, recargar: recargarD } = useConsulta(api.CLAVE_SUCURSALES, api.sucursales, { mantener: true });
  const recargar = () => { recargarD(); invalidar('/api/ventas/opciones_venta'); };
  const [suc, setSuc] = useState<Partial<Sucursal> | null>(null), [tipo, setTipo] = useState<Partial<TipoVendedor> | null>(null), [ven, setVen] = useState<Partial<Vendedor> | null>(null);
  const accion = async (que: 'sucursal' | 'tipo' | 'vendedor', id: number, a: 'alternar' | 'eliminar') => {
    try { toast('ok', (await api.accionSuc(que, id, a)).mensaje); recargar(); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <MarcoSeccion s={s} titulo="Sucursales y vendedores">{() => {
      if (!d) return <Cargando />;
      const act = d.sucursales.filter((x) => x.activo), vact = d.vendedores.filter((x) => x.activo);
      return <>
        <section className={VISTAZO} aria-label="De un vistazo">
          <div className={CELDA_PRINCIPAL}><span className={LOGO_CELDA}><Icono n="building-2" /></span><div><small>Sucursales</small><b>{nf(act.length)} activa{act.length === 1 ? '' : 's'}</b>
            <span>Principal: {d.sucursales.find((x) => x.principal)?.nombre ?? '—'}</span></div></div>
          <div className={CELDA}><small>Vendedores</small><b>{nf(vact.length)} activo{vact.length === 1 ? '' : 's'}</b><span>{d.tipos.filter((t) => t.activo).length} tipos de vendedor</span></div>
          <div className={CELDA}><small>Comprobantes</small><b>Una secuencia NCF</b><span>para toda la empresa</span></div>
        </section>
        <Tarjeta id="cfgSuc" icono="building-2" tinte="teal" titulo="Sucursales" desc="Dónde se emite cada factura; sale como «Tienda» en el impreso B01/B02 y filtra los reportes"
          extra={<Boton variante="primary" icono="plus" onClick={() => setSuc({})}>Nueva sucursal</Boton>}>
          <ListaSucursales lista={d.sucursales} editar={setSuc} accion={(id, a) => void accion('sucursal', id, a)} />
        </Tarjeta>
        <Tarjeta id="cfgVen" icono="user-check" tinte="blue" titulo="Vendedores" desc="Quién vende: un usuario con acceso o una persona sin acceso (promotor, vendedor externo). Quien factura sin estar aquí se registra solo como «Cajero»"
          extra={<Boton variante="primary" icono="plus" onClick={() => setVen({})}>Nuevo vendedor</Boton>}>
          <ListaVendedores lista={d.vendedores} editar={setVen} accion={(id, a) => void accion('vendedor', id, a)} />
        </Tarjeta>
        <Tarjeta id="cfgTipoVen" icono="tags" tinte="violet" titulo="Tipos de vendedor" desc="Catálogo editable: se elige en cada vendedor y sale junto a su nombre"
          extra={<Boton icono="plus" onClick={() => setTipo({})}>Nuevo tipo</Boton>}>
          <TiposVendedor lista={d.tipos} editar={setTipo} accion={(id, a) => void accion('tipo', id, a)} />
        </Tarjeta>
        <Tarjeta id="cfgVenAj" icono="settings" tinte="amber" titulo="Al facturar" desc="Por defecto el vendedor es quien emite, con su sucursal o la principal">
          <div className="flex min-w-0 flex-col gap-2">
            <Interruptor etiqueta="Se puede elegir otro vendedor al facturar (Ventas, POS y Agenda)" checked={!!s.b<boolean>('fac_vendedor_cambiar')} onChange={(e) => s.poner('fac_vendedor_cambiar', e.target.checked)} />
            <Interruptor etiqueta="El vendedor sale en la factura impresa" checked={!!s.b<boolean>('fac_vendedor_imprimir')} onChange={(e) => s.poner('fac_vendedor_imprimir', e.target.checked)} />
          </div>
        </Tarjeta>
        <FormSucursal inicial={suc} d={d} onCerrar={() => setSuc(null)} onGuardado={() => { setSuc(null); recargar(); }} />
        <FormVendedor inicial={ven} d={d} onCerrar={() => setVen(null)} onGuardado={() => { setVen(null); recargar(); }} />
        <FormTipo inicial={tipo} onCerrar={() => setTipo(null)} onGuardado={() => { setTipo(null); recargar(); }} />
      </>;
    }}</MarcoSeccion>
  );
}
