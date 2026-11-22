import { useEffect, useRef, useState } from 'react';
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
  // crear en el sitio (como el CRM): la pastilla nueva aparece en el día con el nombre para escribir
  const [nuevo, setNuevo] = useState<string | null>(null);
  // las tareas que aparecen después de la primera vista entran con el rebote de resorte (al crearlas o moverlas a ese día)
  const vistos = useRef<Set<string> | null>(null), clave = (t: Tarea) => `${t.id}@${t.fecha}`;
  const primera = vistos.current === null;
  useEffect(() => { vistos.current = new Set(tareas.map(clave)); }, [tareas]);
  const vis = CATEGORIAS_TAREA.filter((_, i) => cats[i] !== false), cat = vis.length === 1 ? vis[0]! : 'general';
  const fin = (iso: string, el: HTMLInputElement, ok: boolean) => {
    const titulo = el.value.trim();
    setNuevo(null);
    if (ok && titulo) void manos.alCrearRapido(iso, null, 30, titulo, cat).catch(() => undefined);
  };
  return (
    <div className="sm-raiz sm-mesv" role="grid" aria-label="Mes">
      <div className="sm-mesv__dow" role="row">{DIA3.map((d, i) => <span key={d} role="columnheader" className={i >= 5 ? 'is-finde' : ''}>{d}</span>)}</div>
      <div className="sm-mesv__grid">
        {Array.from({ length: 42 }, (_, i) => {
          const n = ini + i, d = deDias(n), iso = isoDe(n), lista = mapa.get(iso) ?? [], fuera = d.m !== f.m;
          return (
            <div key={n} role="gridcell" data-fecha={iso} style={{ ['--i' as string]: i }}
              className={`sm-mesv__dia${fuera ? ' is-fuera' : ''}${n === hoy ? ' is-hoy' : ''}${diaSemana(n) >= 5 ? ' is-finde' : ''}`}
              onClick={(e) => { if ((e.target as HTMLElement).closest('button, input, .sm-pill')) return; setNuevo(iso); }}>
              <button type="button" className="sm-mesv__num" onClick={() => irDia(n)} aria-label={`Ver el día ${d.d}`}>{d.d}</button>
              <div className="sm-mesv__lista">
                {nuevo === iso && <input autoFocus className="sm-ren sm-pill is-nueva" data-color={cat} maxLength={200} placeholder="Escribe la tarea…" aria-label="Nombre de la tarea nueva"
                  onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); fin(iso, e.currentTarget, true); } else if (e.key === 'Escape') { e.preventDefault(); fin(iso, e.currentTarget, false); } }}
                  onBlur={(e) => fin(iso, e.currentTarget, true)} />}
                {lista.slice(0, 3).map((t) => (
                  <div key={t.id} role="button" tabIndex={0} data-color={t.categoria} title={t.titulo}
                    className={`sm-pill${t.completada ? ' is-hecha' : ''}${!primera && !vistos.current?.has(clave(t)) ? ' is-entra' : ''}`}
                    onClick={(e) => { if (!(e.target as HTMLElement).closest('.sm-pchk')) manos.alAbrir(t, e.currentTarget.getBoundingClientRect()); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); manos.alAbrir(t, e.currentTarget.getBoundingClientRect()); } else if (e.key === ' ' && t.puede_completar !== false) { e.preventDefault(); manos.alAccion(t, 'hecha'); } }}>
                    {t.puede_completar !== false && <button type="button" className="sm-pchk" aria-label={t.completada ? `Marcar pendiente: ${t.titulo}` : `Marcar hecha: ${t.titulo}`} aria-pressed={t.completada}
                      onClick={(e) => { e.stopPropagation(); manos.alAccion(t, 'hecha'); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg></button>}
                    {t.hora && <small>{hm(deHhmm(t.hora)!).replace(':00', '')}</small>}<span className="sm-pill__t">{t.titulo}</span>
                  </div>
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
