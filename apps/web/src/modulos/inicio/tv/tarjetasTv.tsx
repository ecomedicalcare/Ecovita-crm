import type { ReactNode } from 'react';
import { cambioPct, porciento, type DatosDash, type DiaClinica, type TarjetaPanel } from '@ecovita/shared';
import { BarraDia } from '@/components/ecognia/BarraDia';
import { Icono, horaCorta, nf } from '@/kit';
import { BarrasEstado, MapaCalor } from '@/kit/graficas';
import { cn } from '@/lib/utils';
import { CifraTv } from './CifraTv';

/**
 * Tarjetas del Panel TV (dash-6; rehechas el 1-ene-2027: Carlos pidió datos más útiles, gráficas mejores e interacción).
 * Sin nombres de pacientes ni montos. Primero lo de ahora (sala de espera, atendidos, citas por hora) y después lo del
 * mes (citas de 30 días, mapa de calor) y lo urgente. Solo las tarjetas que esa persona tiene en su panel (con-6).
 */
export type TarjetaTv = { k: string; titulo: string; icono: string; cuerpo: ReactNode };

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const alto = () => Math.round(Math.min(window.innerHeight * 0.5, 520));
/** Cada cifra de la TV: el número grande que cuenta, su nombre y una línea de apoyo. */
const CIFRAS = 'grid grid-cols-panel-tv gap-4';
const CIFRA = 'grid content-start gap-1 border-s-3 border-border px-5.5 py-1.5';
const NUM = 'letra-panel-tv-cifra leading-none font-extrabold tabular-nums text-foreground';
const TXT = 'letra-panel-tv-texto text-muted-foreground';

function Cifra({ v, t, nota, tono, decimales, sufijo }: { v: number; t: string; nota?: string; tono?: 'aviso' | 'ok'; decimales?: number; sufijo?: string }) {
  return (
    <div className={cn(CIFRA, tono === 'aviso' && 'border-aviso', tono === 'ok' && 'border-ok')}>
      <b className={cn(NUM, tono === 'aviso' && 'text-aviso-texto')}><CifraTv v={v} decimales={decimales} sufijo={sufijo} /></b>
      <span className={TXT}>{t}</span>
      {nota && <small className="text-xl text-muted-foreground">{nota}</small>}
    </div>
  );
}

function Ahora({ dia, inasistencia, meta }: { dia: DiaClinica; inasistencia: number | null; meta: number | null }) {
  const e = dia.estados, s = dia.espera, delta = cambioPct(dia.total, dia.semana_pasada);
  const espera = e.en_sala ? `Esperan ${nf(s.ahora_min ?? 0)} min en promedio${s.mas_30 ? ` · ${nf(s.mas_30)} más de 30 min` : ''}`
    : s.promedio_min !== null ? `Hoy se esperó ${nf(s.promedio_min)} min` : 'Nadie esperando';
  return (
    <div className="grid gap-8">
      <div className={CIFRAS}>
        <Cifra v={dia.total} t="citas hoy" nota={delta === null ? undefined : `${delta > 0 ? '+' : ''}${delta} % frente a la semana pasada`} />
        <Cifra v={e.completada} t={`atendidos · ${porciento(e.completada, dia.total)} %`} tono="ok" />
        <Cifra v={e.en_sala} t="en sala ahora" nota={espera} tono={s.mas_30 ? 'aviso' : undefined} />
        {inasistencia !== null && <Cifra v={inasistencia} decimales={1} sufijo=" %" t="inasistencia (30 días)" nota={meta ? `Meta ${meta} %` : undefined} />}
      </div>
      {dia.total > 0 && <BarraDia pasos={e} grande />}
    </div>
  );
}

export function tarjetasDe(d: DatosDash): TarjetaTv[] {
  const out: TarjetaTv[] = [];
  const ag = d.agenda?.ok ? d.agenda.d : null, dia = d.dia ?? null, dada = (t: TarjetaPanel) => d.otorgadas.includes(t);
  if (dada('principal') && (dia || ag)) {
    out.push({ k: 'ahora', titulo: 'Ahora en la clínica', icono: 'activity', cuerpo: dia
      ? <Ahora dia={dia} inasistencia={ag ? ag.inasistencia.v : null} meta={d.metas.inasistencia ?? null} />
      : <div className={CIFRAS}><Cifra v={ag!.hoy.total} t="citas hoy" /><Cifra v={ag!.hoy.por_atender} t="por atender" />
        <Cifra v={ag!.inasistencia.v} decimales={1} sufijo=" %" t="inasistencia (30 días)" /></div> });
  }
  if (dada('principal') && dia && dia.total > 0) {
    const h0 = new Date().getHours();
    out.push({ k: 'horas', titulo: 'Citas de hoy por hora', icono: 'calendar-clock', cuerpo: (
      <BarrasEstado vista="2d" alto={alto()} etiqueta="Citas de hoy por hora" etiquetaPico="Hora pico" formato={(v) => `${nf(v)} ${v === 1 ? 'cita' : 'citas'}`}
        datos={dia.horas.map((h) => ({ clave: String(h.h), etiqueta: horaCorta(h.h).replace(' ', ''), valor: h.citas, nota: h.h === h0 ? 'Hora actual' : undefined,
          desglose: h.citas ? [{ n: 'Atendidas', v: h.atendidas }, { n: 'Por atender', v: h.citas - h.atendidas }] : undefined }))} />) });
  }
  if (ag && dada('principal')) out.push({ k: 'citas', titulo: 'Citas de los últimos 30 días', icono: 'chart-column', cuerpo: (
    <BarrasEstado vista="2d" alto={alto()} etiqueta="Citas por día" etiquetaPico="Día pico" meta={d.metas.citas_dia ?? undefined} formato={(v) => `${nf(v)} citas`}
      datos={ag.puntos.map((p) => ({ clave: p.k, etiqueta: String(+p.k.slice(8, 10)), valor: p.v, previo: p.previo ?? undefined, nota: p.fuera ?? undefined, anotacion: p.anotaciones.join(' · ') || undefined }))} />) });
  if (ag && dada('calor') && d.permisos.graficos) {
    const { m, hmin, hmax } = ag.citas.heat, horas = Array.from({ length: hmax - hmin + 1 }, (_, j) => hmin + j);
    out.push({ k: 'calor', titulo: 'Cuándo se llena la agenda', icono: 'flame', cuerpo: (
      <MapaCalor vista="2d" etiqueta="Citas por día y hora" etiquetaPico="Hora pico" formato={(v) => `${nf(v)} citas`} filas={DIAS} columnas={horas.map(horaCorta)}
        ejeColumnas={horas.map(horaCorta)} valores={m.map((f) => horas.map((h) => f[h] ?? 0))} />) });
  }
  if (d.alertas.length) out.push({ k: 'urgente', titulo: 'Lo urgente', icono: 'bell', cuerpo: (
    <ul className="m-0 grid list-none gap-3 p-0 lg:grid-cols-2">{d.alertas.slice(0, 6).map((a) => (
      <li key={a.titulo} className={cn('flex items-center gap-4 rounded-2xl bg-muted px-5 py-3.5 letra-panel-tv-fila [&_b]:cifra-alerta-panel-tv [&_b]:tabular-nums',
        a.nivel === 'danger' ? '[&_b]:text-destructive-texto' : a.nivel === 'warning' ? '[&_b]:text-aviso-texto' : '[&_b]:text-info-texto')}>
        <Icono n={a.nivel === 'danger' ? 'circle-alert' : a.nivel === 'warning' ? 'triangle-alert' : 'info'} /><b>{a.valor}</b><span>{a.titulo}</span></li>))}</ul>) });
  return out;
}
