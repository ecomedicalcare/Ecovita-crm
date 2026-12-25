import { useState } from 'react';
import { DIAS_CFG, PARAMS_AGENDA, type ParamAgenda } from '@ecovita/shared';
import { Icono } from '@/kit';
import { hora, leerDia, type BorradorHor } from './useBorradorHor';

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
      <div className="ck-grid ck-grid--4 cfg-hp-param">
        {CAMPOS.map(([k, t, h, paso]) => {
          const [min, max] = PARAMS_AGENDA[k];
          return (
            <label key={k} className="ck-field"><span className="ck-lbl">{t}</span>
              <input type="number" className={`ck-input${b.cambios.params.includes(k) ? ' cfg-cambio' : ''}`} min={min} max={max} step={paso ?? 1} value={p[k]}
                onChange={(e) => b.ponerParam(k, Number(e.target.value))} onBlur={(e) => b.ponerParam(k, Math.max(min, Math.min(max, Math.round(Number(e.target.value)) || min)))} />
              <small className="cfg-hint">{h}</small></label>);
        })}
      </div>
      <p className="cfg-hp-nota"><Icono n="info" /> {nota}</p>
      <div className="cfg-hp-sim">
        <div className="cfg-hp-sim__cab"><span>Lo que ve quien agenda</span>
          <select className="ck-select" value={sim} onChange={(e) => setSim(Number(e.target.value))} aria-label="Día de ejemplo">{DIAS_CFG.map(([n, , t]) => <option key={n} value={n}>{t}</option>)}</select></div>
        <div className="cfg-hp-slots">
          {!x.on || !x.ok ? <span className="cfg-hint">Ese día la clínica no atiende.</span> : <>
            {slots.slice(0, 48).map((s) => <span key={s.t} className={`cfg-hp-slot${s.pausa ? ' is-pausa' : ''}`} title={s.pausa ? 'Bloqueado por la pausa' : undefined}>{hora(s.t).replace(/ (a|p)\. m\./, '')}</span>)}
            {slots.length > 48 && <span className="cfg-hp-slot is-mas">+{slots.length - 48}</span>}
            <small className="cfg-hp-slots__tot">{libres} horario{libres === 1 ? '' : 's'} de {dur} min{x.pausa && ` · pausa ${hora(x.pausa[0])} – ${hora(x.pausa[1])}`}</small>
          </>}
        </div>
        <div className="cfg-hp-ventana">
          <span>La página web deja agendar <b>{mn === 0 ? 'desde hoy' : mn === 1 ? 'desde mañana' : `desde el ${fechaLarga(masD(mn))}`}</b> hasta el <b>{fechaLarga(masD(mx))}</b> ({mx} días). Desde la Agenda se puede agendar para hoy.</span>
          <div className="cfg-hp-ventana__dias">{Array.from({ length: 14 }, (_, i) => {
            const d = masD(i), f = fer.get(iso(d)), abierto = dias[((d.getDay() + 6) % 7)]!.activo;
            const cls = f && f.activo && !f.cierre ? 'is-fer' : !abierto ? 'is-cerrado' : i < mn || i > mx ? 'is-fuera' : 'is-ok';
            return <i key={i} className={`${cls}${i === 0 ? ' is-hoy' : ''}`} title={`${d.toLocaleDateString('es-DO', { weekday: 'long', day: 'numeric', month: 'short' })}${f ? ` · ${f.nombre}` : ''}`}>{d.getDate()}</i>;
          })}</div>
        </div>
      </div>
    </>
  );
}
