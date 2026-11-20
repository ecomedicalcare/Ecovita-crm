import type { PulsoCert } from '@ecovita/shared';
import { Contador, Icono, nf } from '@/kit';
import { SelloApostilla } from './SelloApostilla';
import { DIAS_POR_VENCER, LISTA_TIPOS, TIPOS } from './util';

/** Pulso de certificados (certificados.php): emitidos del mes, salud de las vigencias y tipos más emitidos en 90 días. */
const SEGS = [['vigente', 'Vigentes', '#059669', 'activo'], ['por_vencer', 'Por vencer', '#d97706', 'por_vencer'],
  ['vencido', 'Vencidos', '#dc2626', 'vencido'], ['anulado', 'Anulados', '#94a3b8', 'anulado']] as const;

export function Pulso({ d, filtrar }: { d: PulsoCert | undefined; filtrar: (c: { estado?: string; tipo?: string; apostilla?: string }) => void }) {
  if (!d) return <div className="ck-card ck-pulse cx-pulse" aria-busy="true"><div className="eco-esqueleto"><i /><i /><i /></div></div>;
  const tend = d.mes_ant ? Math.round(((d.mes - d.mes_ant) / d.mes_ant) * 100) : null;
  const vt = SEGS.reduce((s, [k]) => s + d.vig[k], 0);
  const maxT = Math.max(1, ...Object.values(d.por_tipo));
  return (
    <div className="ck-card ck-pulse cx-pulse"><span className="ck-pulse__shape" aria-hidden="true" />
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Emitidos este mes</span>
        <span className="ck-big"><Contador valor={d.mes} /></span>
        <div className="ck-facts">
          {tend !== null && <span className={`ck-fact ck-fact--${tend >= 0 ? 'ok' : 'warn'}`}><Icono n={tend >= 0 ? 'trending-up' : 'trending-down'} /> <b>{tend >= 0 ? '+' : ''}{tend}%</b> vs. mes pasado</span>}
          <span className="ck-fact"><Icono n="calendar-days" /> <b>{nf(d.hoy)}</b> hoy</span>
          <span className="ck-fact"><Icono n="files" /> <b>{nf(d.total)}</b> en total</span>
        </div>
        {/* Apostillas (pedido de Carlos): cada cifra filtra la lista; los destinos del mes debajo */}
        <div className="cx-apo" role="group" aria-label="Apostillas">
          <SelloApostilla estado={d.apostilla.pendientes ? 'pendiente' : 'listo'} tam={44} animar={false} className="cx-apo__sello" />
          <div className="cx-apo__t">
            <span className="ck-lbl">Apostillas · MIREX</span>
            <div className="cx-apo__btns">
              <button type="button" onClick={() => filtrar({ apostilla: 'pendiente' })}><b>{nf(d.apostilla.pendientes)}</b> esperando</button>
              <button type="button" onClick={() => filtrar({ apostilla: 'apostillado' })}><b>{nf(d.apostilla.apostillados)}</b> apostillados</button>
              <button type="button" onClick={() => filtrar({ apostilla: 'pedida' })}><b>{nf(d.apostilla.mes)}</b> pedidas este mes</button>
            </div>
          </div>
        </div>
        {d.destinos.length > 0 && <div className="cx-dest" aria-label="Destinos del mes">
          <Icono n="plane" />{d.destinos.map((x) => <span key={x.pais}>{x.pais} <b>{x.n}</b></span>)}</div>}
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Salud de las vigencias</span>
        <div className="ck-meter cx-vigbar" role="img" aria-label="Distribución de vigencias">
          {SEGS.map(([k, l, c]) => <i key={k} style={{ background: c, width: `${vt ? Math.round((d.vig[k] / vt) * 1000) / 10 : 0}%` }} title={`${l}: ${d.vig[k]}`} />)}
        </div>
        <div className="cx-vigleg">
          {SEGS.map(([k, l, c, est]) => <button type="button" key={k} style={{ ['--k' as string]: c }} onClick={() => filtrar({ estado: est })}><span>{l}</span><b>{nf(d.vig[k])}</b></button>)}
        </div>
        {d.vig.por_vencer > 0 && <button type="button" className="cx-nudge" onClick={() => filtrar({ estado: 'por_vencer' })}>
          <Icono n="refresh-cw" /> {d.vig.por_vencer} por vencer en {DIAS_POR_VENCER} días — renuévalos con un clic</button>}
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Tipos más emitidos · 90 días</span>
        <ul className="cx-tipos">
          {LISTA_TIPOS.map((k) => { const n = d.por_tipo[k] ?? 0, t = TIPOS[k]; return (
            <li key={k}><button type="button" style={{ ['--k' as string]: t.color }} onClick={() => filtrar({ tipo: k })}>
              <Icono n={t.ico} /><span>{t.corto}</span><span className="ck-bar"><i style={{ width: `${Math.round((n / maxT) * 100)}%`, background: t.color }} /></span><b>{n}</b>
            </button></li>); })}
        </ul>
      </div>
    </div>
  );
}
