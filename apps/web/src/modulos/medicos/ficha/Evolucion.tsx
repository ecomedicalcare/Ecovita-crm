import { Link } from 'react-router-dom';
import type { PacienteMedico } from '@ecovita/shared';
import { BotonEnlace, Icono, Panel, Vacio, nf, parseDT } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { enCrm, evolucion } from '../api';
import { fechaLarga, tipoConsulta } from '../piezas';
import '@/kit/estilos/modulos/medicos.css';

/** Panel «Evolución del paciente» (md-evo): consultas cerradas de la más reciente a la primera, con los cambios de signos. */
const Delta = ({ a, b, dec = 0 }: { a: number | null; b: number | null | undefined; dec?: number }) => {
  if (a === null || b === null || b === undefined) return null;
  const x = Math.round((a - b) * 10 ** dec) / 10 ** dec;
  if (!x) return <i className="md-d">=</i>;
  return <i className={`md-d ${x > 0 ? 'is-up' : 'is-dn'}`}>{x > 0 ? '▲' : '▼'} {nf(Math.abs(x), dec)}</i>;
};

export function Evolucion({ medicoId, p, onCerrar, hc }: { medicoId: number; p: PacienteMedico | null; onCerrar: () => void; hc: boolean }) {
  const { datos: d, error } = useConsulta(`/api/medicos/${medicoId}/pacientes/${p?.id ?? 0}`, () => evolucion(medicoId, p!.id), { activa: !!p?.hcId });
  const cs = d?.consultas ?? [];
  return (
    <Panel abierto={!!p} onCerrar={onCerrar} ancho antetitulo={<><Icono n="git-commit-vertical" /> Evolución del paciente</>} nombre={p?.nombre ?? 'Paciente'}
      meta={p && <>{p.expediente && <span><Icono n="folder-heart" /> {p.expediente}</span>}{p.edad && <span><Icono n="cake" /> {p.edad}</span>}{p.telefono && <span><Icono n="phone" /> {p.telefono}</span>}</>}
      pie={p && <>
        <Link className="ck-btn ck-btn--primary" to={`/pacientes/${p.id}`}><Icono n="folder-open" /> Abrir expediente</Link>
        {hc && <BotonEnlace icono="clipboard-list" href={enCrm.hc(p.hcId, p.id)}>Historia clínica</BotonEnlace>}
      </>}>
      {!p?.hcId ? <Vacio icono="folder-plus" titulo="Sin historia clínica" detalle="Este paciente vino por cita pero aún no tiene expediente." />
        : error && !d ? <Vacio error icono="lock" titulo={error} />
          : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div>
            : (
              <>
                {!!d.alergias.length && <div className="md-evo__alg"><Icono n="shield-alert" /> {d.alergias.join(' · ')}</div>}
                {!cs.length ? <Vacio icono="stethoscope" titulo="Sin consultas cerradas" /> : (
                  <div className="md-tl">
                    {cs.map((c, i) => {
                      const prev = cs[i + 1];
                      const s = c.signos;
                      const q = prev?.signos;
                      const t = tipoConsulta(c.tipo);
                      const nuevoDx = prev && (c.cie10 || c.dx) !== (prev.cie10 || prev.dx);
                      const a = parseDT(c.fecha);
                      const b = prev ? parseDT(prev.fecha) : null;
                      const dias = a && b ? Math.round((a.getTime() - b.getTime()) / 864e5) : null;
                      return (
                        <article key={c.id} className="md-tl__i" style={{ ['--k' as string]: t.c, ['--i' as string]: i }}>
                          <span className="md-tl__dot"><Icono n={t.ico} /></span>
                          <div className="md-tl__c">
                            <header><b>{fechaLarga(c.fecha)}</b><span className="ck-tag" style={{ ['--k' as string]: t.c }}>{t.l}</span>{c.medicoId !== medicoId && c.medico && <span className="ck-muted">{c.medico}</span>}</header>
                            <h5>{c.dx ?? c.motivo ?? 'Consulta'}{c.cie10 && <> <span className="ck-code">{c.cie10}</span></>}{nuevoDx && <> <span className="ck-tag ck-tag--info">Nuevo dx</span></>}</h5>
                            {c.motivo && c.dx && <p>{c.motivo}</p>}
                            <div className="md-tl__sv">
                              {s.pas !== null && <span><small>PA</small>{nf(s.pas)}/{nf(s.pad ?? 0)} <Delta a={s.pas} b={q?.pas} /></span>}
                              {s.peso !== null && <span><small>Peso</small>{nf(s.peso, 1)} <Delta a={s.peso} b={q?.peso} dec={1} /></span>}
                              {s.imc !== null && <span><small>IMC</small>{nf(s.imc, 1)} <Delta a={s.imc} b={q?.imc} dec={1} /></span>}
                              {s.glucosa !== null && <span><small>Gluc.</small>{nf(s.glucosa)} <Delta a={s.glucosa} b={q?.glucosa} /></span>}
                            </div>
                            {c.plan && <p className="ck-muted">Plan: {c.plan.length > 160 ? `${c.plan.slice(0, 160)}…` : c.plan}</p>}
                            <small className="md-tl__gap">{!prev ? 'Primera consulta' : dias === null ? '' : `${dias} días desde la anterior`}</small>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </>
            )}
    </Panel>
  );
}
