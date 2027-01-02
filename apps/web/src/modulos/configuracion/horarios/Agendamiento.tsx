import { useState } from 'react';
import { DIAS_CFG, PARAMS_AGENDA, type ParamAgenda } from '@ecovita/shared';
import { Campo, Icono, Seleccion } from '@/kit';
import { hora, leerDia, type BorradorHor } from './useBorradorHor';
import { cn } from '@/lib/utils';
import { AYUDA, CAMBIO, NOTA_ICONO } from '../clases';

/** Un horario que se ofrece en el simulador. */
const HORARIO = 'rounded-md px-2 py-1 text-xs font-bold';

/**
 * Parámetros de agendamiento (duración, intervalo, anticipación mínima y máxima) con la explicación viva y «Lo que ve
 * quien agenda» (RONDA 44): los horarios que se ofrecen el día elegido (los que pisan la pausa, tachados) y la
 * ventana de reserva de la página web en los próximos 14 días (abiertos, cerrados, feriados y fuera de ventana).
 */
const CAMPOS: [ParamAgenda, string, string, number?][] = [
  ['appointment_duration', 'Duración por cita (min)', 'Tiempo que dura cada consulta (5–240 min)'],
  ['slot_interval_minutos', 'Intervalo entre horarios ofrecidos (min)', 'Cada cuánto se ofrece un horario al elegir hora (ej. cada 15 o 30 min)', 5],
  ['min_booking_days', 'Anticipación mínima (días)', 'Mínimo de días para agendar (0 = mismo día)'],
  ['max_booking_days', 'Anticipación máxima (días)', 'Máximo días en el futuro (1–365)'],
  ['mi_cita_horas_antes', 'Cambios del paciente (horas antes)', 'Hasta cuántas horas antes de la cita el paciente puede cambiarla o cancelarla desde el enlace de su correo (0 = hasta la hora)'],
  ['papelera_citas_dias', 'Citas en la papelera (días)', 'Cuántos días se guarda una cita borrada en la Papelera; después el superadministrador puede borrarla para siempre, salvo lo atendido o cobrado (1–365)'],
];
const fechaLarga = (d: Date) => d.toLocaleDateString('es-DO', { day: 'numeric', month: 'long' });
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function Agendamiento({ b }: { b: BorradorHor }) {
  const p = b.params!, dias = b.dias!;
  const hoyN = ((new Date().getDay() + 6) % 7) + 1;
  const [sim, setSim] = useState(() => (leerDia(dias[hoyN - 1]!).on ? hoyN : dias.find((d) => d.activo)?.dia ?? 1));
  const dur = Math.max(5, p.appointment_duration), int = Math.max(5, p.slot_interval_minutos), x = leerDia(dias[sim - 1]!);
  const slots: { t: number; pausa: boolean }[] = [];
  if (x.on && x.ok) for (let t = x.a!; t + dur <= x.b!; t += int) slots.push({ t, pausa: !!x.pausa && t < x.pausa[1] && t + dur > x.pausa[0] });
  const libres = slots.filter((s) => !s.pausa).length;
  const mn = p.min_booking_days, mx = Math.max(mn, p.max_booking_days);
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const masD = (n: number) => { const d = new Date(hoy); d.setDate(d.getDate() + n); return d; };
  const fer = new Map(b.fer.filter((f) => !f.borrar).map((f) => [f.fecha, f]));
  const nota = `Cada cita dura ${dur} min y se ofrece un horario cada ${int} min. ${mn === 0 ? 'Se puede agendar para hoy' : `Hay que agendar con ${mn} día${mn === 1 ? '' : 's'} de anticipación`} y hasta ${mx} días en el futuro.`;
  return (
    <>
      <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {CAMPOS.map(([k, t, h, paso]) => {
          const [min, max] = PARAMS_AGENDA[k];
          return (
            <Campo key={k} etiqueta={t} ayuda={h} type="number" claseEntrada={cn(b.cambios.params.includes(k) && CAMBIO)} min={min} max={max} step={paso ?? 1} value={p[k]}
              onChange={(e) => b.ponerParam(k, Number(e.target.value))} onBlur={(e) => b.ponerParam(k, Math.max(min, Math.min(max, Math.round(Number(e.target.value)) || min)))} />);
        })}
      </div>
      <p className={NOTA_ICONO}><Icono n="info" /> {nota}</p>
      <div className="flex min-w-0 flex-col gap-4 rounded-md border border-dashed border-border p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-extrabold"><span>Lo que ve quien agenda</span>
          <Seleccion className="w-44" aria-label="Día de ejemplo" valor={String(sim)} onCambiar={(v) => setSim(Number(v))} opciones={DIAS_CFG.map(([n, , t]) => ({ valor: String(n), etiqueta: t }))} /></div>
        <div className="flex flex-wrap items-center gap-2">
          {!x.on || !x.ok ? <span className={AYUDA}>Ese día la clínica no atiende.</span> : <>
            {slots.slice(0, 48).map((s) => <span key={s.t} className={cn(HORARIO, s.pausa ? 'bg-muted text-muted-foreground line-through opacity-45' : 'bg-primary/12 text-primary')} title={s.pausa ? 'Bloqueado por la pausa' : undefined}>{hora(s.t).replace(/ (a|p)\. m\./, '')}</span>)}
            {slots.length > 48 && <span className={cn(HORARIO, 'bg-muted text-muted-foreground')}>+{slots.length - 48}</span>}
            <small className="basis-full text-xs text-muted-foreground">{libres} horario{libres === 1 ? '' : 's'} de {dur} min{x.pausa && ` · pausa ${hora(x.pausa[0])} – ${hora(x.pausa[1])}`}</small>
          </>}
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <span>La página web deja agendar <b>{mn === 0 ? 'desde hoy' : mn === 1 ? 'desde mañana' : `desde el ${fechaLarga(masD(mn))}`}</b> hasta el <b>{fechaLarga(masD(mx))}</b> ({mx} días). Desde la Agenda se puede agendar para hoy.</span>
          <div className="flex flex-wrap gap-1">{Array.from({ length: 14 }, (_, i) => {
            const d = masD(i), f = fer.get(iso(d)), abierto = dias[((d.getDay() + 6) % 7)]!.activo;
            const cls = f && f.activo && !f.cierre ? 'bg-destructive/14 text-destructive-texto' : !abierto ? 'bg-muted text-muted-foreground' : i < mn || i > mx ? 'bg-muted text-muted-foreground opacity-55' : 'bg-ok/15 text-ok-texto';
            return <i key={i} className={cn('grid size-8 place-items-center rounded-md text-xs font-bold not-italic', cls, i === 0 && 'ring-2 ring-primary')} title={`${d.toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'short' })}${f ? ` · ${f.nombre}` : ''}`}>{d.getDate()}</i>;
          })}</div>
        </div>
      </div>
    </>
  );
}
