import { SISTEMAS, VIAS, svDe, type DetalleConsultaHistoria } from '@ecovita/shared';
import { Codigo, Icono, SignosVitales, fecha, fechaHora, hace } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { enCrm } from '../api';
import { ENLACE, ITEM, LISTA, PRE, ROTULO } from '../clases';
import { fechaLarga, hora } from '../util';

/** Detalle de una consulta: todas sus secciones, signos comparados, adendas y su cita. */
const Txt = ({ t }: { t: string | null | undefined }) => <p className={cn(PRE, 'text-sm leading-relaxed')}>{t || '—'}</p>;
function Sec({ ico, t, children, ancho, tono }: { ico: string; t: React.ReactNode; children: React.ReactNode; ancho?: boolean; tono?: 'privado' | 'adenda' }) {
  return (
    <section className={cn('flex min-w-0 flex-col gap-2', ancho && 'md:col-span-2',
      tono === 'privado' && 'bg-hc-privado rounded-sm border border-dashed border-border p-4',
      tono === 'adenda' && 'rounded-sm border border-info/25 bg-info/5 p-4')}>
      <h5 className="m-0 flex items-center gap-2 text-xs font-extrabold text-foreground [&>svg]:size-4 [&>svg]:text-primary dark:[&>svg]:text-primary-claro [&_small]:font-semibold [&_small]:text-muted-foreground"><Icono n={ico} /> {t}</h5>
      {children}
    </section>
  );
}

export function Detalle({ r, agenda }: { r: DetalleConsultaHistoria; agenda: boolean }) {
  const c = r.consulta, prev = r.anterior, s = c.signos, q = prev?.signos;
  const meds = c.estado === 'borrador' ? c.tratamientos_borrador : r.tratamientos;
  const ex = Object.entries(c.examen_sistemas ?? {});
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
      <Sec ico="message-square-heart" t="Motivo de consulta"><Txt t={c.motivo_consulta} /></Sec>
      {c.enfermedad_actual && <Sec ico="notebook-pen" t="Enfermedad actual"><Txt t={c.enfermedad_actual} />{c.tiempo_evolucion && <p className="m-0 text-xs text-muted-foreground">Tiempo de evolución: {c.tiempo_evolucion}</p>}</Sec>}
      {c.revision_sistemas && <Sec ico="list-checks" t="Revisión por sistemas"><Txt t={c.revision_sistemas} /></Sec>}
      {s && (
        <Sec ico="heart-pulse" ancho t={<>Signos vitales {q && prev && <small>· comparados con el {fecha(prev.fecha_consulta)}</small>}</>}>
          <SignosVitales signos={svDe('historia', s)} antes={q ? svDe('historia', q) : null} />
        </Sec>
      )}
      {(c.examen_fisico || ex.length > 0) && (
        <Sec ico="scan-heart" t="Examen físico">
          {c.examen_fisico && <Txt t={c.examen_fisico} />}
          {ex.length > 0 && <dl className="m-0 flex flex-col gap-2">{ex.map(([k, v]) => <div key={k}><dt className={ROTULO}>{SISTEMAS[k]?.[0] ?? k}</dt><dd className={cn(PRE, 'text-sm')}>{v}</dd></div>)}</dl>}
        </Sec>
      )}
      {c.diagnostico_nombre && (
        <Sec ico="target" t="Diagnóstico">
          <p className="m-0 flex flex-wrap items-center gap-2 text-sm">
            {c.diagnostico_cie10 && <Codigo>{c.diagnostico_cie10}</Codigo>}<b>{c.diagnostico_nombre}</b>{' '}
            <Insignia tono={c.tipo_diagnostico === 'definitivo' ? 'ok' : 'aviso'}>{c.tipo_diagnostico === 'definitivo' ? 'Definitivo' : 'Presuntivo'}</Insignia>
          </p>
          {c.diagnosticos_otros.length > 0 && <ul className={cn(LISTA, 'gap-1 text-sm')}>{c.diagnosticos_otros.map((x, i) => <li key={i}>{x.cie10 && <><Codigo>{x.cie10}</Codigo> </>}{x.nombre}</li>)}</ul>}
        </Sec>
      )}
      {c.plan_tratamiento && <Sec ico="clipboard-pen-line" t="Plan de tratamiento"><Txt t={c.plan_tratamiento} /></Sec>}
      {meds.length > 0 && (
        <Sec ico="pill" t="Medicamentos indicados">
          <ul className={LISTA}>
            {meds.map((m, i) => (
              <li key={i} className={cn(ITEM, 'text-sm')}><b>{m.medicamento}</b> <span className="text-muted-foreground">{[m.dosis, VIAS[m.via ?? ''] ?? m.via, m.frecuencia, m.duracion].filter(Boolean).join(' · ')}</span>{m.indicaciones && <small className="block text-xs text-muted-foreground">{m.indicaciones}</small>}</li>
            ))}
          </ul>
        </Sec>
      )}
      {c.indicaciones && <Sec ico="info" t="Indicaciones al paciente"><Txt t={c.indicaciones} /></Sec>}
      {c.proximo_control && <Sec ico="calendar-clock" t="Próximo control"><p className="m-0 text-sm"><b>{fechaLarga(c.proximo_control)}</b> · {hace(c.proximo_control)}</p></Sec>}
      {c.ve_privadas && c.notas_privadas && (
        <Sec ico="lock-keyhole" tono="privado" t={<>Notas privadas <small>· solo tú y el superadministrador</small></>}><Txt t={c.notas_privadas} /></Sec>
      )}
      {r.adendas.length > 0 && (
        <Sec ico="message-square-plus" ancho tono="adenda" t="Adendas">
          <ul className={LISTA}>{r.adendas.map((a) => <li key={a.id} className={ITEM}><div className={cn(PRE, 'text-sm')}>{a.texto}</div><small className="text-xs text-muted-foreground">{a.autor_nombre || 'Usuario'} · {fechaHora(a.created_at)}</small></li>)}</ul>
        </Sec>
      )}
      {r.cita && (
        <Sec ico="calendar-check" t="Cita de la agenda">
          <p className="m-0 flex flex-wrap items-center gap-2 text-sm">{fechaLarga(r.cita.fecha)} · {hora(r.cita.fecha)} · {r.cita.estudio ?? ''} <Insignia>{r.cita.estado}</Insignia></p>
          {agenda && <a className={cn(ENLACE, 'pointer-coarse:min-h-12')} href={enCrm.cita(r.cita.id)} target="_blank" rel="noopener"><Icono n="external-link" /> Abrir en la Agenda</a>}
        </Sec>
      )}
    </div>
  );
}
