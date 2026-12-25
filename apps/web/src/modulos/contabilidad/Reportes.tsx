import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { REPORTES_CTB, type ReporteCtb } from '@ecovita/shared';
import { Alternar, Apilado, Boton, Cargando, Fecha, Icono, Tarjeta, toast } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { Vacio } from '@/components/ecognia/Vacio';
import { cn } from '@/lib/utils';
import { ACCIONES, NOTA, SUB } from '../tesoreria/clases';
import { useConsulta } from '@/lib/consulta';
import { useMarco } from '@/marco/useDatosMarco';
import * as api from './api';
import * as ar from './apiReportes';
import { VistaBalance, VistaResultados } from './RepEstados';
import { VistaBalanza, VistaCentros, VistaFlujo, VistaItbis } from './RepTablas';

/**
 * Contabilidad › Reportes (fin-8b2): elegir el reporte, el rango (o la fecha y una fecha para comparar
 * en el Balance) con atajos de mes y año, verlo, imprimirlo (hoja con el nombre de la clínica) y bajarlo en CSV
 * (bitácora). URL: ?r ?desde ?hasta ?comparar.
 */
const RAPIDOS: [string, string][] = [['mes', 'Este mes'], ['mes_pasado', 'Mes pasado'], ['anio', 'Este año'], ['anio_pasado', 'Año pasado']];

export function Reportes() {
  const [sp, setSp] = useSearchParams(), marco = useMarco();
  const r = (REPORTES_CTB.some(([k]) => k === sp.get('r')) ? sp.get('r') : 'resultados') as ReporteCtb, [d0, h0] = ar.rangoRapido('mes');
  const f = { desde: sp.get('desde') ?? d0, hasta: sp.get('hasta') ?? h0, comparar: r === 'balance' ? sp.get('comparar') ?? '' : '' };
  if (r === 'balance') f.desde = '';
  // Sin «mantener»: cada reporte tiene otra forma y la vista nueva no puede pintar los datos del anterior (BTN-001)
  const k = ar.claveRep(r, f), { datos: d, error } = useConsulta(k, () => ar.reporte<unknown>(k));
  const [oc, setOc] = useState(false);
  useEffect(() => { document.querySelector('[data-reportes] [aria-checked="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [r]);
  const poner = (c: Record<string, string | null>) => { const n = new URLSearchParams(sp); n.set('tab', 'reportes'); for (const [a, v] of Object.entries(c)) { if (v) n.set(a, v); else n.delete(a); } setSp(n, { replace: true }); };
  const csv = async () => { setOc(true); try { await ar.bajarCsv(r, f); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); } };
  const info = REPORTES_CTB.find(([x]) => x === r)!;
  const titulo = r === 'balance' ? `Al ${api.fd(f.hasta)}${f.comparar ? ` · comparado con el ${api.fd(f.comparar)}` : ''}` : `Del ${api.fd(f.desde)} al ${api.fd(f.hasta)}`;
  return (
    <Apilado>
      <div className="max-w-full min-w-0 scroll-oculto overflow-x-auto print:hidden" data-reportes><Alternar etiqueta="Reporte" valor={r} onCambiar={(v) => poner({ r: v })}
        opciones={REPORTES_CTB.map(([v, t, i]) => ({ valor: v, etiqueta: t, icono: i }))} /></div>
      <div className="flex flex-wrap items-end gap-4 print:hidden" role="search" aria-label="Fechas">
        {r !== 'balance' && <Fecha className="w-full sm:w-48" etiqueta="Desde" max={f.hasta} valor={f.desde} onCambiar={(v) => v && poner({ desde: v })} />}
        <Fecha className="w-full sm:w-48" etiqueta={r === 'balance' ? 'Al' : 'Hasta'} valor={f.hasta} onCambiar={(v) => v && poner({ hasta: v })} />
        {r === 'balance' && <Fecha className="w-full sm:w-48" etiqueta="Comparar con" max={f.hasta} valor={f.comparar} onCambiar={(v) => poner({ comparar: v || null })} />}
        {r !== 'balance' && <div className="flex flex-wrap gap-2" role="group" aria-label="Fechas rápidas">{RAPIDOS.map(([v, t]) => { const [a, b] = ar.rangoRapido(v); return (
          <Chip key={v} seleccionado={f.desde === a && f.hasta === b} onClick={() => poner({ desde: a, hasta: b })}>{t}</Chip>); })}</div>}
        <span className={ACCIONES}><Boton variante="ghost" icono="printer" disabled={!d} onClick={() => window.print()}>Imprimir</Boton>
          <Boton variante="ghost" icono="download" ocupado={oc} disabled={!d} onClick={() => void csv()}>Exportar CSV</Boton></span>
      </div>
      <Tarjeta clase="ctb-hoja gap-4" aria-label={info[1]} aria-busy={!d}>
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
          <div className="grid min-w-0 gap-1"><small className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{marco?.clinica.nombreCom}{marco?.clinica.rnc ? ` · RNC ${marco.clinica.rnc}` : ''}</small>
            <h2 className="m-0 flex items-center gap-2 text-xl font-bold [&>svg]:text-primary"><Icono n={info[2]} /> {info[1]}</h2><span className={cn(SUB, 'text-sm')}>{titulo}</span></div>
          <p className={cn(NOTA, 'max-w-104 print:hidden')}>{info[3]}</p></header>
        {error && !d ? <Vacio caso="error" titulo="No se pudo cargar el reporte" detalle={String(error)} />
          : !d ? <Cargando />
          : r === 'resultados' ? <VistaResultados x={d as never} /> : r === 'balance' ? <VistaBalance x={d as never} /> : r === 'balanza' ? <VistaBalanza x={d as never} />
          : r === 'flujo' ? <VistaFlujo x={d as never} /> : r === 'itbis' ? <VistaItbis x={d as never} /> : <VistaCentros x={d as never} />}
        <footer className={cn(SUB, 'text-right')}>Generado el {new Date().toLocaleString('es-DO', { hour12: false })} · Ecognia</footer>
      </Tarjeta>
    </Apilado>
  );
}
