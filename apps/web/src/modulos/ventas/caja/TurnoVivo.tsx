import { Link } from 'react-router-dom';
import { METODOS_COBRO, type EstadoCaja } from '@ecovita/shared';
import { Icono, Tarjeta, TarjetasCifra, type Cifra } from '@/kit';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import * as api from '../api';
import { RENGLON, SUB, TITULO } from '../clases';

/**
 * El turno en curso: lo cobrado por método, lo esperado en la caja, los cobros (Ventas, POS y Agenda) y, desde ag-2c
 * (§4.6), los gastos, depósitos y reposiciones de la caja física. Con el cierre ciego (§4.7) el cajero ve solo el fondo
 * y cuántos cobros lleva: lo esperado sale al cerrar.
 */
type Mia = NonNullable<EstadoCaja['mia']>;
const hora = (f: string) => new Date(f).toLocaleTimeString('es-DO', { hour: '2-digit', minute: '2-digit' });
const TIPO: Record<string, string> = { gasto: 'Gasto', retiro: 'Depósito o retiro', cargo: 'Cargo', reposicion: 'Reposición', ingreso: 'Entrada', deposito: 'Entrada' };

/** Renglón de un cobro o movimiento: enlace a su documento cuando lo tiene. */
const COBRO = cn(RENGLON, 'gap-4 text-foreground no-underline');
const ENLACE = 'rounded-md hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

export function TurnoVivo({ c }: { c: Mia }) {
  if (c.ciego) return <TarjetasCifra etiqueta="Turno en curso" cifras={[
    { icono: 'wallet', etiqueta: 'Fondo inicial', valor: api.dinero(c.fondo) },
    { icono: 'list', etiqueta: 'Cobros del turno', valor: String(c.vivo.cobros), nota: 'Cierre ciego: lo esperado se ve al cerrar' }]} />;
  const v = c.vivo, mueve = (v.entradas ?? 0) + (v.salidas ?? 0) > 0;
  // ag-2e / H7: el efectivo en otra moneda no suma a los pesos: se muestra aparte
  const extr = Object.entries(v.extranjero ?? {}).filter(([, m]) => m).map(([mon, m]) => `${mon} ${m.toLocaleString('es-DO', { minimumFractionDigits: 2 })}`).join(' · ');
  const kpis: [string, string, number, string][] = [
    ['wallet', 'Fondo inicial', c.fondo, ''],
    ['banknote', 'Efectivo cobrado', v.efectivo, `${v.cobros} cobro${v.cobros === 1 ? '' : 's'} en total${v.devoluciones ? ` · −${api.dinero(v.devoluciones)} devuelto` : ''}${extr ? ` · aparte: ${extr}` : ''}`],
    ['credit-card', 'Tarjeta', v.tarjeta, ''], ['landmark', 'Transferencia y cheque', v.transferencia + v.cheque, ''], ['shield-plus', 'Seguro y otros', v.seguro + v.otro, ''],
    ...(mueve ? [['arrow-left-right', 'Entradas y salidas de la caja', (v.entradas ?? 0) - (v.salidas ?? 0), `salió ${api.dinero(v.salidas ?? 0)}${v.entradas ? ` · entró ${api.dinero(v.entradas)}` : ''}`] as [string, string, number, string]] : []),
    ['archive', 'Esperado en caja', c.esperado ?? 0, mueve ? 'fondo + efectivo ± caja' : 'fondo + efectivo'],
  ];
  const cifras: Cifra[] = kpis.map(([icono, etiqueta, n, nota]) => ({ icono, etiqueta, valor: api.dinero(n), nota: nota || undefined }));
  return <>
    <TarjetasCifra etiqueta="Turno en curso" cifras={cifras} />
    <Tarjeta aria-label="Cobros del turno" clase="gap-4">
      <h2 className={TITULO}><Icono n="list" /> Cobros del turno <Insignia>{api.dinero(v.total)}</Insignia></h2>
      {!c.cobros.length ? <p className={SUB}>Todavía no hay cobros en este turno: cobra desde cada factura.</p> : <div>{c.cobros.map((x) => {
        const m = METODOS_COBRO.find(([k]) => k === x.metodo), off = x.anulado && !x.devolucion;
        return <Link key={x.id} to={x.id < 0 ? `/agenda?cita=${x.numero.replace('AGENDA-', '')}` : `/ventas/${x.documento_id}`} className={cn(COBRO, ENLACE, off && 'opacity-55')}>
          <CajaIcono icono={m?.[2] ?? 'wallet'} tamano="lg" />
          <span className="grid min-w-0 flex-1 basis-40"><b className={cn('tabular-nums', off && 'line-through')}>{x.devolucion ? '−' : ''}{api.dinero(x.monto)}</b><small className={SUB}>{[x.numero, m?.[1], x.documento, x.cliente, hora(x.fecha), x.devolucion ? 'Devolución (cobro de un turno cerrado)' : x.anulado ? 'Anulado' : ''].filter(Boolean).join(' · ')}</small></span></Link>;
      })}</div>}
    </Tarjeta>
    {!!c.movs?.length && <Tarjeta aria-label="Gastos y depósitos de la caja" clase="gap-4">
      <h2 className={TITULO}><Icono n="arrow-left-right" /> Gastos y depósitos de la caja</h2>
      <p className={SUB}>Movimientos de la caja física en Tesorería mientras el turno está abierto: cambian lo esperado.</p>
      <div>{c.movs.map((m) => <div key={m.id} className={COBRO}><CajaIcono icono={m.salida ? 'trending-down' : 'trending-up'} tamano="lg" />
        <span className="grid min-w-0 flex-1 basis-40"><b className="tabular-nums">{m.salida ? '−' : '+'}{api.dinero(m.monto)}</b><small className={SUB}>{[TIPO[m.tipo] ?? m.tipo, m.descripcion, hora(m.fecha)].filter(Boolean).join(' · ')}</small></span></div>)}</div>
    </Tarjeta>}
  </>;
}
