import { CLAVES_SIGNOS, SIGNOS, SISTEMAS, VIAS, categoriaImc, type DetalleConsultaHistoria } from '@ecovita/shared';
import { Icono, fecha, fechaHora, hace, nf } from '@/kit';
import { enCrm } from '../api';
import { Flecha, banderaSigno, fechaLarga, hora, svFmt } from '../util';
import '@/kit/estilos/modulos/historia.css';

/** Detalle de una consulta (Consultas.detalle del CRM): todas sus secciones, signos comparados, adendas y su cita. */
const Txt = ({ t }: { t: string | null | undefined }) => <p className="hc-pre">{t || '—'}</p>;
function Sec({ ico, t, children, cls = '' }: { ico: string; t: React.ReactNode; children: React.ReactNode; cls?: string }) {
  return <section className={`hc-ds ${cls}`}><h5><Icono n={ico} /> {t}</h5>{children}</section>;
}

export function Detalle({ r, agenda }: { r: DetalleConsultaHistoria; agenda: boolean }) {
  const c = r.consulta, prev = r.anterior, s = c.signos, q = prev?.signos;
  const meds = c.estado === 'borrador' ? c.tratamientos_borrador : r.tratamientos;
  const ex = Object.entries(c.examen_sistemas ?? {});
  const [imcT, imcC] = categoriaImc(s?.imc);
  return (
    <div className="hc-dgrid">
      <Sec ico="message-square-heart" t="Motivo de consulta"><Txt t={c.motivo_consulta} /></Sec>
      {c.enfermedad_actual && <Sec ico="notebook-pen" t="Enfermedad actual"><Txt t={c.enfermedad_actual} />{c.tiempo_evolucion && <p className="ck-muted">Tiempo de evolución: {c.tiempo_evolucion}</p>}</Sec>}
      {c.revision_sistemas && <Sec ico="list-checks" t="Revisión por sistemas"><Txt t={c.revision_sistemas} /></Sec>}
      {s && (
        <Sec ico="heart-pulse" cls="hc-ds--wide" t={<>Signos vitales {q && prev && <small>· comparados con el {fecha(prev.fecha_consulta)}</small>}</>}>
          <div className="hc-svgrid">
            {CLAVES_SIGNOS.filter((k) => s[k] != null).map((k) => {
              const f = banderaSigno(k, s[k]);
              return (
                <div key={k} className={`hc-svc${f && f !== 'ok' ? ` is-${f}` : ''}`}>
                  <small>{SIGNOS[k][0]}</small><b>{svFmt(k, s[k])} <i>{SIGNOS[k][1]}</i></b>{q && q[k] != null && <Flecha a={s[k]} b={q[k]} dec={SIGNOS[k][6]} />}
                </div>
              );
            })}
            {s.imc != null && (
              <div className={`hc-svc hc-svc--imc is-${imcC}`}><small>IMC</small><b>{nf(s.imc, 1)}</b><em>{imcT}</em>{q?.imc != null && <Flecha a={s.imc} b={q.imc} dec={1} />}</div>
            )}
          </div>
        </Sec>
      )}
      {(c.examen_fisico || ex.length > 0) && (
        <Sec ico="scan-heart" t="Examen físico">
          {c.examen_fisico && <Txt t={c.examen_fisico} />}
          {ex.length > 0 && <dl className="hc-exs">{ex.map(([k, v]) => <div key={k}><dt>{SISTEMAS[k]?.[0] ?? k}</dt><dd className="hc-pre">{v}</dd></div>)}</dl>}
        </Sec>
      )}
      {c.diagnostico_nombre && (
        <Sec ico="target" t="Diagnóstico">
          <p className="hc-dxmain">
            {c.diagnostico_cie10 && <><span className="ck-code">{c.diagnostico_cie10}</span> </>}<b>{c.diagnostico_nombre}</b>{' '}
            <span className={`ck-tag ck-tag--${c.tipo_diagnostico === 'definitivo' ? 'ok' : 'warn'}`}>{c.tipo_diagnostico === 'definitivo' ? 'Definitivo' : 'Presuntivo'}</span>
          </p>
          {c.diagnosticos_otros.length > 0 && <ul className="hc-dxl">{c.diagnosticos_otros.map((x, i) => <li key={i}>{x.cie10 && <><span className="ck-code">{x.cie10}</span> </>}{x.nombre}</li>)}</ul>}
        </Sec>
      )}
      {c.plan_tratamiento && <Sec ico="clipboard-pen-line" t="Plan de tratamiento"><Txt t={c.plan_tratamiento} /></Sec>}
      {meds.length > 0 && (
        <Sec ico="pill" t="Medicamentos indicados">
          <ul className="hc-medl">
            {meds.map((m, i) => (
              <li key={i}><b>{m.medicamento}</b> <span>{[m.dosis, VIAS[m.via ?? ''] ?? m.via, m.frecuencia, m.duracion].filter(Boolean).join(' · ')}</span>{m.indicaciones && <small>{m.indicaciones}</small>}</li>
            ))}
          </ul>
        </Sec>
      )}
      {c.indicaciones && <Sec ico="info" t="Indicaciones al paciente"><Txt t={c.indicaciones} /></Sec>}
      {c.proximo_control && <Sec ico="calendar-clock" t="Próximo control"><p><b>{fechaLarga(c.proximo_control)}</b> · {hace(c.proximo_control)}</p></Sec>}
      {c.ve_privadas && c.notas_privadas && (
        <Sec ico="lock-keyhole" cls="hc-ds--priv" t={<>Notas privadas <small>· solo tú y el superadministrador</small></>}><Txt t={c.notas_privadas} /></Sec>
      )}
      {r.adendas.length > 0 && (
        <Sec ico="message-square-plus" cls="hc-ds--wide hc-ds--ad" t="Adendas">
          <ul className="hc-adl">{r.adendas.map((a) => <li key={a.id}><div className="hc-pre">{a.texto}</div><small>{a.autor_nombre || 'Usuario'} · {fechaHora(a.created_at)}</small></li>)}</ul>
        </Sec>
      )}
      {r.cita && (
        <Sec ico="calendar-check" t="Cita de la agenda">
          <p>{fechaLarga(r.cita.fecha)} · {hora(r.cita.fecha)} · {r.cita.estudio ?? ''} <span className="ck-tag">{r.cita.estado}</span></p>
          {agenda && <a className="hc-a" href={enCrm.cita(r.cita.id)} target="_blank" rel="noopener"><Icono n="external-link" /> Abrir en la Agenda</a>}
        </Sec>
      )}
    </div>
  );
}
