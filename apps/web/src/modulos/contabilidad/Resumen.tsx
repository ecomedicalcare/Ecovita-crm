import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ESTADO_ASIENTO } from '@ecovita/shared';
import { Apilado, Boton, Cargando, Icono, Tarjeta, TarjetasCifra, toast } from '@/kit';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { Vacio } from '@/components/ecognia/Vacio';
import { useAuth } from '@/auth/AuthContext';
import { precargar, useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { NOTA, RENGLONES, SUB, TITULO, tono } from '../tesoreria/clases';
import * as api from './api';
import { Alertas } from './Alertas';
import { CUENTA, IR } from './clases';

/**
 * Contabilidad › Resumen (fin-8a): el mes según los asientos (ingresos, gastos y resultado contra el mes pasado a la misma
 * fecha), las alertas contables (fin-8c), los saldos que importan (efectivo, bancos, por cobrar, por pagar), la «salud contable» con lo que falta para que
 * los asientos automáticos salgan solos (cada punto lleva a donde se arregla) y los últimos asientos.
 */
const varia = (a: number, b: number) => (b ? Math.round(((a - b) / Math.abs(b)) * 100) : null);
/** Cambio contra el mes pasado: verde si mejora (más ingresos, menos gastos). */
const cambio = (p: number | null, inv: boolean) => (p === null ? undefined : { texto: `${p > 0 ? '▲' : '▼'} ${Math.abs(p)} % vs. el mes pasado`, tono: (p > 0) !== inv ? 'sube' as const : 'baja' as const });
const SALDO = 'flex min-h-12 min-w-0 items-center gap-2 rounded-md border border-border p-4 text-sm text-foreground no-underline transition-colors hover:border-primary [&>svg]:size-4 [&>svg]:flex-none [&>svg]:text-primary [&>span]:min-w-0 [&>span]:flex-1 [&>b]:tabular-nums';
const ULTIMO = 'grid w-full min-w-0 grid-cols-1 items-center gap-2 rounded-md border border-border p-4 text-left text-sm transition-colors hover:border-primary sm:grid-cols-ctb-ult';

export function Resumen() {
  const { puede } = useAuth(), ir = useNavigate();
  const { datos: d, error, recargar } = useConsulta('/api/contabilidad/resumen', api.resumen, { mantener: true });
  useEffect(() => precargar('/api/contabilidad/alertas', api.alertas), []); // LAT-017: las alertas se piden junto con el resumen, no después
  const base = async () => { try { toast('ok', (await api.catalogoBase()).mensaje); await recargar(); } catch (e) { toast('error', (e as Error).message); } };
  if (error && !d) return <Vacio caso="error" titulo="No se pudo cargar el resumen" detalle={String(error)} onReintentar={recargar} />;
  if (!d) return <Cargando />;
  const m = d.mes, pend = d.salud.filter((x) => !x.ok);
  return (
    <Apilado>
      {!d.cuentas && <Tarjeta clase="sm:flex-row sm:items-center">
        <CajaIcono icono="list-tree" />
        <div className="grid min-w-0 flex-1 gap-2"><h2 className={TITULO}>Empieza por el plan de cuentas</h2>
          <p className="m-0 text-sm text-muted-foreground">Carga el catálogo base para clínicas dominicanas: crea las cuentas, los diarios y elige las cuentas de los asientos automáticos. Luego lo ajustas con tu contador.</p></div>
        {puede('puede_crear_contabilidad') && <Boton variante="primary" icono="sparkles" onClick={() => void base()}>Cargar catálogo base</Boton>}</Tarjeta>}
      <TarjetasCifra etiqueta="Este mes" cifras={[
        { icono: 'trending-up', etiqueta: 'Ingresos del mes', valor: api.dinero(m.ingresos), cambio: cambio(varia(m.ingresos, m.ant_ingresos), false) },
        { icono: 'trending-down', etiqueta: 'Gastos y costos del mes', valor: api.dinero(m.gastos), cambio: cambio(varia(m.gastos, m.ant_gastos), true) },
        { icono: 'sigma', etiqueta: 'Resultado del mes', valor: api.dinero(m.resultado), alerta: m.resultado < 0 },
        { icono: 'book-open', etiqueta: 'Asientos del mes', valor: m.asientos, cambio: m.borradores > 0 ? { texto: `${m.borradores} en borrador`, tono: 'aviso' } : undefined }]} />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Tarjeta aria-labelledby="ctb-salud-t">
          <h2 className={TITULO} id="ctb-salud-t"><Icono n="circle-check" /> Salud contable <small className={CUENTA}>{pend.length ? `${pend.length} por revisar` : 'todo listo'}</small></h2>
          <ul className={RENGLONES}>{d.salud.map((x) => <li key={x.clave} className={cn('flex min-w-0 flex-wrap items-center gap-2 text-sm [&>svg]:size-4 [&>svg]:flex-none', x.ok ? '[&>svg]:text-ok-texto' : '[&>svg]:text-aviso-texto')}>
            <Icono n={x.ok ? 'circle-check' : 'circle-alert'} /><span className="min-w-0 flex-1">{x.texto}</span>{!x.ok && <Link to={x.ruta} className={IR}>Arreglar <Icono n="arrow-right" /></Link>}</li>)}</ul>
        </Tarjeta>
        <Tarjeta aria-labelledby="ctb-saldos-t">
          <h2 className={TITULO} id="ctb-saldos-t"><Icono n="wallet" /> Saldos de hoy</h2>
          <ul className={RENGLONES}>
            {([['coins', 'Efectivo en cajas', d.saldos.efectivo, '/tesoreria'], ['landmark', 'En bancos', d.saldos.bancos, '/tesoreria'], ['hand-coins', 'Por cobrar a clientes', d.saldos.por_cobrar, '/tesoreria?tab=cxc'],
              ['hourglass', 'Por pagar a proveedores', d.saldos.por_pagar, '/tesoreria?tab=cxp']] as const).map(([ic, t, v, r]) => <li key={t}><Link className={SALDO} to={r}><Icono n={ic} /><span>{t}</span><b>{api.dinero(v)}</b></Link></li>)}
          </ul>
        </Tarjeta>
      </div>
      {/* Debajo de las tarjetas (Carlos, 8-dic-2026): llegan después del resumen y así no empujan nada al aparecer */}
      <Alertas />
      <Tarjeta aria-labelledby="ctb-ult-t">
        <h2 className={TITULO} id="ctb-ult-t"><Icono n="history" /> Últimos asientos <Link className={cn(IR, 'ml-auto')} to="/contabilidad?tab=asientos">Libro diario <Icono n="arrow-right" /></Link></h2>
        {!d.ultimos.length ? <p className={NOTA}>Todavía no hay asientos. Salen solos al cobrar citas, pagar gastos, registrar compras o mover dinero en Tesorería.</p>
          : <ul className={RENGLONES}>{d.ultimos.map((a) => { const [t, tn] = ESTADO_ASIENTO[a.estado]; return (
            <li key={a.id}><button type="button" className={ULTIMO} onClick={() => ir(`/contabilidad?tab=asientos&ver=${a.id}`)}>
              <span className="grid min-w-0"><b>{a.numero}</b><small className={SUB}>{api.fd(a.fecha)}</small></span>
              <span className="grid min-w-0"><span className="truncate">{a.descripcion}</span><small className={SUB}>{a.origen}</small></span>
              <b className="tabular-nums sm:text-right">{api.dinero(a.total)}</b><Insignia tono={tono(tn)}>{t}</Insignia></button></li>); })}</ul>}
      </Tarjeta>
    </Apilado>
  );
}
