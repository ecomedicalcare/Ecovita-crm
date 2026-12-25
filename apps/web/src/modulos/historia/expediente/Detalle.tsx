import { CLAVES_SIGNOS, SIGNOS, SISTEMAS, VIAS, categoriaImc, type DetalleConsultaHistoria } from '@ecovita/shared';
import { Codigo, Icono, fecha, fechaHora, hace, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { enCrm } from '../api';
import { ENLACE, ITEM, LISTA, PRE, ROTULO } from '../clases';
import { Flecha, banderaSigno, fechaLarga, hora, svFmt } from '../util';

/** Detalle de una consulta: todas sus secciones, signos comparados, adendas y su cita. */
const Txt = ({ t }: { t: string | null | undefined }) => <p className={cn(PRE, 'text-sm leading-relaxed')}>{t || '—'}</p>;
function Sec({ ico, t, children, ancho, tono }: { ico: string; t: React.ReactNode; children: React.ReactNode; ancho?: boolean; tono?: 'privado' | 'adenda' }) {
  return (
    <section className={cn('flex min-w-0 flex-col gap-2', ancho && 'md:col-span-2',
      tono === 'privado' && 'bg-hc-privado rounded-lg border border-dashed border-border p-3',
      tono === 'adenda' && 'rounded-lg border border-info/25 bg-info/5 p-3')}>
      <h5 className="m-0 flex items-center gap-2 text-xs font-extrabold text-foreground [&>svg]:size-4 [&>svg]:text-primary dark:[&>svg]:text-primary-claro [&_small]:font-semibold [&_small]:text-muted-foreground"><Icono n={ico} /> {t}</h5>
      {children}
    </section>
  );
}
const TONO_SV: Record<string, string> = { alto: 'border-destructive/35 bg-destructive/5', bajo: 'border-info/35 bg-info/5', danger: 'border-destructive/35 bg-destructive/5', warn: 'border-aviso/35 bg-aviso/5', ok: 'border-ok/30 bg-ok/5' };

export function Detalle({ r, agenda }: { r: DetalleConsultaHistoria; agenda: boolean }) {
  const c = r.consulta, prev = r.anterior, s = c.signos, q = prev?.signos;
  const meds = c.estado === 'borrador' ? c.tratamientos_borrador : r.tratamientos;
  const ex = Object.entries(c.examen_sistemas ?? {});
  const [imcT, imcC] = categoriaImc(s?.imc);
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-4 md:grid-cols-2">
      <Sec ico="message-square-heart" t="Motivo de consulta"><Txt t={c.motivo_consulta} /></Sec>
      {c.enfermedad_actual && <Sec ico="notebook-pen" t="Enfermedad actual"><Txt t={c.enfermedad_actual} />{c.tiempo_evolucion && <p className="m-0 text-xs text-muted-foreground">Tiempo de evolución: {c.tiempo_evolucion}</p>}</Sec>}
      {c.revision_sistemas && <Sec ico="list-checks" t="Revisión por sistemas"><Txt t={c.revision_sistemas} /></Sec>}
      {s && (
        <Sec ico="heart-pulse" ancho t={<>Signos vitales {q && prev && <small>· comparados con el {fecha(prev.fecha_consulta)}</small>}</>}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {CLAVES_SIGNOS.filter((k) => s[k] != null).map((k) => {
              const f = banderaSigno(k, s[k]);
              return (
                <div key={k} className={cn('flex min-w-0 flex-col gap-0.5 rounded-lg border px-3 py-2', f && f !== 'ok' ? TONO_SV[f] : 'border-border bg-card')}>
                  <small className={ROTULO}>{SIGNOS[k][0]}</small><b className="text-base tabular-nums">{svFmt(k, s[k])} <i className="text-xs font-semibold not-italic text-muted-foreground">{SIGNOS[k][1]}</i></b>{q && q[k] != null && <Flecha a={s[k]} b={q[k]} dec={SIGNOS[k][6]} />}
                </div>
              );
            })}
            {s.imc != null && (
              <div className={cn('flex min-w-0 flex-col gap-0.5 rounded-lg border px-3 py-2', TONO_SV[imcC] ?? 'border-border bg-card')}><small className={ROTULO}>IMC</small><b className="text-base tabular-nums">{nf(s.imc, 1)}</b><em className="text-xs not-italic text-muted-foreground">{imcT}</em>{q?.imc != null && <Flecha a={s.imc} b={q.imc} dec={1} />}</div>
            )}
          </div>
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
