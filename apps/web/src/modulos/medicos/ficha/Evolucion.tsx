import type { PacienteMedico } from '@ecovita/shared';
import { Aviso } from '@/components/ecognia/Bloques';
import { CajaIcono, Insignia } from '@/components/ecognia/Insignias';
import { BotonEnlace, Cargando, Codigo, Icono, Panel, Vacio, nf, parseDT } from '@/kit';
import { cn } from '@/lib/utils';
import { useConsulta } from '@/lib/consulta';
import { enCrm, evolucion } from '../api';
import { fechaLarga, tipoConsulta } from '../piezas';

/** Panel «Evolución del paciente»: consultas cerradas de la más reciente a la primera, con los cambios de signos. */
const Delta = ({ a, b, dec = 0 }: { a: number | null; b: number | null | undefined; dec?: number }) => {
  if (a === null || b === null || b === undefined) return null;
  const x = Math.round((a - b) * 10 ** dec) / 10 ** dec;
  if (!x) return <i className="text-xs text-muted-foreground not-italic">=</i>;
  return <i className={cn('text-xs not-italic', x > 0 ? 'text-destructive-texto' : 'text-ok-texto')}>{x > 0 ? '▲' : '▼'} {nf(Math.abs(x), dec)}</i>;
};

export function Evolucion({ medicoId, p, onCerrar, hc }: { medicoId: number; p: PacienteMedico | null; onCerrar: () => void; hc: boolean }) {
  const { datos: d, error } = useConsulta(`/api/medicos/${medicoId}/pacientes/${p?.id ?? 0}`, () => evolucion(medicoId, p!.id), { activa: !!p?.hcId });
  const cs = d?.consultas ?? [];
  return (
    <Panel abierto={!!p} onCerrar={onCerrar} ancho antetitulo={<><Icono n="git-commit-vertical" /> Evolución del paciente</>} nombre={p?.nombre ?? 'Paciente'}
      meta={p && <>{p.expediente && <span><Icono n="folder-heart" /> {p.expediente}</span>}{p.edad && <span><Icono n="cake" /> {p.edad}</span>}{p.telefono && <span><Icono n="phone" /> {p.telefono}</span>}</>}
      pie={p && <>
        <BotonEnlace variante="primary" icono="folder-open" href={`/pacientes/${p.id}`}>Abrir expediente</BotonEnlace>
        {hc && <BotonEnlace icono="clipboard-list" href={enCrm.hc(p.hcId, p.id)}>Historia clínica</BotonEnlace>}
      </>}>
      {!p?.hcId ? <Vacio icono="folder-plus" titulo="Sin historia clínica" detalle="Este paciente vino por cita pero aún no tiene expediente." />
        : error && !d ? <Vacio error icono="lock" titulo={error} />
          : !d ? <Cargando n={2} />
            : (
              <>
                {!!d.alergias.length && <Aviso tono="peligro" icono="shield-alert" titulo="Alergias">{d.alergias.join(' · ')}</Aviso>}
                {!cs.length ? <Vacio icono="stethoscope" titulo="Sin consultas cerradas" /> : (
                  <ol className="relative m-0 mt-4 grid list-none gap-4 p-0 before:absolute before:inset-y-2 before:left-4 before:w-0.5 before:bg-border">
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
                        <li key={c.id} className="relative grid grid-cols-md-linea gap-3">
                          <CajaIcono icono={t.ico} className="z-10 bg-card" />
                          <article className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-card px-3 py-2">
                            <header className="flex flex-wrap items-center gap-2"><b>{fechaLarga(c.fecha)}</b><Insignia color={t.c}>{t.l}</Insignia>{c.medicoId !== medicoId && c.medico && <span className="text-sm text-muted-foreground">{c.medico}</span>}</header>
                            <h4 className="m-0 text-sm font-semibold">{c.dx ?? c.motivo ?? 'Consulta'}{c.cie10 && <> <Codigo>{c.cie10}</Codigo></>}{nuevoDx && <> <Insignia tono="info">Nuevo dx</Insignia></>}</h4>
                            {c.motivo && c.dx && <p className="m-0 text-sm">{c.motivo}</p>}
                            <div className="flex flex-wrap gap-2 text-sm [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1 [&>span]:rounded-md [&>span]:bg-muted [&>span]:px-2 [&>span]:py-0.5 [&_small]:text-muted-foreground">
                              {s.pas !== null && <span><small>PA</small>{nf(s.pas)}/{nf(s.pad ?? 0)} <Delta a={s.pas} b={q?.pas} /></span>}
                              {s.peso !== null && <span><small>Peso</small>{nf(s.peso, 1)} <Delta a={s.peso} b={q?.peso} dec={1} /></span>}
                              {s.imc !== null && <span><small>IMC</small>{nf(s.imc, 1)} <Delta a={s.imc} b={q?.imc} dec={1} /></span>}
                              {s.glucosa !== null && <span><small>Gluc.</small>{nf(s.glucosa)} <Delta a={s.glucosa} b={q?.glucosa} /></span>}
                            </div>
                            {c.plan && <p className="m-0 text-sm text-muted-foreground">Plan: {c.plan.length > 160 ? `${c.plan.slice(0, 160)}…` : c.plan}</p>}
                            <small className="text-xs text-muted-foreground">{!prev ? 'Primera consulta' : dias === null ? '' : `${dias} días desde la anterior`}</small>
                          </article>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </>
            )}
    </Panel>
  );
}
