import { porciento, type DiaClinica } from '@ecovita/shared';
import { BarraDia } from '@/components/ecognia/BarraDia';
import { Aviso } from '@/components/ecognia/Bloques';
import { Icono, Tarjeta, horaCorta, nf } from '@/kit';
import { BarrasEstado, TarjetaGrafica } from '@/kit/graficas';
import { DIA_SEMANA, H } from './clases';

/**
 * «Cómo va el día» (Carlos, 1-ene-2027: lo que le sirve al equipo administrativo): la barra del día con cada paciente
 * en su paso (atendidos, en atención, en sala, por llegar, no vinieron), cuánto se espera y quién lleva demasiado en
 * sala. Los colores son los semánticos del kit; el orden va de lo hecho a lo que falta, como se lee el día.
 */
export function ComoVaElDia({ d }: { d: DiaClinica }) {
  const e = d.estados;
  const antes = d.semana_pasada;
  return (
    <Tarjeta>
      <div className="grid gap-2">
        <h2 className={H}><Icono n="users" /> Cómo va el día</h2>
        <p className="m-0 text-sm text-muted-foreground">
          {d.total ? <><b className="text-foreground tabular-nums">{nf(d.total)}</b> {d.total === 1 ? 'cita' : 'citas'} hoy · {porciento(e.completada, d.total)} % ya atendidas</> : 'No hay citas hoy.'}
          {antes > 0 && ` · el ${DIA_SEMANA()} pasado hubo ${nf(antes)}`}
        </p>
      </div>
      {d.total > 0 && <BarraDia pasos={e} />}
      <Espera d={d} />
    </Tarjeta>
  );
}

function Espera({ d }: { d: DiaClinica }) {
  const s = d.espera;
  if (s.mas_30 > 0) return (
    <Aviso tono="aviso" icono="hourglass" titulo={s.mas_30 === 1 ? '1 paciente lleva más de 30 minutos en sala' : `${s.mas_30} pacientes llevan más de 30 minutos en sala`}>
      La espera más larga va por {nf(s.maxima_min ?? 0)} min. Revisa la sala de espera en la Agenda.
    </Aviso>);
  const partes = [
    d.estados.en_sala ? `${nf(d.estados.en_sala)} en sala ahora, ${nf(s.ahora_min ?? 0)} min en promedio` : 'Nadie esperando en sala ahora',
    s.promedio_min !== null && `hoy se esperó ${nf(s.promedio_min)} min de la llegada a la atención`,
  ].filter(Boolean);
  return <p className="m-0 flex items-start gap-2 text-sm text-muted-foreground [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:flex-none"><Icono n="hourglass" />{partes.join(' · ')}.</p>;
}

/** Citas de cada hora de hoy; la burbuja dice cuántas ya se atendieron. La hora actual lleva su nota. */
export function CitasPorHora({ d, uid }: { d: DiaClinica; uid: number }) {
  const ahora = new Date().getHours();
  return (
    <TarjetaGrafica clave={`envivo:${uid}:citas-hora`} titulo="Citas de hoy por hora" icono="calendar-clock" sub="Sin canceladas · la burbuja dice cuántas ya se atendieron">
      {(vista, giro) => (
        <BarrasEstado vista={vista} giro={giro} etiqueta="Citas de hoy por hora" etiquetaPico="Hora pico" formato={(v) => `${nf(v)} ${v === 1 ? 'cita' : 'citas'}`}
          datos={d.horas.map((h) => ({ clave: String(h.h), etiqueta: horaCorta(h.h).replace(' ', ''), valor: h.citas,
            nota: h.h === ahora ? 'Hora actual' : undefined,
            desglose: h.citas ? [{ n: 'Atendidas', v: h.atendidas }, { n: 'Por atender', v: h.citas - h.atendidas }] : undefined }))} />
      )}
    </TarjetaGrafica>
  );
}
