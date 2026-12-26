import { MOMENTOS } from '@ecovita/shared';
import { Icono, Interruptor } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { Tarjeta } from '../empresa/piezas';
import type { Seccion } from '../secciones/useSeccion';
import { AYUDA } from '../clases';
import { ENLACE } from './clases';

/**
 * Viaje del paciente (cfg-nt-viaje del CRM, RONDA 46): cada momento, desde que agenda hasta después de su cita, con su
 * interruptor; «Ver correo» abre su plantilla en el estudio de correos. Los marcados «Nuevo» son las mejoras de Carlos.
 */
export function Viaje({ s, ver }: { s: Seccion; ver: (k: string) => void }) {
  const on = MOMENTOS.filter((m) => s.b<boolean>(m.k)).length;
  return (
    <Tarjeta id="cfgNtViaje" icono="route" tinte="violet" titulo="Viaje del paciente" desc={`Lo que recibe el paciente desde que agenda hasta después de su cita · ${on} de ${MOMENTOS.length} momentos activos`}>
      <ol className="m-0 mb-3 grid list-none grid-cols-cfg-tipos-ancho gap-2 p-0">{MOMENTOS.map((m) => { const a = s.b<boolean>(m.k); return (
        <li key={m.k} className={cn('flex min-w-0 items-center gap-3 rounded-2xl border bg-card px-3 py-3 transition-opacity', a ? 'border-primary/45 ring-3 ring-primary/10' : 'border-border opacity-70')}>
          <span className={cn('grid size-9 flex-none place-items-center rounded-xl [&_svg]:size-4.5', a ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}><Icono n={m.ico} /></span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 [&_small]:text-xs [&_small]:text-muted-foreground"><b className="inline-flex flex-wrap items-center gap-1.5 text-sm">{m.t} {m.nuevo && <Insignia tono="ok">Nuevo</Insignia>}</b><small>{m.d}</small>
            <button type="button" className={cn(ENLACE, 'self-start text-xs')} onClick={() => ver(m.k)}>Ver correo <Icono n="arrow-right" /></button></div>
          <Interruptor checked={a} onChange={(e) => s.poner(m.k, e.target.checked)} aria-label={`${a ? 'Desactivar' : 'Activar'}: ${m.t}`} />
        </li>); })}</ol>
      <small className={AYUDA}><Icono n="info" /> Los envíos automáticos de Ecognia se activan el día del corte (30 de diciembre); desde entonces salen todos desde aquí.</small>
    </Tarjeta>
  );
}
