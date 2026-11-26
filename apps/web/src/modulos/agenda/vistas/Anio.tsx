import type { AnioAgenda, HorarioDia, ResumenAgenda } from '@ecovita/shared';
import { BotonIcono, nf } from '@/kit';
import { NOMBRES_DIA, diaIso, dinero, finMes, horarioDe, mesLargo, sumar } from '../util';
import { inclinar } from './inclinar';
import { ResumenAnio } from './ResumenAnio';
import '@/kit/estilos/modulos/agenda.css';

/**
 * Año (renderYear del CRM): «Calendario anual 2026» con ‹ › para cambiar de año, cuántas citas y cuánto se ha generado en
 * el año (en vivo: se refresca cada minuto), los 12 meses como tarjetas con inclinación 3D (el mes en curso destacado y
 * con su número de citas), cada día con su punto de estado, los feriados y los días no laborables; abajo, el resumen
 * del año (estados, ingresos por método de pago y estudios). Clic en un mes → vista Mes; en un día → vista Día.
 */
interface Props { fecha: string; hoy: string; d: AnioAgenda | undefined; r: ResumenAgenda | undefined; horarios: HorarioDia[]; irDia: (f: string) => void; irMes: (f: string) => void; cambiarAnio: (dir: 1 | -1) => void }

const punto = (x: AnioAgenda['dias'][string] | undefined) => {
  if (!x?.total) return '';
  if (x.canceladas === x.total) return 'cancelada';
  if (x.pendientes) return 'pendiente';
  if (x.confirmadas) return 'confirmada';
  return 'completada';
};

export function Anio({ fecha, hoy, d, r, horarios, irDia, irMes, cambiarAnio }: Props) {
  const y = fecha.slice(0, 4), esActual = hoy.startsWith(y), mesHoy = Number(hoy.slice(5, 7)) - 1;
  const porMes = Array.from({ length: 12 }, () => 0);
  let total = 0;
  for (const [k, v] of Object.entries(d?.dias ?? {})) { porMes[Number(k.slice(5, 7)) - 1]! += v.total; total += v.total; }
  return (
    <div className="ag-anio">
      <header className="ag-anio__cab">
        <div className="ag-anio__nav">
          <BotonIcono icono="chevron-left" etiqueta={`Año anterior (${Number(y) - 1})`} onClick={() => cambiarAnio(-1)} />
          <h3 className="ag-anio__tit">Calendario anual <span key={y}>{y}</span></h3>
          <BotonIcono icono="chevron-right" etiqueta={`Año siguiente (${Number(y) + 1})`} onClick={() => cambiarAnio(1)} />
        </div>
        <p className="ag-anio__sub" aria-live="polite">
          {total ? <><b>{nf(total)}</b> cita{total === 1 ? '' : 's'} registrada{total === 1 ? '' : 's'} en {y}</> : `Sin citas registradas en ${y}`}
          {esActual && total > 0 && <> · <b>{porMes[mesHoy]}</b> en {mesLargo(hoy).split(' ')[0]!.toLowerCase()}</>}
          {r && r.facturado > 0 && <> · <b>{dinero(r.facturado)}</b> generado</>}
          <span className="ag-anio__vivo" title="Se actualiza solo cada minuto"><i />En vivo</span>
        </p>
      </header>
      <div className="ag-anio__grid">
        {Array.from({ length: 12 }, (_, m) => {
          const ini = `${y}-${String(m + 1).padStart(2, '0')}-01`;
          const pre = diaIso(ini) - 1, fin = Number(finMes(ini).slice(8)), actual = esActual && m === mesHoy;
          return (
            <section key={m} className={`ag-anio__mes${actual ? ' is-actual' : ''}`} style={{ ['--i' as string]: m }} aria-current={actual ? 'date' : undefined} {...inclinar}>
              <button type="button" className="ag-anio__mtit" onClick={() => irMes(ini)} title="Abrir este mes en la vista Mes">
                <span>{mesLargo(ini).split(' ')[0]}</span>
                {actual && <span className="ag-anio__badge">Este mes</span>}
                {porMes[m]! > 0 && <span className="ag-anio__n">{porMes[m]}</span>}
              </button>
              <div className="ag-anio__grid7">
                {NOMBRES_DIA.map((n) => <i key={n}>{n[0]}</i>)}
                {Array.from({ length: pre }, (_, i) => <span key={`v${i}`} />)}
                {Array.from({ length: fin }, (_, i) => {
                  const f = sumar(ini, i), x = d?.dias[f], fest = d?.festivos[f], nolab = !horarioDe(f, horarios).laborable, p = punto(x);
                  return (
                    <button key={f} type="button" onClick={() => irDia(f)}
                      className={`ag-anio__d${f === hoy ? ' is-hoy' : ''}${x?.total ? ' has-citas' : ''}${fest ? ' is-festivo' : nolab ? ' is-nolab' : ''}`}
                      title={fest ? `Feriado: ${fest}` : nolab ? 'Día no laborable' : x?.total ? `${x.total} cita${x.total === 1 ? '' : 's'}` : 'Sin citas'}>
                      {i + 1}{p && <i className={`ag-anio__dot is-${p}`} />}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
      <ResumenAnio y={y} r={r} />
    </div>
  );
}
