import { Link } from 'react-router-dom';
import { ESTADOS_NOTA, EVOLUCIONES, type ConsultaHistoria, type EstadoNota, type EvolNota, type ExpedienteHc, type MedConsulta } from '@ecovita/shared';
import { Boton, Codigo, Icono, hace, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { ROTULO, ROTULO_LINEA } from '../clases';
import { Flecha, banderaSigno, conK, dias, fechaLarga, hora, lapso, paTxt, tipoI } from '../util';
import { ROSA } from '../colores';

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
            {gap != null && <div className="mt-0 mb-2 ml-14 flex items-center gap-1 text-2xs font-bold text-muted-foreground max-md:ml-11 [&>svg]:size-3.5"><Icono n="hourglass" /> {lapso(gap)} entre consultas</div>}
            <article style={conK(t.c)} className="relative mb-1 grid grid-cols-hc-linea gap-3 animable:animate-pac-entra max-md:grid-cols-hc-linea-chica max-md:gap-2">
              <span className={cn('hc-gota hc-punto relative z-1 mt-2 grid size-10 place-items-center max-md:size-9',
                borr ? 'border-2 border-dashed border-aviso bg-card text-aviso-texto' : 'hc-lleno')}><Icono n={t.ico} /></span>
              <div className={cn('min-w-0 rounded-xl border px-4 pt-3 pb-3 transition-shadow hover:shadow-suave',
                borr ? 'border-dashed border-aviso/45 bg-aviso/5' : 'border-border bg-suave')}>
                <header className="flex flex-wrap items-center gap-2 text-xs">
                  <b className="text-sm">{fechaLarga(c.fecha_consulta)}</b><span className="text-muted-foreground">{hora(c.fecha_consulta)} · {hace(c.fecha_consulta)}</span>
                  <Insignia color={t.c}>{t.l}</Insignia>
                  {borr && <Insignia tono="aviso" icono="file-pen-line">Borrador</Insignia>}
                  {i === 0 && !borr && <Insignia tono="ok">Más reciente</Insignia>}
                </header>
                <h4 className="mt-2 mb-1 text-base leading-snug font-extrabold wrap-anywhere">
                  {c.diagnostico_nombre || <span className="font-semibold text-muted-foreground">Sin diagnóstico aún</span>}
                  {c.diagnostico_cie10 && <> <Codigo>{c.diagnostico_cie10}</Codigo></>}
                  {dxNuevo && <> <Insignia tono="info">Nuevo diagnóstico</Insignia></>}
                </h4>
                <p className="my-1 text-sm leading-relaxed wrap-anywhere"><span className={ROTULO_LINEA}>Motivo:</span> {c.motivo_consulta || '—'}</p>
                {ch.length > 0 && (
                  <div className="mt-2 mb-1 flex flex-wrap gap-2">
                    {ch.map((x) => (
                      <span key={x.k} className={cn('inline-flex items-baseline gap-1.5 rounded-lg border px-2.5 py-1 text-xs',
                        x.f === 'alto' ? 'border-destructive/35 bg-destructive/5' : x.f === 'bajo' ? 'border-info/35 bg-info/5' : 'border-border bg-card')}>
                        <small className={ROTULO}>{x.k}</small>
                        <b className={cn('tabular-nums', x.f === 'alto' && 'text-destructive-texto', x.f === 'bajo' && 'text-info-texto')}>{x.v}</b>
                        <Flecha a={x.act} b={x.prev} dec={x.dec} />
                      </span>
                    ))}
                  </div>
                )}
                {meds.length > 0 && <div style={conK(ROSA)} className="my-1 flex flex-wrap items-center gap-1.5 text-xs font-bold text-k [&>svg]:size-3.5"><Icono n="pill" /> <span className="text-foreground">{meds.map((m) => m.medicamento).join(' · ')}</span></div>}
                {!borr && (c.notas_evolucion?.length ?? 0) > 0 && <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground"><Icono n="notebook-pen" /> <span>Evolución:</span>
                  {c.notas_evolucion.map((x) => { const e = ESTADOS_NOTA[x.estado as EstadoNota] ?? ESTADOS_NOTA.borrador, ev = x.evolucion ? EVOLUCIONES[x.evolucion as EvolNota] : null;
                    return <Link key={x.id} style={conK(ev?.color ?? e.color)} to={`/notas-evolucion/${x.id}`} title={`${x.codigo} · ${e.t}${ev ? ` · ${ev.t}` : ''}`}
                      className="inline-flex min-h-6 items-center gap-1 rounded-full border border-k/30 bg-k/10 px-2 font-bold text-foreground no-underline pointer-coarse:min-h-12 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&>svg]:size-3.5 [&>svg]:text-k">
                      {ev && <Icono n={ev.ico} />} {x.fecha.split('-').reverse().join('/')}</Link>; })}
                  <Link className="inline-flex min-h-6 items-center px-1 font-bold text-primary underline underline-offset-2 pointer-coarse:min-h-12 dark:text-primary-claro" to={`/notas-evolucion/consulta/${c.id}`}>Ver episodio</Link></div>}
                {c.plan_tratamiento && <p className="my-1 text-sm leading-relaxed wrap-anywhere"><span className={ROTULO_LINEA}>Plan:</span> {c.plan_tratamiento.length > 220 ? `${c.plan_tratamiento.slice(0, 220)}…` : c.plan_tratamiento}</p>}
                <footer className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-border pt-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground [&>svg]:size-3.5"><Icono n="stethoscope" /> {c.medico_nombre || 'Sin médico'}{c.especialidad ? ` · ${c.especialidad}` : ''}</span>
                  <span className="inline-flex flex-wrap gap-2 print:hidden [&>button]:whitespace-nowrap">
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
