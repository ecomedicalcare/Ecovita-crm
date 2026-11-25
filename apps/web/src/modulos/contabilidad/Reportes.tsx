import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { REPORTES_CTB, type ReporteCtb } from '@ecovita/shared';
import { Alternar, Boton, Icono, toast } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { useMarco } from '@/marco/useDatosMarco';
import * as api from './api';
import * as ar from './apiReportes';
import { VistaBalance, VistaResultados } from './RepEstados';
import { VistaBalanza, VistaCentros, VistaFlujo, VistaItbis } from './RepTablas';

/**
 * Contabilidad › Reportes (fin-8b2; reportes del CRM): elegir el reporte, el rango (o la fecha y una fecha para comparar
 * en el Balance) con atajos de mes y año, verlo, imprimirlo (hoja con el nombre de la clínica) y bajarlo en CSV
 * (bitácora). URL: ?r ?desde ?hasta ?comparar.
 */
const RAPIDOS: [string, string][] = [['mes', 'Este mes'], ['mes_pasado', 'Mes pasado'], ['anio', 'Este año'], ['anio_pasado', 'Año pasado']];

export function Reportes() {
  const [sp, setSp] = useSearchParams(), marco = useMarco();
  const r = (REPORTES_CTB.some(([k]) => k === sp.get('r')) ? sp.get('r') : 'resultados') as ReporteCtb, [d0, h0] = ar.rangoRapido('mes');
  const f = { desde: sp.get('desde') ?? d0, hasta: sp.get('hasta') ?? h0, comparar: r === 'balance' ? sp.get('comparar') ?? '' : '' };
  if (r === 'balance') f.desde = '';
  const k = ar.claveRep(r, f), { datos: d, error } = useConsulta(k, () => ar.reporte<unknown>(k), { mantener: true });
  const [oc, setOc] = useState(false);
  useEffect(() => { document.querySelector('.ctb-reps [aria-checked="true"]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, [r]);
  const poner = (c: Record<string, string | null>) => { const n = new URLSearchParams(sp); n.set('tab', 'reportes'); for (const [a, v] of Object.entries(c)) { if (v) n.set(a, v); else n.delete(a); } setSp(n, { replace: true }); };
  const csv = async () => { setOc(true); try { await ar.bajarCsv(r, f); } catch (e) { toast('error', (e as Error).message); } finally { setOc(false); } };
  const info = REPORTES_CTB.find(([x]) => x === r)!;
  const titulo = r === 'balance' ? `Al ${api.fd(f.hasta)}${f.comparar ? ` · comparado con el ${api.fd(f.comparar)}` : ''}` : `Del ${api.fd(f.desde)} al ${api.fd(f.hasta)}`;
  return (
    <div className="ck-apilado">
      <section className="ck-sec ctb-noprint"><Alternar etiqueta="Reporte" valor={r} onCambiar={(v) => poner({ r: v })} className="ctb-reps"
        opciones={REPORTES_CTB.map(([v, t, i]) => ({ valor: v, etiqueta: t, icono: i }))} /></section>
      <section className="ck-sec ctb-filtros ctb-noprint" aria-label="Fechas">
        {r !== 'balance' && <label className="ck-field"><span className="ck-lbl">Desde</span><input className="ck-input" type="date" max={f.hasta} value={f.desde} onChange={(e) => e.target.value && poner({ desde: e.target.value })} /></label>}
        <label className="ck-field"><span className="ck-lbl">{r === 'balance' ? 'Al' : 'Hasta'}</span><input className="ck-input" type="date" value={f.hasta} onChange={(e) => e.target.value && poner({ hasta: e.target.value })} /></label>
        {r === 'balance' && <label className="ck-field"><span className="ck-lbl">Comparar con</span><input className="ck-input" type="date" max={f.hasta} value={f.comparar} onChange={(e) => poner({ comparar: e.target.value || null })} /></label>}
        {r !== 'balance' && <div className="ck-chips ctb-rapidos">{RAPIDOS.map(([v, t]) => { const [a, b] = ar.rangoRapido(v); return (
          <button key={v} type="button" className={`ck-chip${f.desde === a && f.hasta === b ? ' is-on' : ''}`} onClick={() => poner({ desde: a, hasta: b })}>{t}</button>); })}</div>}
        <span className="cp-pie"><Boton variante="ghost" icono="printer" disabled={!d} onClick={() => window.print()}>Imprimir</Boton>
          <Boton variante="ghost" icono="download" ocupado={oc} disabled={!d} onClick={() => void csv()}>CSV</Boton></span>
      </section>
      <section className="ck-card ctb-rep-hoja" aria-label={info[1]} aria-busy={!d}>
        <header className="ctb-rep-cab"><div><small>{marco?.clinica.nombreCom}{marco?.clinica.rnc ? ` · RNC ${marco.clinica.rnc}` : ''}</small><h2><Icono n={info[2]} /> {info[1]}</h2><span>{titulo}</span></div>
          <p className="ck-hint ctb-noprint">{info[3]}</p></header>
        {error && !d ? <div className="ck-empty ck-empty--err"><div className="ck-empty__t">No se pudo cargar</div><div className="ck-empty__s">{String(error)}</div></div>
          : !d ? <div className="eco-esqueleto"><i /><i /><i /></div>
          : r === 'resultados' ? <VistaResultados x={d as never} /> : r === 'balance' ? <VistaBalance x={d as never} /> : r === 'balanza' ? <VistaBalanza x={d as never} />
          : r === 'flujo' ? <VistaFlujo x={d as never} /> : r === 'itbis' ? <VistaItbis x={d as never} /> : <VistaCentros x={d as never} />}
        <footer className="ctb-rep-pie">Generado el {new Date().toLocaleString('es-DO', { hour12: false })} · Ecognia</footer>
      </section>
    </div>
  );
}
