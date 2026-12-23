import { BotonIcono, Icono, Vacio } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import { claveMesAusencias, mesAusencias } from '../api';
import { TITULO } from '../clases';
import { hoyRD } from '../novedades/comun';
import { nombreAus } from './comun';
import { Insignia } from '@/components/ecognia/Insignias';

/**
 * Calendario del mes (nom-8v §5): quién está fuera cada día. Lo aprobado sale lleno y lo pendiente con borde; los
 * domingos, feriados y (si el centro no abre) los sábados, apagados. En el celular cada día muestra cuántos faltan.
 */
const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const mover = (mes: string, n: number) => {
  const t = Number(mes.slice(0, 4)) * 12 + Number(mes.slice(5, 7)) - 1 + n;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
};

export function CalendarioAusencias({ mes, setMes, abrir }: { mes: string; setMes: (m: string) => void; abrir: (id: number) => void }) {
  const { datos: d, error } = useConsulta(claveMesAusencias(mes), () => mesAusencias(mes), { mantener: true });
  const y = Number(mes.slice(0, 4)), m = Number(mes.slice(5, 7));
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate(), blanco = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const hoy = hoyRD(), fer = new Set(d?.feriados ?? []);
  return (
    <section className="ck-card flex min-w-0 flex-col gap-4 p-6 max-sm:p-4" aria-label="Calendario de ausencias">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <h3 className={cn(TITULO, 'm-0 flex-1')}><Icono n="calendar-clock" /> Quién está fuera · {MESES[m - 1]} de {y}</h3>
        <BotonIcono icono="chevron-left" etiqueta="Mes anterior" onClick={() => setMes(mover(mes, -1))} />
        <BotonIcono icono="calendar-check" etiqueta="Este mes" onClick={() => setMes(hoy.slice(0, 7))} />
        <BotonIcono icono="chevron-right" etiqueta="Mes siguiente" onClick={() => setMes(mover(mes, 1))} />
      </div>
      {error && !d ? <Vacio error icono="wifi-off" titulo="No se pudo cargar el calendario" detalle={String(error)} />
        : !d ? <div className="eco-esqueleto" aria-busy="true"><i /><i /><i /></div>
        : (
          <div role="grid" aria-label={`Ausencias de ${MESES[m - 1]}`} className="grid min-w-0 grid-cols-7 gap-1 sm:gap-2">
            {DIAS.map((x) => <span key={x} role="columnheader" className="text-center text-xs font-semibold text-muted-foreground">{x}</span>)}
            {Array.from({ length: blanco }, (_, i) => <span key={`b${i}`} aria-hidden="true" />)}
            {Array.from({ length: total }, (_, i) => {
              const f = `${mes}-${String(i + 1).padStart(2, '0')}`, w = (blanco + i) % 7;
              const libre = w === 6 || (w === 5 && !d.sabado) || fer.has(f);
              const fuera = d.ausencias.filter((a) => a.desde <= f && a.hasta >= f);
              return (
                <div key={f} role="gridcell" aria-label={`${i + 1}: ${fuera.length ? fuera.map((a) => a.empleado).join(', ') : 'nadie fuera'}`}
                  className={cn('flex min-h-16 min-w-0 flex-col gap-1 rounded-md border border-border p-1 sm:p-2', libre && 'bg-muted', f === hoy && 'border-primary')}>
                  <span className={cn('text-xs tabular-nums', libre ? 'text-muted-foreground' : 'font-semibold')}>{i + 1}{fer.has(f) && <span className="sr-only"> (feriado)</span>}</span>
                  {fuera.length > 0 && <Insignia tono="info" className="self-start sm:hidden pointer-coarse:inline-flex">{fuera.length}</Insignia>}
                  <div className="flex min-w-0 flex-col gap-1 max-sm:hidden pointer-coarse:hidden">
                    {fuera.slice(0, 2).map((a) => (
                      <button key={a.id} type="button" onClick={() => abrir(a.id)} title={`${a.empleado} · ${nombreAus(a)}`}
                        className={cn('ck-tag min-w-0 justify-start text-left break-words', a.estado === 'aprobada' ? 'ck-tag--ok' : 'ck-tag--warn')}>
                        {a.empleado.split(' ')[0]}
                      </button>))}
                    {fuera.length > 2 && <span className="text-xs text-muted-foreground">+{fuera.length - 2} más</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      {d && <p className="m-0 text-xs text-muted-foreground">Verde: aprobada · Amarillo: por aprobar · Gris: domingo, feriado{d.sabado ? '' : ' o sábado'} (no cuenta como día laborable).</p>}
    </section>
  );
}
