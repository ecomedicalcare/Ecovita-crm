import { Link } from 'react-router-dom';
import type { Balanza, Centros, Flujo, Itbis } from '@ecovita/shared';
import { Apilado, Celda, CeldaTitulo, Codigo, Fila, Icono, Tabla } from '@/kit';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { NOTA, SUB } from '../tesoreria/clases';
import { dinero } from './api';
import { mesTxt } from './apiReportes';
import { Cuadre, Kpis } from './RepEstados';

/**
 * Reportes en lista (fin-8b2): Balanza de comprobación, Flujo de efectivo, ITBIS y Centros de costo, con la tabla del kit
 * y su fila de totales.
 */
const COLS = {
  bz: 'minmax(14rem, 2fr) 7rem 9rem 9rem 9rem', fl: 'minmax(12rem, 1.6fr) repeat(4, minmax(8rem, 1fr))', fl3: 'minmax(12rem, 1.6fr) repeat(3, minmax(8rem, 1fr))',
  it: '8rem repeat(6, minmax(7.5rem, 1fr))', cc: 'minmax(12rem, 1.6fr) repeat(4, minmax(8rem, 1fr)) 9rem',
};
const rojo = (v: number) => <b className={cn(v < 0 && 'text-destructive-texto')}>{dinero(v)}</b>;
/** La tabla del kit para un reporte: la primera columna es el nombre y las demás cifras a la derecha; `tot` es la fila de totales. */
const Lista = ({ cols, cab, filas, tot, vacio, etiqueta }: { cols: string; cab: string[]; filas: React.ReactNode[][]; tot?: React.ReactNode[]; vacio: string; etiqueta: string }) => (
  !filas.length ? (vacio ? <Vacio titulo={vacio} /> : null)
    : <div className="ck-lista min-w-0"><Tabla etiqueta={etiqueta} cols={cols} acciones={false} cabeceras={cab.map((t, j) => (j ? { texto: t, num: true } : t))}>
      {[...filas, ...(tot ? [tot] : [])].map((f, i) => <Fila key={i} clase={cn(tot && i === filas.length && 'bg-primary/7 font-extrabold')}>{f.map((v, j) => j === 0
        ? <CeldaTitulo key={j}>{v}</CeldaTitulo>
        : <Celda key={j} etiqueta={cab[j]!} num>{typeof v === 'number' ? <span>{dinero(v)}</span> : v}</Celda>)}</Fila>)}
    </Tabla></div>
);

export function VistaBalanza({ x }: { x: Balanza }) {
  return (<Apilado>
    <Cuadre ok={x.cuadra}>{x.cuadra ? `Cuadra: Debe ${dinero(x.total_debe)} = Haber ${dinero(x.total_haber)}` : `No cuadra: diferencia de ${dinero(x.total_debe - x.total_haber)}`}</Cuadre>
    <Lista etiqueta="Balanza de comprobación" cols={COLS.bz} vacio="Sin movimientos confirmados en estas fechas" cab={['Cuenta', 'Tipo', 'Debe', 'Haber', 'Saldo']}
      filas={x.cuentas.map((c) => [<Link key="c" className="min-w-0 text-foreground no-underline hover:text-primary" to={`/contabilidad?tab=mayor&cuenta=${c.id}`}><Codigo>{c.codigo}</Codigo> {c.nombre}</Link>, <small key="t" className={SUB}>{c.tipo}</small>, c.debe, c.haber, c.saldo])}
      tot={['Totales', '', x.total_debe, x.total_haber, '']} />
  </Apilado>);
}

export function VistaFlujo({ x }: { x: Flujo }) {
  return (<Apilado>
    <Kpis l={[['flag', 'Saldo al empezar', x.saldo_inicial], ['arrow-down-left', 'Entró', x.entradas], ['arrow-up-right', 'Salió', x.salidas], ['sigma', 'Saldo al terminar', x.saldo_final, `Hoy: ${dinero(x.saldo_hoy)}`]]} />
    <Lista etiqueta="Flujo por mes" cols={COLS.fl} vacio="Sin movimientos de caja o banco en estas fechas" cab={['Mes', 'Entró', 'Salió', 'Neto', 'Saldo']}
      filas={x.meses.map((m) => [<b key="m">{mesTxt(m.mes)}</b>, m.entradas, m.salidas, rojo(m.neto), m.saldo])} />
    <Lista etiqueta="Flujo por origen" cols={COLS.fl3} vacio="" cab={['De dónde', 'Entró', 'Salió', 'Neto']}
      filas={x.categorias.filter((c) => c.entradas || c.salidas).map((c) => [<b key="c">{c.nombre}</b>, c.entradas, c.salidas, rojo(c.neto)])}
      tot={['Total', x.entradas, x.salidas, x.entradas - x.salidas]} />
  </Apilado>);
}

export function VistaItbis({ x }: { x: Itbis }) {
  const t = x.total;
  return (<Apilado>
    <Kpis l={[['receipt-text', 'ITBIS facturado (ventas)', t.facturado], ['shopping-cart', 'ITBIS adelantado (compras)', t.adelantado], ['hand-coins', 'ITBIS retenido a proveedores', t.retenido],
      ['landmark', 'Estimado a pagar (IT-1)', t.a_pagar]]} />
    <Lista etiqueta="ITBIS por mes" cols={COLS.it} vacio="Sin ventas, compras ni gastos con ITBIS en estas fechas" cab={['Mes', 'Ventas gravadas', 'ITBIS facturado', 'Compras con NCF', 'ITBIS adelantado', 'Retenido', 'A pagar']}
      filas={x.meses.map((m) => [<b key="m">{mesTxt(m.mes)}</b>, m.ventas, m.facturado, m.compras, m.adelantado, m.retenido, <b key="p">{dinero(m.a_pagar)}</b>])}
      tot={['Total', t.ventas, t.facturado, t.compras, t.adelantado, t.retenido, t.a_pagar]} />
    {t.sin_ncf > 0 && <Cuadre ok={false}>{dinero(t.sin_ncf)} de ITBIS en gastos sin NCF válido: no se puede adelantar. Corrige el NCF en Gastos si lo tienes.</Cuadre>}
    {x.en_cuenta !== null && <p className={NOTA}><Icono n="info" /> En la cuenta {x.cuenta} hay {dinero(x.en_cuenta)} del período (lo contabilizado).</p>}
    <p className={cn(NOTA, 'print:hidden')}><Icono n="info" /> Estimado orientativo: facturado − adelantado + retenido. Lo facturado ya resta las notas de crédito de hasta 30 días después de su factura. Lo confirma el contador al llenar el IT-1 de la DGII.</p>
  </Apilado>);
}

export function VistaCentros({ x }: { x: Centros }) {
  return (<Lista etiqueta="Centros de costo" cols={COLS.cc} vacio="Sin movimientos de ingresos o gastos en estas fechas" cab={['Centro', 'Ingresos', 'Costos', 'Gastos', 'Resultado', 'Margen']}
    filas={x.centros.map((c) => [<b key="n">{c.nombre}</b>, c.ingresos, c.costos, c.gastos, rojo(c.resultado),
      <b key="m" className={cn(c.resultado < 0 && 'text-destructive-texto')}>{c.margen === null ? '—' : `${c.margen} %`}</b>])}
    tot={['Total', x.centros.reduce((s, c) => s + c.ingresos, 0), x.centros.reduce((s, c) => s + c.costos, 0), x.centros.reduce((s, c) => s + c.gastos, 0), x.centros.reduce((s, c) => s + c.resultado, 0), '']} />);
}
