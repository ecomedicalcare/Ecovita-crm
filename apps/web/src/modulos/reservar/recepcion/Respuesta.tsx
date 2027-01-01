import { hora as hora12, t, t as tr } from '../idioma';
import type { ConfigReserva, RespuestaRecepcion } from '@ecovita/shared';
import { Icono, Boton, BotonEnlace } from '@/kit';
import { moneyCorto } from '@/kit/formato';
import { Aviso } from '@/components/ecognia/Bloques';
import { enlacesClinica, type ClinicaReserva } from '../clinica';
import { BurbujaChat } from '@/components/ecognia/BurbujaChat';
import { diaLargo } from '../fechas';
import type { CitaHecha } from './useRecepcion';

/** UI-IA-002 (auditoría 29-dic-2026): un número de 10 dígitos lleva +1 (plan de numeración de RD); uno corto se marca tal cual. */
const telLinea = (n: string) => { const d = n.replace(/\D/g, ''); return d.length === 10 ? `tel:+1${d}` : `tel:${d}`; };

const OPCION = 'h-auto min-h-12 max-w-full px-4 py-2 text-left whitespace-normal';

/** Las formas de hablar con la clínica, juntas; «Que me llamen» solo si la clínica eligió quién llama. */
function Contacto({ clinica, llamada }: { clinica: ClinicaReserva | null; llamada?: () => void }) {
  const e = clinica ? enlacesClinica(clinica) : { llamar: '', whatsapp: '', mapa: '' };
  const enlaces = [
    [e.llamar, 'phone', 'Llamar'],
    [e.whatsapp, 'message-circle', 'WhatsApp'],
    [e.mapa, 'map-pin', 'Cómo llegar'],
  ].filter(([h]) => h) as [string, string, string][];
  if (!enlaces.length && !llamada) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {enlaces.map(([href, icono, txt]) => (
        <BotonEnlace key={txt} variante="ghost" className={OPCION} href={href} {...(href.startsWith('tel:') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
            <Icono n={icono} /> {txt}
          </BotonEnlace>
      ))}
      {llamada && <Boton variante="ghost" className={OPCION} onClick={llamada}><Icono n="headset" /> {t('Que me llamen')}</Boton>}
    </div>
  );
}

/**
 * eco-8 · Una respuesta de la recepcionista: el texto y lo que se puede tocar. Los servicios, los turnos y las preguntas
 * solo se tocan en la última; en las anteriores queda el texto, para que nadie reserve un turno de una respuesta vieja.
 */
export function Respuesta({ r, cfg, ultima, error, preguntar, elegirTurno, llamada, esperar, cita }: {
  r: RespuestaRecepcion;
  cfg: Pick<ConfigReserva, 'clinica'>;
  ultima: boolean;
  error?: boolean;
  preguntar: (texto: string, elige?: number) => void;
  elegirTurno: (item: number, fecha: string, hora: string) => void;
  llamada: () => void;
  esperar: () => void;
  cita?: CitaHecha;
}) {
  if (r.urgente)
    return (
      <Aviso tono="peligro" icono="siren" titulo={t('Busque ayuda ahora')}>
        <div className="grid gap-4">
          <p className="m-0">{r.texto}</p>
          <div className="flex flex-wrap gap-2">
            <BotonEnlace variante="danger" className="min-h-12" href="tel:911"><Icono n="phone" /> {t('Llamar al 911')}</BotonEnlace>
            {r.linea && (
              <BotonEnlace variante="ghost" className="h-auto min-h-12 whitespace-normal" href={telLinea(r.linea.numero)}><Icono n="phone" /> {r.linea.nombre}: {r.linea.numero}</BotonEnlace>
            )}
          </div>
        </div>
      </Aviso>
    );
  return (
    <div className="grid min-w-0 gap-4">
      <BurbujaChat error={error} className="justify-self-start">{r.texto}</BurbujaChat>
      {ultima && !!r.servicios?.length && (
        <ul className="m-0 grid list-none gap-2 p-0" aria-label={t('Servicios')}>
          {r.servicios.map((s) => (
            <li key={s.id}>
              <Boton variante="ghost" className="h-auto min-h-12 w-full justify-between gap-4 px-4 py-2 text-left whitespace-normal" onClick={() => preguntar(s.nombre, s.id)}>
                <span className="min-w-0 break-words">{s.nombre}</span>
                {s.precio > 0 && <span className="flex-none text-muted-foreground tabular-nums">{moneyCorto(s.precio)}</span>}
              </Boton>
            </li>
          ))}
        </ul>
      )}
      {ultima && r.turnos?.map((t) => (
        <section key={t.fecha} className="grid gap-2">
          <h3 className="m-0 text-sm font-semibold first-letter:uppercase">{diaLargo(t.fecha)}</h3>
          <div className="flex flex-wrap gap-2">
            {t.horas.map((h) => (
              <Boton key={h} variante="ghost" className={`${OPCION} tabular-nums xxs:px-2`} aria-label={tr('Reservar el {dia} a las {hora}', { dia: diaLargo(t.fecha), hora: hora12(h) })} onClick={() => elegirTurno(r.contexto.item, t.fecha, h)}>
                {hora12(h)}
              </Boton>
            ))}
          </div>
        </section>
      ))}
      {cita?.preparacion && <Aviso tono="info" icono="clipboard-list" titulo={t('Preparación')}>{cita.preparacion}</Aviso>}
      {cita && <BotonEnlace variante="ghost" className="min-h-12 justify-self-start" href={`/mi-cita?c=${encodeURIComponent(cita.codigo)}`}><Icono n="pencil" /> {t('Cambiar o cancelar')}</BotonEnlace>}
      {ultima && r.espera && <Boton variante="ghost" className={`${OPCION} justify-self-start`} onClick={esperar}><Icono n="bell" /> {t('Avisarme si se libera un horario')}</Boton>}
      <Contacto clinica={r.contacto ? cfg.clinica : null} llamada={ultima && r.llamada ? llamada : undefined} />
      {ultima && r.opciones.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {r.opciones.map((o) => <Boton key={o} variante="soft" className={OPCION} onClick={() => preguntar(o)}>{o}</Boton>)}
        </div>
      )}
    </div>
  );
}
