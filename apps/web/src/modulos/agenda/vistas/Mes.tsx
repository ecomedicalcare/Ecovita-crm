import type { AnioAgenda, CitaAgenda } from '@ecovita/shared';
import { Icono } from '@/kit';
import { NOMBRES_DIA, colorDe, diaIso, finMes, h12, mesLargo, nombreEstado, porDia, sumar } from '../util';

/** Mes: cuadrícula lunes–domingo con las citas de cada día (hora, nombre y color del estado), festivos y «+N más». */
interface Props { fecha: string; hoy: string; citas: CitaAgenda[]; festivos: Record<string, string>; abrir: (c: CitaAgenda, el?: HTMLElement) => void; irDia: (f: string) => void }
const MAX = 3;

export function Mes({ fecha, hoy, citas, festivos, abrir, irDia }: Props) {
  const ini = `${fecha.slice(0, 8)}01`;
  const desde = sumar(ini, -(diaIso(ini) - 1));
  const fin = finMes(fecha);
  const hasta = sumar(fin, 7 - diaIso(fin));
  const dias: string[] = [];
  for (let d = desde; d <= hasta; d = sumar(d, 1)) dias.push(d);
  const por = porDia(citas);
  return (
    <div className="ag-mes" role="grid" aria-label={mesLargo(fecha)}>
      {NOMBRES_DIA.map((n) => <div key={n} className="ag-mes__dow" role="columnheader">{n}</div>)}
      {dias.map((d, i) => {
        const ls = por.get(d) ?? [];
        const fuera = d.slice(0, 7) !== fecha.slice(0, 7);
        const fest = festivos[d];
        return (
          <div key={d} role="gridcell" style={{ ['--i' as string]: i }}
            className={`ag-mes__dia${fuera ? ' is-fuera' : ''}${d === hoy ? ' is-hoy' : ''}${fest ? ' is-festivo' : ''}${diaIso(d) === 7 ? ' is-domingo' : ''}`}>
            <button type="button" className="ag-mes__num" onClick={() => irDia(d)} aria-label={`Ver el día ${d}`}>
              <b>{Number(d.slice(8))}</b>{ls.length > 0 && <span className="ag-mes__n">{ls.length}</span>}
            </button>
            {fest && <span className="ag-mes__fest" title={fest}><Icono n="party-popper" /> {fest}</span>}
            <div className="ag-mes__citas">
              {ls.slice(0, MAX).map((c) => (
                <button key={c.id} type="button" className="ag-chip" style={{ ['--k' as string]: colorDe(c) }} onClick={(e) => abrir(c, e.currentTarget)} title={`${h12(c.hora)} · ${c.nombre} · ${nombreEstado(c)}`}>
                  <span className="ag-chip__h">{c.hora ? h12(c.hora).replace(' a. m.', 'a').replace(' p. m.', 'p') : '—'}</span><span className="ag-chip__n">{c.nombre}</span>
                </button>
              ))}
              {ls.length > MAX && <button type="button" className="ag-mes__mas" onClick={() => irDia(d)}>+{ls.length - MAX} más</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Año: los 12 meses con la intensidad de citas de cada día (clic → ese día). */
export function Anio({ fecha, hoy, d, irDia }: { fecha: string; hoy: string; d: AnioAgenda | undefined; irDia: (f: string) => void }) {
  const y = fecha.slice(0, 4);
  const max = Math.max(1, ...Object.values(d?.dias ?? {}).map((x) => x.total));
  return (
    <div className="ag-anio">
      {Array.from({ length: 12 }, (_, m) => {
        const ini = `${y}-${String(m + 1).padStart(2, '0')}-01`;
        const pre = diaIso(ini) - 1;
        const fin = Number(finMes(ini).slice(8));
        const tot = Object.entries(d?.dias ?? {}).filter(([k]) => k.startsWith(ini.slice(0, 7))).reduce((a, [, v]) => a + v.total, 0);
        return (
          <section key={m} className="ag-anio__mes" style={{ ['--i' as string]: m }}>
            <h4>{mesLargo(ini).replace(` de ${y}`, '').replace(` ${y}`, '')} <small>{tot ? `${tot} cita${tot === 1 ? '' : 's'}` : ''}</small></h4>
            <div className="ag-anio__grid">
              {NOMBRES_DIA.map((n) => <i key={n}>{n[0]}</i>)}
              {Array.from({ length: pre }, (_, i) => <span key={`v${i}`} />)}
              {Array.from({ length: fin }, (_, i) => {
                const f = sumar(ini, i);
                const x = d?.dias[f];
                const nivel = x ? Math.min(4, Math.ceil((x.total / max) * 4)) : 0;
                return (
                  <button key={f} type="button" className={`ag-anio__d n${nivel}${f === hoy ? ' is-hoy' : ''}${d?.festivos[f] ? ' is-festivo' : ''}`}
                    title={`${f}${x ? ` · ${x.total} cita${x.total === 1 ? '' : 's'}` : ''}${d?.festivos[f] ? ` · ${d.festivos[f]}` : ''}`} onClick={() => irDia(f)}>{i + 1}</button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
