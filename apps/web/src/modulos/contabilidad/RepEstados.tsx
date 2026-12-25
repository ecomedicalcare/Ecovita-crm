import { Link } from 'react-router-dom';
import type { Balance, CuentaMonto, Resultados } from '@ecovita/shared';
import { Apilado, Icono, TarjetasCifra } from '@/kit';
import { BarrasSeries, TarjetaGrafica } from '@/kit/graficas';
import { Aviso } from '@/components/ecognia/Bloques';
import { cn } from '@/lib/utils';
import { NOTA } from '../tesoreria/clases';
import { dinero } from './api';
import { mesTxt, pct } from './apiReportes';

/**
 * Estados financieros (fin-8b2): Estado de resultados (cuenta por cuenta contra el período anterior, márgenes y mes a mes)
 * y Balance general (activo = pasivo + patrimonio + resultado, comparable con otra fecha). Cada cuenta abre su mayor.
 */
/** Cifras de arriba del reporte: [ícono, rótulo, monto, nota]; el monto negativo va en rojo. */
export const Kpis = ({ l }: { l: [string, string, number, string?][] }) => (
  <TarjetasCifra etiqueta="Cifras del reporte" cifras={l.map(([icono, etiqueta, v, nota]) => ({ icono, etiqueta, valor: dinero(v), alerta: v < 0, nota }))} />
);
/** El reporte cuadra (o no): franja verde o ámbar con el ícono. */
export const Cuadre = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => <Aviso tono={ok ? 'ok' : 'aviso'} icono={ok ? 'scale' : 'circle-alert'}>{children}</Aviso>;
const Var = ({ a, b, malo }: { a: number; b: number; malo?: boolean }) => { const p = pct(a, b);
  return p === null ? <span className="text-muted-foreground">—</span> : <span className={cn('text-xs font-bold', p !== 0 && ((p > 0) !== !!malo ? 'text-ok-texto' : 'text-destructive-texto'))}>{p > 0 ? '+' : ''}{p} %</span>; };
/** Renglón del estado financiero: cuenta a la izquierda y montos a la derecha; en el celular solo el monto de este período. */
const R = 'grid items-center gap-4 px-2 py-2 [&>:not(:first-child)]:text-right [&>:not(:first-child)]:tabular-nums';
const COMP = 'grid-cols-ctb-est sm:grid-cols-ctb-comp max-sm:[&>:nth-child(n+3)]:hidden';

function Seccion({ titulo, l, total, comp, malo, cols }: { titulo: string; l: CuentaMonto[]; total: number; comp?: number; malo?: boolean; cols: string }) {
  return (<>
    <div className={cn(R, cols, 'pt-4 text-xs font-bold tracking-wide text-primary uppercase dark:text-primary-claro')} role="row"><b>{titulo}</b></div>
    {!l.length && <div className={cn(R, cols, 'border-b border-dashed border-border text-muted-foreground italic')} role="row"><span>Sin movimientos</span></div>}
    {l.map((c) => <div key={c.id} className={cn(R, cols, 'border-b border-dashed border-border')} role="row"><Link className="min-w-0 truncate text-foreground no-underline hover:text-primary" to={`/contabilidad?tab=mayor&cuenta=${c.id}`}><small className="mr-1 text-muted-foreground tabular-nums">{c.codigo}</small> {c.nombre}</Link>
      <b>{dinero(c.monto)}</b>{comp !== undefined && <><span>{dinero(c.anterior)}</span><Var a={c.monto} b={c.anterior} malo={malo} /></>}</div>)}
    <div className={cn(R, cols, 'border-b border-border font-bold')} role="row"><span>Total {titulo.toLowerCase()}</span><b>{dinero(total)}</b>{comp !== undefined && <><span>{dinero(comp)}</span><Var a={total} b={comp} malo={malo} /></>}</div>
  </>);
}
const RES = 'mt-2 rounded-lg bg-primary/6 font-extrabold';
const FINAL = 'mt-2 rounded-lg bg-primary/12 text-base font-extrabold';
const CAB = 'border-b border-border text-xs font-extrabold tracking-wide text-muted-foreground uppercase';

export function VistaResultados({ x }: { x: Resultados }) {
  const a = x.anterior;
  const crit = a.criterio === 'mes_anterior' ? 'el mes anterior' : 'las mismas fechas del año pasado';
  return (
    <Apilado>
      <Kpis l={[['trending-up', 'Ingresos', x.ingresos], ['trending-down', 'Costos y gastos', x.costos + x.gastos], ['sigma', x.utilidad_neta >= 0 ? 'Utilidad neta' : 'Pérdida neta', x.utilidad_neta, x.margen !== null ? `Margen ${x.margen} %` : undefined],
        ['history', 'Utilidad del período anterior', a.utilidad_neta, crit]]} />
      <div className="grid min-w-0 text-sm" role="table" aria-label="Estado de resultados">
        <div className={cn(R, COMP, CAB)} role="row"><span>Cuenta</span><span>Este período</span><span>Anterior</span><span>Cambio</span></div>
        <Seccion cols={COMP} titulo="Ingresos" l={x.detalle.ingreso} total={x.ingresos} comp={a.ingresos} />
        <Seccion cols={COMP} titulo="Costos" l={x.detalle.costo} total={x.costos} comp={a.costos} malo />
        <div className={cn(R, COMP, RES)} role="row"><span>Utilidad bruta</span><b>{dinero(x.utilidad_bruta)}</b><span>{dinero(a.ingresos - a.costos)}</span><span /></div>
        <Seccion cols={COMP} titulo="Gastos" l={x.detalle.gasto} total={x.gastos} comp={a.gastos} malo />
        <div className={cn(R, COMP, FINAL)} role="row"><span>{x.utilidad_neta >= 0 ? 'Utilidad neta' : 'Pérdida neta'}</span><b>{dinero(x.utilidad_neta)}</b>
          <span>{dinero(a.utilidad_neta)}</span><Var a={x.utilidad_neta} b={a.utilidad_neta} /></div>
      </div>
      {/* M2 (Parte B): el mes a mes pasa a la gráfica del kit con 2D · 3D y la burbuja */}
      {x.serie.length > 1 && <TarjetaGrafica clave="ctb:resultados-mes" icono="chart-column" titulo="Mes a mes" sub="Ingresos contra costos y gastos, y la utilidad de cada mes">
        {(vista, giro) => <BarrasSeries vista={vista} giro={giro} etiqueta="Ingresos, costos y gastos y utilidad por mes" formato={dinero} etiquetaPico="Mes con más ingresos"
          etiquetas={x.serie.map((s) => mesTxt(s.mes))} series={[{ nombre: 'Ingresos', valores: x.serie.map((s) => s.ingresos) },
            { nombre: 'Costos y gastos', valores: x.serie.map((s) => s.egresos), color: 'var(--color-muted-foreground)' }, { nombre: 'Utilidad', valores: x.serie.map((s) => s.utilidad), tipo: 'linea' }]} />}
      </TarjetaGrafica>}
      <p className={cn(NOTA, 'print:hidden')}><Icono n="info" /> Sin el asiento de cierre anual (si no, el año saldría en cero). Comparado con {crit}.</p>
    </Apilado>
  );
}

export function VistaBalance({ x }: { x: Balance }) {
  const comp = !!x.comparar, a = x.antes, cuadra = Math.abs(x.diferencia) < 0.01, cols = comp ? COMP : 'grid-cols-ctb-est';
  return (
    <Apilado>
      <Kpis l={[['wallet', 'Activo', x.activo], ['hourglass', 'Pasivo', x.pasivo], ['landmark', 'Patrimonio + resultado', x.patrimonio + x.resultado]]} />
      <Cuadre ok={cuadra}>{cuadra ? 'Cuadra: Activo = Pasivo + Patrimonio + Resultado' : `No cuadra por ${dinero(x.diferencia)}: revisa los saldos de apertura de las cuentas`}</Cuadre>
      <div className="grid min-w-0 text-sm" role="table" aria-label="Balance general">
        <div className={cn(R, cols, CAB)} role="row"><span>Cuenta</span><span>Saldo</span>{comp && <><span>Al comparar</span><span>Cambio</span></>}</div>
        <Seccion cols={cols} titulo="Activo" l={x.grupos.activo} total={x.activo} comp={comp ? a?.activo : undefined} />
        <Seccion cols={cols} titulo="Pasivo" l={x.grupos.pasivo} total={x.pasivo} comp={comp ? a?.pasivo : undefined} malo />
        <Seccion cols={cols} titulo="Patrimonio" l={x.grupos.patrimonio} total={x.patrimonio} comp={comp ? a?.patrimonio : undefined} />
        <div className={cn(R, cols, 'border-b border-dashed border-border')} role="row"><span>Resultado acumulado (aún sin cerrar)</span><b>{dinero(x.resultado)}</b>{comp && <><span>{dinero(a?.resultado ?? 0)}</span><span /></>}</div>
        <div className={cn(R, cols, FINAL)} role="row"><span>Pasivo + patrimonio + resultado</span><b>{dinero(x.pasivo_patrimonio)}</b>{comp && <><span /><span /></>}</div>
      </div>
    </Apilado>
  );
}
