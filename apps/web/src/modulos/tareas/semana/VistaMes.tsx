import { CATEGORIAS_TAREA, type Tarea } from '@ecovita/shared';
import { DIA3, aDias, deDias, deHhmm, diaSemana, hm, isoDe } from './base';
import type { Manos } from './tipos';
import './semana-3.css';

/**
 * Mes y Año del calendario de Tareas (las vistas que pidió Carlos además de la Semana de Moxen), con la misma piel: el
 * mes es una cuadrícula de 6 semanas con las tareas como pastillas (las de hora primero); el año, 12 meses pequeños con
 * la intensidad de tareas por día. Tocar el número del día abre ese Día; tocar un hueco del mes crea una tarea ahí.
 */
const visible = (t: Tarea, cats: boolean[]) => cats[CATEGORIAS_TAREA.indexOf(t.categoria as (typeof CATEGORIAS_TAREA)[number])] !== false;
function porDia(tareas: Tarea[], cats: boolean[]) {
  const m = new Map<string, Tarea[]>();
  for (const t of tareas) if (visible(t, cats)) { const l = m.get(t.fecha) ?? []; l.push(t); m.set(t.fecha, l); }
  for (const l of m.values()) l.sort((a, b) => (deHhmm(a.hora) ?? -1) - (deHhmm(b.hora) ?? -1));
  return m;
}

interface PropsMes { foco: number; hoy: number; tareas: Tarea[]; cats: boolean[]; manos: Manos; irDia: (n: number) => void }
export function VistaMes({ foco, hoy, tareas, cats, manos, irDia }: PropsMes) {
  const f = deDias(foco), uno = aDias(f.y, f.m, 1), ini = uno - diaSemana(uno), mapa = porDia(tareas, cats);
  return (
    <div className="sm-raiz sm-mesv" role="grid" aria-label="Mes">
      <div className="sm-mesv__dow" role="row">{DIA3.map((d, i) => <span key={d} role="columnheader" className={i >= 5 ? 'is-finde' : ''}>{d}</span>)}</div>
      <div className="sm-mesv__grid">
        {Array.from({ length: 42 }, (_, i) => {
          const n = ini + i, d = deDias(n), iso = isoDe(n), lista = mapa.get(iso) ?? [], fuera = d.m !== f.m;
          return (
            <div key={n} role="gridcell" data-fecha={iso} style={{ ['--i' as string]: i }}
              className={`sm-mesv__dia${fuera ? ' is-fuera' : ''}${n === hoy ? ' is-hoy' : ''}${diaSemana(n) >= 5 ? ' is-finde' : ''}`}
              onClick={(e) => { if ((e.target as HTMLElement).closest('button')) return; manos.alCrear(iso, null, 30, { x: e.clientX, y: e.clientY }); }}>
              <button type="button" className="sm-mesv__num" onClick={() => irDia(n)} aria-label={`Ver el día ${d.d}`}>{d.d}</button>
              <div className="sm-mesv__lista">
                {lista.slice(0, 3).map((t) => (
                  <button key={t.id} type="button" data-color={t.categoria} className={`sm-pill${t.completada ? ' is-hecha' : ''}`} title={t.titulo}
                    onClick={(e) => manos.alAbrir(t, e.currentTarget.getBoundingClientRect())}>
                    {t.hora && <small>{hm(deHhmm(t.hora)!).replace(':00', '')}</small>}{t.titulo}
                  </button>
                ))}
                {lista.length > 3 && <button type="button" className="sm-mas" onClick={() => irDia(n)}>+{lista.length - 3} más</button>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const MESES_C = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
interface PropsAnio { anio: number; hoy: number; tareas: Tarea[]; cats: boolean[]; irDia: (n: number) => void; irMes: (n: number) => void }
export function VistaAnio({ anio, hoy, tareas, cats, irDia, irMes }: PropsAnio) {
  const mapa = porDia(tareas, cats);
  return (
    <div className="sm-raiz sm-anio-v">
      {MESES_C.map((nombre, m) => {
        const uno = aDias(anio, m + 1, 1), ini = uno - diaSemana(uno), dias = deDias(m === 11 ? aDias(anio + 1, 1, 1) - 1 : aDias(anio, m + 2, 1) - 1).d;
        const total = Array.from({ length: dias }, (_, i) => mapa.get(isoDe(uno + i))?.length ?? 0).reduce((a, b) => a + b, 0);
        return (
          <section key={m} className="sm-anio-v__mes" style={{ ['--i' as string]: m }}>
            <button type="button" className="sm-anio-v__t" onClick={() => irMes(uno)}><b>{nombre}</b>{total > 0 && <small>{total} tarea{total === 1 ? '' : 's'}</small>}</button>
            <div className="sm-anio-v__grid">
              {DIA3.map((d) => <span key={d} className="sm-anio-v__dow">{d[0]}</span>)}
              {Array.from({ length: 42 }, (_, i) => {
                const n = ini + i, d = deDias(n);
                if (d.m !== m + 1) return <span key={n} />;
                const k = mapa.get(isoDe(n))?.length ?? 0;
                return (
                  <button key={n} type="button" data-fecha={isoDe(n)} className={`sm-anio-v__d${n === hoy ? ' is-hoy' : ''}${k ? ' is-con' : ''}`}
                    style={{ ['--k' as string]: Math.min(1, k / 4) }} onClick={() => irDia(n)} aria-label={`${d.d} de ${nombre.toLowerCase()}${k ? `: ${k} tarea${k === 1 ? '' : 's'}` : ''}`}>{d.d}</button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
