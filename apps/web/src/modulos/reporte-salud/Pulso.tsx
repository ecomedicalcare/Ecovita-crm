import { CLASIF_RS, ESCALA_INDICE, ORDEN_CLASIF, type AnteriorRs, type DatosRs } from '@ecovita/shared';
import { Icono, nf } from '@/kit';
import type { EmpresaRs } from './api';
import { contador } from './cuenta';
import { Delta, txtAnterior } from './Tendencia';

/**
 * «Estado de salud del personal» (pulso de reporte-salud.php): índice de salud empresarial con su escala, personal
 * evaluado con la distribución por clasificación, y seguimiento (cobertura de la plantilla, urgentes, en seguimiento y
 * con estudios pendientes). Los atajos bajan a la sección o filtran el listado. Con un período elegido, cada dato se
 * compara con el período anterior de la misma duración (M7).
 */
export function PulsoRs({ d, empresa, anterior, irPrioritarios, irPendientes }: { d: DatosRs; empresa: EmpresaRs | null; anterior?: AnteriorRs | null; irPrioritarios: () => void; irPendientes: () => void }) {
  const pct = (n: number) => (d.total ? Math.round((n * 100) / d.total) : 0);
  const c = contador(d);
  const ind = d.indice;
  const seguimiento = d.prioritarios.length - d.urgentes;
  const p1 = (n: number) => (d.total ? Math.round((n * 1000) / d.total) / 10 : 0), dp = (a: number, b: number) => Math.round((a - b) * 10) / 10;
  return (
    <div className="ck-card ck-pulse rs-pulso">
      <span className="ck-pulse__shape" />
      <div className="ck-pulse__cell rs-indice">
        <span className="ck-lbl">Índice de salud empresarial</span>
        <div className="rs-gauge" style={{ ['--v' as string]: ind?.valor ?? 0, ['--c' as string]: ind?.color ?? '#94a3b8' }} role="img"
          aria-label={ind ? `Índice de salud ${ind.valor} de 100: ${ind.nivel}` : 'Índice sin datos'}>
          <b>{ind ? ind.valor : '—'}</b><span>{ind ? ind.nivel : 'Sin datos'}</span>
        </div>
        <div className="rs-escala" title="Combina la proporción de personal sano, tratado, referido y enfermo sin tratamiento en un indicador de 0 a 100 (los pesos se ajustan en «Umbrales»).">
          {[...ESCALA_INDICE].reverse().map(([, n, r, c]) => <span key={n} className={`rs-escala__i${ind?.nivel === n ? ' is-on' : ''}`} style={{ ['--c' as string]: c }}><b>{n}</b><small>{r}</small></span>)}
        </div>
        {anterior && ind && anterior.indice != null && <p className="rs-ant"><Delta v={dp(ind.valor, anterior.indice)} /> {txtAnterior(anterior)} (índice {nf(anterior.indice)}, {nf(anterior.total)} evaluados)</p>}
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Personal evaluado</span>
        <span className="ck-big">{nf(d.total)}</span>
        <div className="ck-meter rs-meter" role="img" aria-label="Distribución por clasificación">
          {ORDEN_CLASIF.map((k) => <i key={k} style={{ width: `${pct(d.kpi[k])}%`, background: CLASIF_RS[k].color }} title={`${CLASIF_RS[k].plural}: ${c.txt(d.kpi[k])}`} />)}
        </div>
        <div className="rs-dist">
          {ORDEN_CLASIF.map((k) => <div key={k} className="rs-dist__i" style={{ ['--k' as string]: CLASIF_RS[k].color }}>
            <Icono n={CLASIF_RS[k].ico} /><b>{c.txt(d.kpi[k])}</b><span>{CLASIF_RS[k].plural}</span><small>{c.oculto(d.kpi[k]) ? '' : `${pct(d.kpi[k])}%`}</small>
            {anterior && !c.oculto(d.kpi[k]) && <Delta v={dp(p1(d.kpi[k]), anterior.pct[k])} bueno={k === 'sano' || k === 'tratado'} sufijo=" pp" />}</div>)}
        </div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Seguimiento</span>
        {d.cobertura != null && <div className={`ck-ringwrap rs-cob${d.cobertura > 100 ? ' is-warn' : ''}`}>
          <span className="ck-ring" style={{ ['--ck-p' as string]: Math.min(100, Math.round(d.cobertura)) }}><b>{Math.round(d.cobertura)}%</b></span>
          <span className="ck-ringwrap__t"><b>Cobertura</b><small>{empresa?.plantilla ? `${nf(d.total)} de ${nf(empresa.plantilla)} empleados evaluados` : 'de la plantilla de la empresa'}{d.cobertura > 100 ? ' · revisa la plantilla de la empresa' : ''}</small></span>
        </div>}
        <div className="rs-seg">
          <button type="button" className={`rs-seg__i${d.urgentes ? ' is-alert' : ''}`} style={{ ['--k' as string]: '#dc2626' }} onClick={irPrioritarios}><Icono n="siren" /><b>{c.txt(d.urgentes)}</b><span>urgente{d.urgentes === 1 ? '' : 's'}</span></button>
          <button type="button" className="rs-seg__i" style={{ ['--k' as string]: '#d97706' }} onClick={irPrioritarios}><Icono n="search-check" /><b>{c.txt(seguimiento)}</b><span>en seguimiento</span></button>
          <button type="button" className="rs-seg__i" style={{ ['--k' as string]: '#7c3aed' }} onClick={irPendientes}><Icono n="flask-conical" /><b>{c.txt(d.kpi.pendientes)}</b><span>con estudios pendientes</span></button>
        </div>
      </div>
    </div>
  );
}
