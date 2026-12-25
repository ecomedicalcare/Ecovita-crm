import { useNavigate } from 'react-router-dom';
import type { CxP } from '@ecovita/shared';
import { Cargando, Celda, CeldaPrincipal, EstadoCarga, Fila, Lista, Tabla, TarjetasCifra } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { NOTA } from './clases';
import { useConsulta } from '@/lib/consulta';
import * as api from './api';

/**
 * Tesorería › Por pagar (reporte_cxp del CRM: gastos pendientes y saldos de facturas de compra) y › Por cobrar (fin-7c2:
 * saldos de facturas de venta), por antigüedad y por contacto; cada fila abre su estado de cuenta.
 */
const COLS = 'minmax(12rem, 1.6fr) repeat(6, minmax(6.5rem, 1fr))';
const TRAMOS = [['por_vencer', 'Por vencer'], ['d0_30', '0–30 días'], ['d31_60', '31–60'], ['d61_90', '61–90'], ['d90', 'Más de 90']] as const;

function Antiguedad({ clave, pedir, cobrar }: { clave: string; pedir: () => Promise<CxP>; cobrar: boolean }) {
  const { datos: d, error, recargar } = useConsulta(clave, pedir, { mantener: true }), ir = useNavigate();
  if (!d && error) return <EstadoCarga q={{ cargando: false, error, recargar }} titulo="No se pudo cargar la antigüedad" />;
  if (!d) return <Cargando />;
  const quien = cobrar ? 'Cliente' : 'Proveedor', mal = (k: string) => k === 'd61_90' || k === 'd90';
  return (
    <>
      <TarjetasCifra etiqueta="Por antigüedad" cifras={[{ icono: cobrar ? 'hand-coins' : 'hourglass', etiqueta: `Total por ${cobrar ? 'cobrar' : 'pagar'}`, valor: api.dinero(d.total) },
        ...TRAMOS.map(([k, l]) => ({ icono: mal(k) ? 'triangle-alert' : 'calendar-clock', etiqueta: l, valor: api.dinero(d.tramos[k]), alerta: mal(k) && d.tramos[k] > 0,
          grafico: { tipo: 'medidor' as const, valor: d.tramos[k], total: d.total } }))]} />
      <Lista etiqueta={`Por ${quien.toLowerCase()}`}>
        {!d.proveedores.length ? <Vacio icono="circle-check" titulo={`No hay nada por ${cobrar ? 'cobrar' : 'pagar'}`} detalle="Cuando haya saldos pendientes aparecen aquí por antigüedad." />
          : <Tabla etiqueta={`Por ${quien.toLowerCase()}`} cols={COLS} acciones={false} cabeceras={[quien, { texto: 'Total', num: true }, ...TRAMOS.map(([, l]) => ({ texto: l, num: true }))]}>
            {d.proveedores.map((x) => <Fila key={`${x.contacto_id ?? ''}${x.proveedor}`} onAbrir={x.contacto_id ? () => ir(`/contactos/${x.contacto_id}/estado`) : undefined}>
              <CeldaPrincipal nombre={x.proveedor} href={x.contacto_id ? `/contactos/${x.contacto_id}/estado` : undefined}
                detalle={`${x.n} documento${x.n === 1 ? '' : 's'}${x.contacto_id ? ' · estado de cuenta' : ' · no está en Contactos'}`} />
              <Celda etiqueta="Total" num><b>{api.dinero(x.total)}</b></Celda>
              {TRAMOS.map(([k, l]) => <Celda key={k} etiqueta={l} num><span className={cn(x[k] && mal(k) && 'text-destructive-texto')}>{x[k] ? api.dinero(x[k]) : '—'}</span></Celda>)}
            </Fila>)}
          </Tabla>}
      </Lista>
      <p className={NOTA}>Corte: {d.corte}. Se cuenta desde el vencimiento (o la fecha si no tiene). {cobrar ? 'Los cobros se registran en la factura (Ventas) o en la Caja.'
        : 'Los gastos se pagan editándolos y marcándolos «Pagado»; las facturas de proveedor, en Compras › Registrar pago.'}</p>
    </>
  );
}

export const CuentasPorPagar = () => <Antiguedad clave="/api/tesoreria/cxp" pedir={api.cxp} cobrar={false} />;
export const CuentasPorCobrar = () => <Antiguedad clave="/api/tesoreria/cxc" pedir={api.cxc} cobrar />;
