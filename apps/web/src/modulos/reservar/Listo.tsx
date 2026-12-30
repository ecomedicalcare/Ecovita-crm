import { hora, localeFechas, t } from './idioma';
import type { ConfigReserva } from '@ecovita/shared';
import { Icono, Boton } from '@/kit';
import { Button } from '@/components/ui/button';
import { ANTETITULO, Aviso } from '@/components/ecognia/Bloques';
import { VIDRIO } from '@/components/ecognia/Validacion';
import { cn } from '@/lib/utils';
import { deIso, masMinutos } from './fechas';
import { descargarIcs, utcIcs } from './ics';
import { paciente } from './datos';
import type { Reserva } from './useReserva';

const fmt = (o: Intl.DateTimeFormatOptions, f: string) => new Intl.DateTimeFormat(localeFechas(), o).format(deIso(f));
/** E5: en las páginas públicas los botones miden 48 px siempre (UI-RS-005, auditoría 29-dic-2026). */
const BOTON = 'h-12';

/**
 * res-4: la cita quedó registrada. El ✓ entra con un pequeño zoom (sin movimiento si se pidió reducirlo); el boleto lleva el
 * día y la hora grandes; las acciones son «Agregar a mi calendario» (la principal), «Cómo llegar» y «Cambiar o cancelar»
 * (el enlace privado «Mi cita» de lim-3b, el mismo del correo).
 */
export function Listo({ r, clinica }: { r: Reserva; clinica: ConfigReserva['clinica'] | undefined }) {
  const hecho = r.hecho!,
    confirmada = hecho.estado === 'confirmada',
    s = r.servicio,
    minutos = r.duracion || 30,
    estudio = [s?.nombre ?? r.estudio.trim(), ...r.mas.map((m) => m.nombre)].join(' + ');
  const calendario = () =>
    descargarIcs(
      {
        id: hecho.id,
        fecha: r.fecha,
        hora: r.hora,
        minutos,
        titulo: `${estudio} · ${clinica?.nombre ?? t('Cita')}`,
        lugar: clinica?.direccion || clinica?.nombre,
        descripcion: [
          `${t('Reserva')} #${hecho.id}`,
          ...[s, ...r.mas].map((x) => x?.preparacion && `${t('Preparación')} · ${x.nombre}: ${x.preparacion}`),
          clinica?.telefono && `${t('Teléfono')}: ${clinica.telefono}`,
        ]
          .filter(Boolean)
          .join('\n'),
      },
      `cita-${hecho.id}.ics`,
    );
  const fin = hora(masMinutos(r.hora, minutos)); // «hasta la 1:30», «hasta las 2:00»
  const mapa = clinica?.direccion
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${clinica.nombre}, ${clinica.direccion}`)}`
    : '';
  return (
    <section role="status" className={cn(VIDRIO, 'grid gap-6 p-6 max-sm:p-4')}>
      <div className="grid justify-items-center gap-4 text-center">
        <span className="grid size-16 place-items-center rounded-full bg-ok/10 text-ok-texto animable:animate-in animable:dur-entrada animable:fade-in-0 animable:zoom-in-50">
          <Icono n="circle-check" className="size-8" />
        </span>
        <hgroup className="grid gap-2">
          <h1 className="m-0 text-xl font-bold tracking-tight">
            {t(confirmada ? 'Su cita está confirmada' : 'Su cita quedó registrada')}
          </h1>
          <p className="m-0 text-sm text-muted-foreground">
            {t(
              confirmada
                ? 'Le esperamos ese día. Si necesita cambiarla o cancelarla, use el botón de abajo.'
                : 'La clínica le escribirá o le llamará para confirmarla.',
            )}
          </p>
        </hgroup>
      </div>

      {/* UI-RS-007: el boleto va en la misma superficie (sin caja dentro de caja); la línea discontinua separa la fecha del detalle */}
      <article aria-label={t('Su boleto')} className="mx-auto grid w-full max-w-110 border-y border-dashed border-border">
        <div className="grid gap-2 p-6 text-center max-sm:p-4">
          <p className={cn(ANTETITULO, 'm-0')}>{fmt({ weekday: 'long' }, r.fecha)}</p>
          <p className="m-0 text-4xl leading-none font-bold tracking-tight tabular-nums">{deIso(r.fecha).getDate()}</p>
          <p className="m-0 text-sm text-muted-foreground first-letter:uppercase">
            {fmt({ month: 'long', year: 'numeric' }, r.fecha)}
          </p>
          <p className="m-0 text-2xl font-bold tabular-nums">{hora(r.hora)}</p>
          <p className="m-0 text-sm text-muted-foreground">
            {t(fin.startsWith('1:') ? 'Hasta la {hora}' : 'Hasta las {hora}', { hora: fin })}
          </p>
        </div>
        <dl className="m-0 grid gap-2 border-t border-dashed border-border p-6 text-sm max-sm:p-4">
          {[
            [t(r.mas.length ? 'Estudios' : 'Estudio'), estudio],
            [t('Paciente'), paciente(r.datos)],
            [t('Reserva'), `#${hecho.id}`],
          ].map(([k, v]) => (
            <div key={k} className="flex min-w-0 justify-between gap-4">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="m-0 min-w-0 text-right font-semibold break-words tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </article>

      {[s, ...r.mas]
        .filter((x) => x?.preparacion)
        .map((x) => (
          <Aviso
            key={x!.id}
            tono="info"
            icono="clipboard-list"
            titulo={r.mas.length ? `${t('Preparación')} · ${x!.nombre}` : t('Preparación')}
            className="mx-auto w-full max-w-110"
          >
            {x!.preparacion}
          </Aviso>
        ))}

      <div className="mx-auto grid w-full max-w-110 gap-2">
        <Boton variante="primary" tamano="lg" className={BOTON} onClick={calendario}>
          <Icono n="calendar-plus" /> {t('Agregar a mi calendario')}
        </Boton>
        <a
          className="justify-self-center text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground pointer-coarse:py-3"
          href={`https://calendar.google.com/calendar/render?${new URLSearchParams({
            action: 'TEMPLATE',
            text: `${estudio} · ${clinica?.nombre ?? t('Cita')}`,
            dates: `${utcIcs(r.fecha, r.hora)}/${utcIcs(r.fecha, r.hora, minutos)}`,
            location: clinica?.direccion || clinica?.nombre || '',
            details: `${t('Reserva')} #${hecho.id}`,
          })}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          {t('O agregarla a Google Calendar')}
        </a>
        <div className={cn('grid gap-2', mapa && 'sm:grid-cols-2')}>
          {mapa && (
            <Button asChild variant="outline" size="lg" className={BOTON}>
              <a href={mapa} target="_blank" rel="noopener noreferrer">
                <Icono n="map-pin" /> {t('Cómo llegar')}
              </a>
            </Button>
          )}
          {hecho.codigo && (
            <Button asChild variant="outline" size="lg" className={BOTON}>
              <a href={`/mi-cita?c=${encodeURIComponent(hecho.codigo)}`}>
                <Icono n="pencil" /> {t('Cambiar o cancelar')}
              </a>
            </Button>
          )}
        </div>
      </div>
      {clinica?.telefono && (
        <p className="m-0 text-center text-sm text-muted-foreground">{t('¿Dudas? Llame al {tel}.', { tel: clinica.telefono })}</p>
      )}
    </section>
  );
}
