import { useEffect, useState } from 'react';
import { CLAVES_SIGNOS, SIGNOS, categoriaImc, type ConsultaHistoria, type DetalleConsultaHistoria } from '@ecovita/shared';
import { Codigo, Icono, Panel, Vacio, fecha, nf } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { AYUDA, PRE, ROTULO } from '../clases';
import { consulta } from '../api';
import { Flecha, banderaSigno, dias, errorDe, fechaLarga, lapso, svFmt, tipoI } from '../util';

/**
 * «Cambios»: la consulta junto a la anterior, fila por fila — tipo, motivo, diagnóstico (cambió / se
 * mantiene), signos (verde si volvió al rango normal, rojo si salió), IMC, examen, plan, medicamentos nuevos y control.
 */
type Par = { c: DetalleConsultaHistoria; a: DetalleConsultaHistoria } | { c: DetalleConsultaHistoria; a: null };

/** Columnas de comparar: rótulo, anterior y esta consulta; en el celular el rótulo sube a su propia línea. */
const FILA = 'grid grid-cols-hc-comparar gap-3 border-b border-dashed border-border px-2 py-2 text-sm max-sm:grid-cols-2 max-sm:[&>span:first-child]:col-span-full';
type Cambio = 'mejor' | 'peor' | 'clave' | '';

function Fila({ l, x, y, cambio = '' }: { l: string; x: React.ReactNode; y: React.ReactNode; cambio?: Cambio }) {
  const v = (n: React.ReactNode) => (n === null || n === undefined || n === '' ? <span className="text-muted-foreground">—</span> : n);
  return (
    <div className={cn(FILA, cambio === 'clave' && 'rounded-lg bg-primary/5')}>
      <span className={cn(ROTULO, 'pt-0.5')}>{l}</span>
      <div className="min-w-0 wrap-anywhere">{v(x)}</div>
      <div className={cn('min-w-0 border-l-2 border-primary/35 pl-3 wrap-anywhere', cambio === 'mejor' && 'rounded-r-lg border-ok bg-ok/8', cambio === 'peor' && 'rounded-r-lg border-destructive bg-destructive/7')}>{v(y)}</div>
    </div>
  );
}
const dx = (x: ConsultaHistoria) => (x.diagnostico_nombre ? <>{x.diagnostico_cie10 && <><Codigo>{x.diagnostico_cie10}</Codigo> </>}{x.diagnostico_nombre}</> : null);
const T = ({ t }: { t: string | null }) => (t ? <span className={PRE}>{t}</span> : null);
const Sep = ({ ico, t }: { ico: string; t: string }) => <div className={cn(ROTULO, 'mt-4 mb-1 flex items-center gap-2 [&>svg]:size-4 [&>svg]:text-primary dark:[&>svg]:text-primary-claro')}><Icono n={ico} /> {t}</div>;
const rango = (v: number | null | undefined) => (v == null ? null : v < 18.5 ? 1 : v < 25 ? 0 : v < 30 ? 1 : v < 35 ? 2 : 3);

export function Comparar({ id, nombre, onCerrar }: { id: number | null; nombre: string; onCerrar: () => void }) {
  const [par, setPar] = useState<Par | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    setPar(null); setError(null);
    void (async () => {
      try {
        const c = await consulta(id);
        setPar(c.anterior ? { c, a: await consulta(c.anterior.id) } : { c, a: null });
      } catch (e) { setError(errorDe(e)); }
    })();
  }, [id]);
  const A = par?.a?.consulta, C = par?.c.consulta;
  return (
    <Panel abierto={!!id} onCerrar={onCerrar} ancho antetitulo="Comparar consultas" iconoAntetitulo="git-compare-arrows"
      nombre={A && C ? `${fecha(A.fecha_consulta)} → ${fecha(C.fecha_consulta)}` : 'Cambios entre consultas'}
      meta={A && C ? <><span><Icono n="hourglass" /> {lapso(dias(C.fecha_consulta, A.fecha_consulta))} entre ambas</span><span><Icono n="user-round" /> {nombre}</span></> : undefined}>
      {error ? <p className="m-0 text-sm text-destructive-texto">{error}</p> : !par ? <div className="flex flex-col gap-2" aria-busy="true"><div className="h-10 animate-pulse rounded-lg bg-muted" /><div className="h-10 animate-pulse rounded-lg bg-muted" /></div>
        : !A || !C || !par.a ? <Vacio icono="git-compare-arrows" titulo="Es la primera consulta" detalle="No hay una consulta anterior con la cual comparar." /> : (
          <>
            <div className="flex flex-col gap-1">
              <div className={cn(FILA, 'sticky -top-4 z-2 border-b-2 border-solid bg-card font-extrabold [&>div]:flex [&>div]:flex-col [&>div]:gap-0.5 [&_svg]:text-primary dark:[&_svg]:text-primary-claro [&_small]:text-xs [&_small]:font-semibold [&_small]:text-muted-foreground')}><span />
                <div><span className="flex items-center gap-1.5"><Icono n="history" /> Anterior</span><small>{fechaLarga(A.fecha_consulta)} · {A.medico_nombre}</small></div>
                <div><span className="flex items-center gap-1.5"><Icono n="sparkles" /> Esta consulta</span><small>{fechaLarga(C.fecha_consulta)} · {C.medico_nombre}</small></div>
              </div>
              <Fila l="Tipo" x={tipoI(A.tipo_consulta).l} y={tipoI(C.tipo_consulta).l} />
              <Fila l="Motivo" x={<T t={A.motivo_consulta} />} y={<T t={C.motivo_consulta} />} />
              <Fila l="Diagnóstico" cambio="clave" x={dx(A)} y={<>{dx(C)} {(A.diagnostico_cie10 || A.diagnostico_nombre) !== (C.diagnostico_cie10 || C.diagnostico_nombre)
                ? <Insignia tono="info">Cambió</Insignia> : <Insignia tono="ok">Se mantiene</Insignia>}</>} />
              {(A.signos || C.signos) && <Sep ico="heart-pulse" t="Signos vitales" />}
              {CLAVES_SIGNOS.filter((k) => A.signos?.[k] != null || C.signos?.[k] != null).map((k) => {
                const x = A.signos?.[k] ?? null, y = C.signos?.[k] ?? null;
                const fx = banderaSigno(k, x), fy = banderaSigno(k, y);
                const cambio: Cambio = fx && fy && fx !== 'ok' && fy === 'ok' ? 'mejor' : fx === 'ok' && fy && fy !== 'ok' ? 'peor' : '';
                return <Fila key={k} l={SIGNOS[k][0]} cambio={cambio} x={x != null ? `${svFmt(k, x)} ${SIGNOS[k][1]}` : null}
                  y={y != null ? <>{svFmt(k, y)} {SIGNOS[k][1]} <Flecha a={y} b={x} dec={SIGNOS[k][6]} /></> : null} />;
              })}
              {(A.signos?.imc != null || C.signos?.imc != null) && (() => {
                const ia = rango(A.signos?.imc), ib = rango(C.signos?.imc);
                const cambio: Cambio = ia != null && ib != null ? (ib < ia ? 'mejor' : ib > ia ? 'peor' : '') : '';
                return <Fila l="IMC" cambio={cambio} x={A.signos?.imc != null ? `${nf(A.signos.imc, 1)} · ${categoriaImc(A.signos.imc)[0]}` : null}
                  y={C.signos?.imc != null ? <>{nf(C.signos.imc, 1)} · {categoriaImc(C.signos.imc)[0]} <Flecha a={C.signos.imc} b={A.signos?.imc} dec={1} /></> : null} />;
              })()}
              <Sep ico="clipboard-pen-line" t="Conducta" />
              <Fila l="Examen físico" x={<T t={A.examen_fisico} />} y={<T t={C.examen_fisico} />} />
              <Fila l="Plan" x={<T t={A.plan_tratamiento} />} y={<T t={C.plan_tratamiento} />} />
              <Fila l="Medicamentos" x={<Meds ls={par.a.tratamientos.map((m) => m.medicamento)} otros={par.c.tratamientos.map((m) => m.medicamento)} />}
                y={<Meds ls={par.c.tratamientos.map((m) => m.medicamento)} otros={par.a.tratamientos.map((m) => m.medicamento)} />} />
              <Fila l="Próximo control" x={A.proximo_control ? fecha(A.proximo_control) : null} y={C.proximo_control ? fecha(C.proximo_control) : null} />
            </div>
            <p className={cn(AYUDA, 'mt-4 flex flex-wrap items-center gap-1.5 [&>svg]:size-3.5')}><Insignia tono="info">Nuevo</Insignia> medicamento que no estaba en la otra consulta · <Icono n="trending-up" /><Icono n="trending-down" /> diferencia respecto a la anterior · fondo verde: volvió al rango normal · rojo: salió del rango.</p>
          </>
        )}
    </Panel>
  );
}
const Meds = ({ ls, otros }: { ls: string[]; otros: string[] }) =>
  ls.length ? <span className="flex flex-wrap gap-1">{ls.map((m) => <Insignia key={m} tono={otros.includes(m) ? 'neutro' : 'info'}>{m}</Insignia>)}</span> : null;
