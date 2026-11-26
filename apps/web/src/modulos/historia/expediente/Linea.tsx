import { Link } from 'react-router-dom';
import { ESTADOS_NOTA, EVOLUCIONES, type ConsultaHistoria, type EstadoNota, type EvolNota, type ExpedienteHc, type MedConsulta } from '@ecovita/shared';
import { Boton, Icono, hace, nf } from '@/kit';
import { Flecha, banderaSigno, dias, fechaLarga, hora, lapso, paTxt, tipoI } from '../util';
import '@/kit/estilos/modulos/historia.css';

/**
 * Línea de tiempo acumulativa (Tl del CRM): cada consulta con su fecha, tipo, diagnóstico (y si es nuevo), motivo, lo que
 * cambió en los signos respecto de la anterior, medicamentos, plan y acciones; entre una y otra, el tiempo que pasó.
 */
interface Cambio { k: string; v: string; prev: number | null | undefined; act: number | null | undefined; dec: number; f: string }
function cambios(c: ConsultaHistoria, prev: ConsultaHistoria | undefined): Cambio[] {
  const s = c.signos, q = prev?.signos;
  if (!s) return [];
  const out: Cambio[] = [];
  if (s.presion_sistolica) {
    const alto = banderaSigno('presion_sistolica', s.presion_sistolica) === 'alto' || banderaSigno('presion_diastolica', s.presion_diastolica) === 'alto';
    out.push({ k: 'PA', v: `${paTxt(s)} mmHg`, prev: q?.presion_sistolica, act: s.presion_sistolica, dec: 0, f: alto ? 'alto' : '' });
  }
  for (const [k, l, u, dec] of [['peso', 'Peso', 'kg', 1], ['imc', 'IMC', '', 1], ['glucosa', 'Glucosa', 'mg/dL', 0], ['frecuencia_cardiaca', 'FC', 'lpm', 0]] as const) {
    const v = s[k];
    if (v == null) continue;
    const f = k === 'imc' ? (v >= 30 ? 'alto' : '') : banderaSigno(k, v) === 'ok' ? '' : banderaSigno(k, v);
    out.push({ k: l, v: `${nf(v, dec)}${u ? ` ${u}` : ''}`, prev: q?.[k], act: v, dec, f });
  }
  return out;
}

export const medsDe = (d: ExpedienteHc, c: ConsultaHistoria): MedConsulta[] =>
  c.estado === 'borrador' ? c.tratamientos_borrador : d.tratamientos.filter((t) => Number(t.consulta_id) === c.id);

interface Acciones { editar: (id: number) => void; ver: (id: number) => void; comparar: (id: number) => void }

export function Linea({ d, max, a }: { d: ExpedienteHc; max?: number; a: Acciones }) {
  const cons = d.consultas;
  const ls = max ? cons.slice(0, max) : cons;
  return (
    <>
      {ls.map((c, i) => {
        const prev = cons.slice(cons.indexOf(c) + 1).find((x) => x.estado === 'cerrada');
        const sig = i > 0 ? ls[i - 1] : null;
        const gap = sig ? dias(sig.fecha_consulta, c.fecha_consulta) : null;
        const t = tipoI(c.tipo_consulta);
        const borr = c.estado === 'borrador';
        const ch = cambios(c, prev);
        const meds = medsDe(d, c);
        const dxNuevo = !!prev && !!c.diagnostico_nombre && (c.diagnostico_cie10 || c.diagnostico_nombre) !== (prev.diagnostico_cie10 || prev.diagnostico_nombre);
        return (
          <div key={c.id}>
            {gap != null && <div className="hc-tl__gap"><Icono n="hourglass" /> {lapso(gap)} entre consultas</div>}
            <article className={`hc-tl${borr ? ' is-draft' : ''}`} style={{ ['--k' as string]: t.c, ['--i' as string]: Math.min(i, 12) }}>
              <span className="hc-tl__dot"><Icono n={t.ico} /></span>
              <div className="hc-tl__card">
                <header className="hc-tl__h">
                  <b>{fechaLarga(c.fecha_consulta)}</b><span className="ck-muted">{hora(c.fecha_consulta)} · {hace(c.fecha_consulta)}</span>
                  <span className="ck-tag" style={{ ['--k' as string]: t.c }}>{t.l}</span>
                  {borr && <span className="ck-tag ck-tag--warn"><Icono n="file-pen-line" /> Borrador</span>}
                  {i === 0 && !borr && <span className="ck-tag ck-tag--ok">Más reciente</span>}
                </header>
                <h4 className="hc-tl__dx">
                  {c.diagnostico_nombre || <span className="ck-muted">Sin diagnóstico aún</span>}
                  {c.diagnostico_cie10 && <> <span className="ck-code">{c.diagnostico_cie10}</span></>}
                  {dxNuevo && <> <span className="ck-tag ck-tag--info">Nuevo diagnóstico</span></>}
                </h4>
                <p className="hc-tl__m"><span>Motivo:</span> {c.motivo_consulta || '—'}</p>
                {ch.length > 0 && (
                  <div className="hc-tl__ch">
                    {ch.map((x) => <span key={x.k} className={`hc-chg${x.f ? ` is-${x.f}` : ''}`}><small>{x.k}</small><b>{x.v}</b><Flecha a={x.act} b={x.prev} dec={x.dec} /></span>)}
                  </div>
                )}
                {meds.length > 0 && <div className="hc-tl__meds"><Icono n="pill" /> {meds.map((m) => m.medicamento).join(' · ')}</div>}
                {!borr && (c.notas_evolucion?.length ?? 0) > 0 && <div className="hc-tl__notas"><Icono n="notebook-pen" /> <span>Evolución:</span>
                  {c.notas_evolucion.map((x) => { const e = ESTADOS_NOTA[x.estado as EstadoNota] ?? ESTADOS_NOTA.borrador, ev = x.evolucion ? EVOLUCIONES[x.evolucion as EvolNota] : null;
                    return <Link key={x.id} className="hc-tl__nota" to={`/notas-evolucion/${x.id}`} style={{ ['--k' as string]: ev?.color ?? e.color }} title={`${x.codigo} · ${e.t}${ev ? ` · ${ev.t}` : ''}`}>
                      {ev && <Icono n={ev.ico} />} {x.fecha.split('-').reverse().join('/')}</Link>; })}
                  <Link className="hc-tl__nota is-mas" to={`/notas-evolucion/consulta/${c.id}`}>Ver episodio</Link></div>}
                {c.plan_tratamiento && <p className="hc-tl__p"><span>Plan:</span> {c.plan_tratamiento.length > 220 ? `${c.plan_tratamiento.slice(0, 220)}…` : c.plan_tratamiento}</p>}
                <footer className="hc-tl__f">
                  <span className="hc-tl__who"><Icono n="stethoscope" /> {c.medico_nombre || 'Sin médico'}{c.especialidad ? ` · ${c.especialidad}` : ''}</span>
                  <span className="hc-tl__acts">
                    {c.puede_editar && <Boton variante="soft" tamano="sm" icono="pencil" onClick={() => a.editar(c.id)}>Continuar</Boton>}
                    <Boton variante="ghost" tamano="sm" icono="eye" onClick={() => a.ver(c.id)}>Detalle</Boton>
                    {prev && !borr && <Boton variante="ghost" tamano="sm" icono="git-compare-arrows" onClick={() => a.comparar(c.id)}>Cambios</Boton>}
                  </span>
                </footer>
              </div>
            </article>
          </div>
        );
      })}
    </>
  );
}
