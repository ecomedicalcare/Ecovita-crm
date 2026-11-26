import { Link } from 'react-router-dom';
import { colorEmp, inicialesEmp, type FiltrosEmp, type PulsoEmp } from '@ecovita/shared';
import { Contador, Icono, nf } from '@/kit';
import '@/kit/estilos/modulos/empresas.css';

/** «Pulso de salud ocupacional» (RONDA 12): empresas, evaluaciones de 12 semanas y las más evaluadas en 90 días. */
export function Pulso({ d, filtrar }: { d: PulsoEmp | undefined; filtrar: (c: Partial<FiltrosEmp>) => void }) {
  const mx = Math.max(1, ...(d?.semanas ?? [0])), mt = Math.max(1, d?.top[0]?.n ?? 1);
  return (
    <div className="ck-card ck-pulse emp-pulse" aria-busy={!d}>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Empresas registradas</span>
        <span className="ck-big"><Contador valor={d?.total ?? 0} /></span>
        <div className="ck-facts">
          <button type="button" className="ck-fact ck-fact--ok emp-fact" onClick={() => filtrar({ activo: '1', correo: '' })}><Icono n="circle-check" /> <b>{nf(d?.activas ?? 0)}</b> activas</button>
          <button type="button" className="ck-fact emp-fact" onClick={() => filtrar({ activo: '0', correo: '' })}><Icono n="circle-pause" /> <b>{nf((d?.total ?? 0) - (d?.activas ?? 0))}</b> inactivas</button>
          {!!d?.sin_correo && <button type="button" className="ck-fact ck-fact--warn emp-fact" title="Sin correo no se les puede enviar el reporte"
            onClick={() => filtrar({ correo: 'no', activo: '1' })}><Icono n="mail-x" /> <b>{nf(d.sin_correo)}</b> sin correo</button>}
        </div>
        <div className="ck-note"><Icono n="hard-hat" /> <b>{nf(d?.vinculados ?? 0)}</b> empleados vinculados</div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Evaluaciones a empresas · 12 semanas</span>
        <div className="emp-spark" role="img" aria-label="Evaluaciones por semana en las últimas 12 semanas">
          {(d?.semanas ?? Array(12).fill(0)).map((n, i) => (
            <span key={i} className={`emp-spark__b${i === 11 ? ' is-now' : ''}`} style={{ ['--h' as string]: `${Math.round((n * 100) / mx)}%`, ['--i' as string]: i }}
              title={`${i === 11 ? 'Esta semana' : `Hace ${11 - i} semana${11 - i === 1 ? '' : 's'}`}: ${n}`}><i /></span>
          ))}
        </div>
        <div className="ck-legend"><span style={{ ['--k' as string]: 'var(--ck-acc)' }}><b>{nf(d?.eval_90 ?? 0)}</b> en 90 días</span>
          <span style={{ ['--k' as string]: '#059669' }}><b>{nf(d?.fin_90 ?? 0)}</b> finalizadas</span></div>
      </div>
      <div className="ck-pulse__cell">
        <span className="ck-lbl">Más evaluadas · 90 días</span>
        {d && !d.top.length ? <p className="emp-muted emp-top__vacio">Sin evaluaciones a empresas en los últimos 90 días.</p> : (
          <ol className="emp-top">
            {(d?.top ?? []).map((t, i) => (
              <li key={t.id} style={{ ['--i' as string]: i }}><Link to={`/empresas/${t.id}`}>
                <span className="emp-top__av" style={{ ['--k' as string]: colorEmp(t.id) }}>{inicialesEmp(t.nombre)}</span>
                <span className="emp-top__t"><b>{t.nombre}</b><span className="emp-top__bar"><i style={{ width: `${Math.round((t.n * 100) / mt)}%` }} /></span></span>
                <span className="emp-top__n">{t.n}</span></Link></li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
