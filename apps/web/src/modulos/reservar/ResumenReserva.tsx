import type { ReactNode } from 'react';
import { Icono, Boton } from '@/kit';
import { Aviso, ANTETITULO } from '@/components/ecognia/Bloques';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { moneyCorto } from '@/kit/formato';
import { cn } from '@/lib/utils';
import { diaLargo, masMinutos } from './fechas';
import { iconoServicio } from './servicios';
import { AccionPrincipal } from './Accion';
import { enlacesClinica, horarioDeHoy } from './clinica';
import { paciente } from './datos';
import { hora, t } from './idioma';
import type { Reserva } from './useReserva';
import type { ConfigReserva } from '@ecovita/shared';

const Fila = ({ icono, etiqueta, children }: { icono: string; etiqueta: string; children: ReactNode }) => (
  <div className="flex min-w-0 items-start gap-2">
    <CajaIcono icono={icono} />
    <div className="grid min-w-0 gap-2">
      <span className={ANTETITULO}>{etiqueta}</span>
      {children}
    </div>
  </div>
);

const ENLACE =
  'inline-flex min-h-6 pointer-coarse:min-h-12 items-center gap-1 text-sm font-semibold text-primary dark:text-primary-claro no-underline hover:underline';

/**
 * res-5 (V3, Carlos 14-dic-2026): en el paso 1, antes de elegir, la columna muestra la clínica (horario de hoy,
 * dirección con «Cómo llegar» y teléfono) en vez de «Sin elegir»: es cuando el paciente más necesita confianza.
 */
function LaClinica({ cfg }: { cfg: ConfigReserva }) {
  const k = cfg.clinica,
    e = enlacesClinica(k),
    hoy = horarioDeHoy(cfg.horario);
  return (
    <div className="grid gap-6">
      <h2 className={cn(ANTETITULO, 'm-0')}>{t('La clínica')}</h2>
      {hoy && (
        <Fila icono="clock" etiqueta={hoy.dia}>
          <b>{hoy.texto}</b>
        </Fila>
      )}
      {k.direccion && (
        <Fila icono="map-pin" etiqueta={t('Dirección')}>
          <b className="break-words">{k.direccion}</b>
          {e.mapa && (
            <a className={ENLACE} href={e.mapa} target="_blank" rel="noopener noreferrer">
              {t('Cómo llegar')} <Icono n="chevron-right" className="size-4" />
            </a>
          )}
        </Fila>
      )}
      {(k.telefono || k.whatsapp) && (
        <Fila icono="phone" etiqueta={t('¿Prefiere llamar?')}>
          {k.telefono && (
            <a
              className="inline-flex min-h-6 items-center font-bold text-foreground tabular-nums no-underline pointer-coarse:min-h-12"
              href={e.llamar}
            >
              {k.telefono}
            </a>
          )}
          {e.whatsapp && (
            <a className={ENLACE} href={e.whatsapp} target="_blank" rel="noopener noreferrer">
              {t('Escribir por WhatsApp')} <Icono n="chevron-right" className="size-4" />
            </a>
          )}
        </Fila>
      )}
    </div>
  );
}

/** El detalle de la cita: estudio, día y hora, paciente y preparación (en la columna y en la hoja del celular). */
export function DetalleCita({ r }: { r: Reserva }) {
  const s = r.servicio,
    nombre = s?.nombre ?? r.estudio.trim();
  return (
    <>
      <div className="grid gap-6">
        <Fila icono={iconoServicio(s?.categoria || nombre)} etiqueta={t(r.mas.length ? 'Estudios' : 'Estudio')}>
          <b className="break-words">{nombre || t('Sin elegir')}</b>
          {r.mas.map((m) => (
            <b key={m.id} className="break-words">
              + {m.nombre}
            </b>
          ))}
          {s && (
            <span className="text-sm text-muted-foreground tabular-nums">
              {[r.duracion ? `${r.duracion} min` : '', r.precio ? moneyCorto(r.precio) : '']
                .filter(Boolean)
                .join(' · ')}
            </span>
          )}
        </Fila>
        <Fila icono="calendar-days" etiqueta={t('Día y hora')}>
          <b className="break-words first-letter:uppercase">
            {r.fecha ? diaLargo(r.fecha) : t('Sin elegir')}
            {r.hora && <span className="whitespace-nowrap"> · {hora(r.hora)}</span>}
          </b>
          {r.hora && r.duracion ? (
            <span className="text-sm text-muted-foreground">
              {t('Termina a las {hora}', { hora: hora(masMinutos(r.hora, r.duracion)) })}
            </span>
          ) : null}
        </Fila>
        {paciente(r.datos) && r.paso >= 2 && (
          <Fila icono="user" etiqueta={t('Paciente')}>
            <b className="break-words">{paciente(r.datos)}</b>
          </Fila>
        )}
      </div>
      {[s, ...r.mas]
        .filter((x) => x?.preparacion)
        .map((x) => (
          <Aviso key={x!.id} tono="info" icono="clipboard-list" titulo={r.mas.length ? `${t('Preparación')} · ${x!.nombre}` : t('Preparación')}>
            {x!.preparacion}
          </Aviso>
        ))}
    </>
  );
}

/**
 * res-2: «Su cita» al lado del paso, separada por una línea y sin caja propia (debajo en tablet vertical y celular): estudio, día y hora, preparación y paciente, con
 * la única acción principal de la página (Continuar o Reservar cita) y «Atrás».
 */
export function ResumenReserva({ cfg, r, className }: { cfg: ConfigReserva; r: Reserva; className?: string }) {
  const clinica = r.paso === 0 && !r.servicio && !r.estudio.trim();
  return (
    <aside
      aria-label={t(clinica ? 'La clínica' : 'Su cita')}
      // res-5 (C1): en el celular no se repite debajo; la barra fija de abajo lo lleva y abre la hoja
      className={cn(
        'grid content-start gap-6 border-border max-lg:border-t max-lg:pt-6 max-md:hidden lg:border-l lg:pl-6',
        className,
      )}
    >
      {clinica ? (
        <LaClinica cfg={cfg} />
      ) : (
        <>
          <h2 className={cn(ANTETITULO, 'm-0')}>{t('Su cita')}</h2>
          <DetalleCita r={r} />
        </>
      )}
      <div className="grid gap-2 max-lg:hidden">
        <AccionPrincipal r={r} className="h-12" />
        {r.paso > 0 && (
          <Boton variante="ghost" tamano="lg" className="h-12" onClick={r.volver} disabled={r.enviando}>
            <Icono n="arrow-left" /> {t('Atrás')}
          </Boton>
        )}
      </div>
    </aside>
  );
}
