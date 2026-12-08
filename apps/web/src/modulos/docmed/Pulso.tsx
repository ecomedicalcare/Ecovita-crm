import type { ResumenDocs, TipoDoc } from '@ecovita/shared';
import { Skeleton } from '@/components/ui/skeleton';
import { Icono, nf } from '@/kit';

/**
 * Pulso (indicaciones.php): emitidos este mes con su reparto por tipo, la serie de los últimos 30 días (barras
 * apiladas por tipo) y la vigencia de los últimos 120 días. Se actualiza solo cada 30 segundos.
 */
export function Pulso({ r, tipos }: { r: ResumenDocs | undefined; tipos: TipoDoc[] }) {
  if (!r) return <PulsoCargando />;
  const ts = tipos.filter((t) => r.serie.series[t.clave]);
  const tot = r.serie.labels.map((_, i) => ts.reduce((a, t) => a + (r.serie.series[t.clave]![i] ?? 0), 0));
  const max = Math.max(1, ...tot);
  const v = r.vigencia, vt = Math.max(1, v.vigentes + v.pronto + v.vencidas + v.anuladas);
  return (
    <section className="dm-pulso ck-card" aria-label="Pulso">
      <div className="dm-pulso__c">
        <span className="dm-lbl">Emitidos este mes</span>
        <b className="dm-big">{nf(r.mes)}</b>
        <div className="dm-facts">{ts.filter((t) => r.mes_por_tipo[t.clave]).map((t) => <span key={t.clave} style={{ ['--k' as string]: t.color }}><i />{t.label} <b>{r.mes_por_tipo[t.clave]}</b></span>)}</div>
        <p className="dm-nota"><Icono n="calendar-days" /> Hoy {r.hoy} · 7 días {r.semana} · {r.pacientes_mes} paciente{r.pacientes_mes === 1 ? '' : 's'}{r.controlados_mes ? ` · ${r.controlados_mes} controlado${r.controlados_mes === 1 ? '' : 's'}` : ''}</p>
      </div>
      <div className="dm-pulso__c">
        <span className="dm-lbl">Últimos 30 días</span>
        {tot.some(Boolean) ? (
          <div className="dm-serie" role="img" aria-label="Documentos emitidos por día y tipo">
            {r.serie.labels.map((d, i) => (
              <span key={d} className="dm-serie__b" title={`${d.split('-').reverse().join('/')} · ${tot[i]} documento${tot[i] === 1 ? '' : 's'}`} style={{ ['--h' as string]: `${(tot[i]! / max) * 100}%`, ['--i' as string]: i }}>
                {ts.map((t) => r.serie.series[t.clave]![i] ? <i key={t.clave} style={{ flexGrow: r.serie.series[t.clave]![i], background: t.color }} /> : null)}
              </span>))}
          </div>) : <p className="dm-vacio">Sin documentos en los últimos 30 días.</p>}
        {r.top_meds.length > 0 && <p className="dm-nota"><Icono n="pill" /> Más recetados: {r.top_meds.map((m) => `${m.n} (${m.c})`).join(' · ')}</p>}
      </div>
      <div className="dm-pulso__c">
        <span className="dm-lbl">Vigencia · últimos 120 días</span>
        <div className="dm-meter" role="img" aria-label="Documentos por vigencia">
          {([['vigentes', '#0d9488'], ['pronto', '#d97706'], ['vencidas', '#94a3b8'], ['anuladas', '#dc2626']] as const).map(([k, c]) => <i key={k} style={{ width: `${(v[k] / vt) * 100}%`, background: c }} />)}
        </div>
        <div className="dm-leyenda">
          <span style={{ ['--k' as string]: '#0d9488' }}>Vigentes <b>{v.vigentes}</b></span><span style={{ ['--k' as string]: '#d97706' }}>Vencen ≤ 5 d <b>{v.pronto}</b></span>
          <span style={{ ['--k' as string]: '#94a3b8' }}>Vencidas <b>{v.vencidas}</b></span><span style={{ ['--k' as string]: '#dc2626' }}>Anuladas <b>{v.anuladas}</b></span>
        </div>
      </div>
    </section>
  );
}

/** Mientras llega el resumen: las mismas tres columnas con el alto del pulso real, para que lo de abajo no salte
 *  al llegar los datos (plan de rendimiento, fase 2). */
const BARRA = 'animate-none animable:animate-pulse bg-foreground/8 dark:bg-foreground/12';
function PulsoCargando() {
  return (
    <section className="dm-pulso ck-card" aria-label="Pulso" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="dm-pulso__c">
          <Skeleton className={`${BARRA} h-3 w-1/2`} />
          <Skeleton className={`${BARRA} mt-2 h-10 w-1/3`} />
          <Skeleton className={`${BARRA} mt-2 h-4 w-3/4`} />
        </div>
      ))}
    </section>
  );
}

