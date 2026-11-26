import { useEffect, useState } from 'react';
import { CLAVES_SIGNOS, SIGNOS, categoriaImc, type ConsultaHistoria, type DetalleConsultaHistoria } from '@ecovita/shared';
import { Icono, Panel, Vacio, fecha, nf } from '@/kit';
import { consulta } from '../api';
import { Flecha, banderaSigno, dias, errorDe, fechaLarga, lapso, svFmt, tipoI } from '../util';
import '@/kit/estilos/modulos/historia.css';

/**
 * «Cambios» (Comp del CRM): la consulta junto a la anterior, fila por fila — tipo, motivo, diagnóstico (cambió / se
 * mantiene), signos (verde si volvió al rango normal, rojo si salió), IMC, examen, plan, medicamentos nuevos y control.
 */
type Par = { c: DetalleConsultaHistoria; a: DetalleConsultaHistoria } | { c: DetalleConsultaHistoria; a: null };

function Fila({ l, x, y, cls = '' }: { l: string; x: React.ReactNode; y: React.ReactNode; cls?: string }) {
  const v = (n: React.ReactNode) => (n === null || n === undefined || n === '' ? <span className="ck-muted">—</span> : n);
  return <div className={`hc-cmp__r ${cls}`}><span className="hc-cmp__l">{l}</span><div className="hc-cmp__a">{v(x)}</div><div className="hc-cmp__b">{v(y)}</div></div>;
}
const dx = (x: ConsultaHistoria) => (x.diagnostico_nombre ? <>{x.diagnostico_cie10 && <><span className="ck-code">{x.diagnostico_cie10}</span> </>}{x.diagnostico_nombre}</> : null);
const T = ({ t }: { t: string | null }) => (t ? <span className="hc-pre">{t}</span> : null);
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
      {error ? <p className="hc-err">{error}</p> : !par ? <><div className="ck-skel__bar" /><div className="ck-skel__bar" /></>
        : !A || !C || !par.a ? <Vacio icono="git-compare-arrows" titulo="Es la primera consulta" detalle="No hay una consulta anterior con la cual comparar." /> : (
          <>
            <div className="hc-cmp">
              <div className="hc-cmp__r hc-cmp__r--h"><span />
                <div><Icono n="history" /> Anterior<small>{fechaLarga(A.fecha_consulta)} · {A.medico_nombre}</small></div>
                <div><Icono n="sparkles" /> Esta consulta<small>{fechaLarga(C.fecha_consulta)} · {C.medico_nombre}</small></div>
              </div>
              <Fila l="Tipo" x={tipoI(A.tipo_consulta).l} y={tipoI(C.tipo_consulta).l} />
              <Fila l="Motivo" x={<T t={A.motivo_consulta} />} y={<T t={C.motivo_consulta} />} />
              <Fila l="Diagnóstico" cls="is-key" x={dx(A)} y={<>{dx(C)} {(A.diagnostico_cie10 || A.diagnostico_nombre) !== (C.diagnostico_cie10 || C.diagnostico_nombre)
                ? <span className="ck-tag ck-tag--info">Cambió</span> : <span className="ck-tag ck-tag--ok">Se mantiene</span>}</>} />
              {(A.signos || C.signos) && <div className="hc-cmp__sep"><Icono n="heart-pulse" /> Signos vitales</div>}
              {CLAVES_SIGNOS.filter((k) => A.signos?.[k] != null || C.signos?.[k] != null).map((k) => {
                const x = A.signos?.[k] ?? null, y = C.signos?.[k] ?? null;
                const fx = banderaSigno(k, x), fy = banderaSigno(k, y);
                const cls = fx && fy && fx !== 'ok' && fy === 'ok' ? 'is-better' : fx === 'ok' && fy && fy !== 'ok' ? 'is-worse' : '';
                return <Fila key={k} l={SIGNOS[k][0]} cls={cls} x={x != null ? `${svFmt(k, x)} ${SIGNOS[k][1]}` : null}
                  y={y != null ? <>{svFmt(k, y)} {SIGNOS[k][1]} <Flecha a={y} b={x} dec={SIGNOS[k][6]} /></> : null} />;
              })}
              {(A.signos?.imc != null || C.signos?.imc != null) && (() => {
                const ia = rango(A.signos?.imc), ib = rango(C.signos?.imc);
                const cls = ia != null && ib != null ? (ib < ia ? 'is-better' : ib > ia ? 'is-worse' : '') : '';
                return <Fila l="IMC" cls={cls} x={A.signos?.imc != null ? `${nf(A.signos.imc, 1)} · ${categoriaImc(A.signos.imc)[0]}` : null}
                  y={C.signos?.imc != null ? <>{nf(C.signos.imc, 1)} · {categoriaImc(C.signos.imc)[0]} <Flecha a={C.signos.imc} b={A.signos?.imc} dec={1} /></> : null} />;
              })()}
              <div className="hc-cmp__sep"><Icono n="clipboard-pen-line" /> Conducta</div>
              <Fila l="Examen físico" x={<T t={A.examen_fisico} />} y={<T t={C.examen_fisico} />} />
              <Fila l="Plan" x={<T t={A.plan_tratamiento} />} y={<T t={C.plan_tratamiento} />} />
              <Fila l="Medicamentos" x={<Meds ls={par.a.tratamientos.map((m) => m.medicamento)} otros={par.c.tratamientos.map((m) => m.medicamento)} />}
                y={<Meds ls={par.c.tratamientos.map((m) => m.medicamento)} otros={par.a.tratamientos.map((m) => m.medicamento)} />} />
              <Fila l="Próximo control" x={A.proximo_control ? fecha(A.proximo_control) : null} y={C.proximo_control ? fecha(C.proximo_control) : null} />
            </div>
            <p className="ck-hint hc-cmp__ley"><span className="hc-pill is-new">Nuevo</span> medicamento que no estaba en la otra consulta · <Icono n="trending-up" /><Icono n="trending-down" /> diferencia respecto a la anterior · fondo verde: volvió al rango normal · rojo: salió del rango.</p>
          </>
        )}
    </Panel>
  );
}
const Meds = ({ ls, otros }: { ls: string[]; otros: string[] }) =>
  ls.length ? <>{ls.map((m) => <span key={m} className={`hc-pill${otros.includes(m) ? '' : ' is-new'}`}>{m}</span>)}</> : null;
