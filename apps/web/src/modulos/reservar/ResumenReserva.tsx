import type { ReactNode } from 'react';
import { Icono } from '@/kit';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Aviso, ANTETITULO } from '@/components/ecognia/Bloques';
import { CajaIcono } from '@/components/ecognia/Insignias';
import { hora12 } from '@/components/ecognia/CamposTiempo';
import { moneyCorto } from '@/kit/formato';
import { cn } from '@/lib/utils';
import { diaLargo, masMinutos } from './fechas';
import { iconoServicio } from './servicios';
import { PASOS, type Reserva } from './useReserva';

const Fila = ({ icono, etiqueta, children }: { icono: string; etiqueta: string; children: ReactNode }) => (
  <div className="flex min-w-0 items-start gap-2">
    <CajaIcono icono={icono} />
    <div className="grid min-w-0 gap-1">
      <span className={ANTETITULO}>{etiqueta}</span>
      {children}
    </div>
  </div>
);

/**
 * res-2: «Tu cita» al lado del paso (debajo en tablet vertical y celular): estudio, día y hora, preparación y paciente, con
 * la única acción principal de la página (Continuar o Reservar cita) y «Atrás».
 */
export function ResumenReserva({ r, className }: { r: Reserva; className?: string }) {
  const s = r.servicio, ultimo = r.paso === PASOS.length - 1, nombre = s?.nombre ?? r.estudio.trim();
  return (
    <aside aria-label="Tu cita" className={cn('ck-card grid content-start gap-4 p-6 max-sm:p-4', className)}>
      <h2 className={cn(ANTETITULO, 'm-0')}>Tu cita</h2>
      <Fila icono={iconoServicio(s?.categoria || nombre)} etiqueta="Estudio">
        <b className="break-words">{nombre || 'Sin elegir'}</b>
        {s && <span className="text-sm text-muted-foreground tabular-nums">{[s.duracion ? `${s.duracion} min` : '', s.precio ? moneyCorto(s.precio) : ''].filter(Boolean).join(' · ')}</span>}
      </Fila>
      <Fila icono="calendar-days" etiqueta="Día y hora">
        <b className="break-words first-letter:uppercase">{r.fecha ? `${diaLargo(r.fecha)}${r.hora ? ` · ${hora12(r.hora)}` : ''}` : 'Sin elegir'}</b>
        {r.hora && s?.duracion ? <span className="text-sm text-muted-foreground">Termina a las {hora12(masMinutos(r.hora, s.duracion))}</span> : null}
      </Fila>
      {r.datos.nombre.trim() && r.paso >= 2 && (
        <Fila icono="user" etiqueta="Paciente"><b className="break-words">{r.datos.nombre}</b></Fila>
      )}
      {s?.preparacion && <Aviso tono="aviso" titulo="Preparación">{s.preparacion}</Aviso>}
      <div className="grid gap-2">
        {ultimo ? (
          <Button size="lg" className="pointer-coarse:h-12" onClick={() => void r.enviar()} disabled={r.enviando}>
            {r.enviando ? <Spinner /> : <Icono n="calendar-check" />} Reservar cita
          </Button>
        ) : (
          <Button size="lg" className="pointer-coarse:h-12" onClick={r.seguir} disabled={!r.puede}>
            Continuar <Icono n="arrow-right" />
          </Button>
        )}
        {r.paso > 0 && (
          <Button variant="ghost" size="lg" className="pointer-coarse:h-12" onClick={r.volver} disabled={r.enviando}>
            <Icono n="arrow-left" /> Atrás
          </Button>
        )}
      </div>
    </aside>
  );
}
