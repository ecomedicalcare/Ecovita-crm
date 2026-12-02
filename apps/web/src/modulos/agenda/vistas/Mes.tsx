import { cn } from '@/lib/utils';
import { MES } from './clases';
import type { CitaAgenda, HorarioDia } from '@ecovita/shared';
import { Origen } from '../Origen';
import { Icono } from '@/kit';
import { NOMBRES_DIA, colorDe, diaIso, finMes, h12, horarioDe, mesLargo, nombreEstado, porDia, sumar, vis } from '../util';
import { Burbujas, type MarcaMedico } from './Bloque';
import { useArrastreMes } from './arrastreMes';
import '@/kit/estilos/modulos/agenda.css';

/** Mes: cuadrícula lunes–domingo con las citas de cada día (hora, nombre, color del estado y el médico), festivos, días no laborables y «+N más». */
interface Props { fecha: string; hoy: string; citas: CitaAgenda[]; festivos: Record<string, string>; horarios: HorarioDia[]; marcas?: Map<number, MarcaMedico>; abrir: (c: CitaAgenda, el?: HTMLElement) => void; irDia: (f: string) => void;
  mover?: (c: CitaAgenda, fecha: string, hora: string, medico: number | null) => Promise<boolean> | void; papelera?: (c: CitaAgenda) => void;
  /** Tareas de cada día (ag-task-stack del CRM): 2 chips, o 1 si el día ya tiene 3 citas o más. */
  tareas?: (fecha: string, max: number) => React.ReactNode }
const MAX = 3;

export function Mes({ fecha, hoy, citas, festivos, horarios, marcas, abrir, irDia, mover, papelera, tareas }: Props) {
  const arr = useArrastreMes({ mover, papelera });
  const movible = (c: CitaAgenda) => !!mover && ['pendiente', 'confirmada'].includes(c.estado) && !c.hora_inicio_atencion;
  const ini = `${fecha.slice(0, 8)}01`;
  const desde = sumar(ini, -(diaIso(ini) - 1));
  const fin = finMes(fecha);
  const hasta = sumar(fin, 7 - diaIso(fin));
  const dias: string[] = [];
  for (let d = desde; d <= hasta; d = sumar(d, 1)) dias.push(d);
  const por = porDia(citas);
  return (
    <div className={MES.raiz} role="grid" aria-label={mesLargo(fecha)}>
      {NOMBRES_DIA.map((n) => <div key={n} className={MES.semana} role="columnheader">{n}</div>)}
      {dias.map((d, i) => {
        const ls = por.get(d) ?? [];
        const fuera = d.slice(0, 7) !== fecha.slice(0, 7);
        const fest = festivos[d], nolab = !fest && !horarioDe(d, horarios).laborable;
        return (
          <div key={d} role="gridcell" data-dia={d} style={{ ['--i' as string]: i }}
            className={cn(MES.dia({ fuera, domingo: diaIso(d) === 7, festivo: !!fest, nolab }), fest && 'is-festivo', nolab && 'is-nolab')} title={nolab ? 'Día no laborable' : undefined}>
            <button type="button" className={MES.numero(d === hoy, fuera)} onClick={() => irDia(d)} aria-label={`Ver las citas del ${d}`}>
              <b>{Number(d.slice(8))}</b>{ls.length > 0 && <span className={MES.cuantas}>{ls.length}</span>}
            </button>
            {fest && <span className={MES.festivo} title={fest}><Icono n="party-popper" /> {fest}</span>}
            {tareas && <div className={MES.tareas}>{tareas(d, ls.length >= 3 ? 1 : 2)}</div>}
            <div className={MES.citas}>
              {ls.slice(0, MAX).map((c) => (
                <button key={c.id} type="button" className={MES.chip(movible(c))} data-vis={vis(c)} data-cita={c.id} style={{ ['--k' as string]: colorDe(c) }}
                  onPointerDown={movible(c) ? (e) => arr.empezar(e, c) : undefined} onClick={(e) => { if (!arr.recienArrastro()) abrir(c, e.currentTarget); }} title={`${h12(c.hora)} · ${c.nombre} · ${nombreEstado(c)}`}>
                  <span className={MES.chipHora}>{c.hora ? h12(c.hora).replace(' a. m.', 'a').replace(' p. m.', 'p') : '—'}</span><span className={MES.chipNombre}>{c.nombre}</span>{c.origen === 'web' && <Origen c={c} corto />}<Burbujas c={c} marcas={marcas} />
                </button>
              ))}
              {ls.length > MAX && <button type="button" className={MES.mas} onClick={() => irDia(d)}>+{ls.length - MAX} más</button>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
