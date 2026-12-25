import type { ConsultaHistoria, ExpedienteHc } from '@ecovita/shared';
import { Codigo, Icono, fecha, hace, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { AYUDA, ITEM, LISTA, ROTULO, ROTULO_LINEA, TITULO_CAJA, VACIO_CAJA } from '../clases';
import { conK, fechaLarga, paTxt, sevI } from '../util';
import { VIOLETA } from '../colores';

/** Panel derecho del modal de consulta: la consulta anterior y lo que hay que tener presente (alergias, medicación, antecedentes). */
export function Referencia({ d, p }: { d: ExpedienteHc; p: ConsultaHistoria | null }) {
  const act = d.tratamientos.filter((t) => t.activo);
  const s = p?.signos;
  const H = ({ ico, t }: { ico: string; t: string }) => <div className={cn(TITULO_CAJA, 'mt-2 first:mt-0')}><Icono n={ico} /> {t}</div>;
  const linea = 'm-0 text-xs leading-relaxed wrap-anywhere';
  return (
    <aside className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-suave p-4 xl:sticky xl:top-0 xl:self-start" aria-label="Consulta anterior">
      <H ico="history" t="Consulta anterior" />
      {p ? (
        <div className={cn(ITEM, 'flex flex-col gap-1')}>
          <b className="text-sm">{fechaLarga(p.fecha_consulta)}</b><small className={AYUDA}>{hace(p.fecha_consulta)} · {p.medico_nombre}</small>
          <div className="text-sm font-extrabold wrap-anywhere">{p.diagnostico_cie10 && <><Codigo>{p.diagnostico_cie10}</Codigo> </>}{p.diagnostico_nombre || '—'}</div>
          <p className={linea}><span className={ROTULO_LINEA}>Motivo:</span> {p.motivo_consulta || '—'}</p>
          {s && (
            <div className="flex flex-wrap gap-1.5 [&>span]:inline-flex [&>span]:items-baseline [&>span]:gap-1 [&>span]:rounded-md [&>span]:bg-suave [&>span]:px-2 [&>span]:py-0.5 [&>span]:text-xs [&>span]:font-bold [&>span]:tabular-nums">
              {s.presion_sistolica != null && <span><small className={ROTULO}>PA</small>{paTxt(s)}</span>}
              {s.frecuencia_cardiaca != null && <span><small className={ROTULO}>FC</small>{nf(s.frecuencia_cardiaca, 0)}</span>}
              {s.peso != null && <span><small className={ROTULO}>Peso</small>{nf(s.peso, 1)}</span>}
              {s.imc != null && <span><small className={ROTULO}>IMC</small>{nf(s.imc, 1)}</span>}
              {s.glucosa != null && <span><small className={ROTULO}>Gluc.</small>{nf(s.glucosa, 0)}</span>}
            </div>
          )}
          {p.plan_tratamiento && <p className={linea}><span className={ROTULO_LINEA}>Plan:</span> {p.plan_tratamiento.length > 260 ? `${p.plan_tratamiento.slice(0, 260)}…` : p.plan_tratamiento}</p>}
          {p.proximo_control && <p className={linea}><span className={ROTULO_LINEA}>Control indicado:</span> {fecha(p.proximo_control)}</p>}
        </div>
      ) : <p className={VACIO_CAJA}>Es la primera consulta de este expediente.</p>}
      <H ico="shield-alert" t="Alergias" />
      {d.alergias.length ? d.alergias.map((a) => (
        <div key={a.id} style={conK(sevI(a.severidad).c)} className="flex flex-col rounded-lg border border-k/30 border-l-4 border-l-k bg-k/5 px-3 py-1.5"><b className="text-sm">{a.agente}</b><small className={AYUDA}>{sevI(a.severidad).l} · {a.reaccion ?? ''}</small></div>
      )) : <p className={VACIO_CAJA}>{d.hc.no_aplica.includes('alergias') ? 'Niega alergias.' : 'No registradas: pregúntale al paciente.'}</p>}
      <H ico="pill" t="Medicación activa" />
      {act.length ? <ul className={LISTA}>{act.map((t) => <li key={t.id} className={ITEM}><b className="block text-sm">{t.medicamento}</b><small className={AYUDA}>{[t.dosis, t.frecuencia].filter(Boolean).join(' · ')}</small></li>)}</ul>
        : <p className={VACIO_CAJA}>Ninguna.</p>}
      {d.cronicas.length > 0 && <>
        <H ico="activity" t="Antecedentes" />
        <div className="flex flex-wrap gap-1.5">{d.cronicas.map((c) => <Insignia key={c} color={VIOLETA}>{c}</Insignia>)}</div>
      </>}
    </aside>
  );
}
