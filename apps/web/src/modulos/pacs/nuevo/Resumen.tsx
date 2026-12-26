import { Icono, Tarjeta } from '@/kit';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { TagModal, nombrePac } from '../comun/piezas';
import { tipoFinal, type FormNuevo } from './estado';

const PASOS = ['Solicitado', 'Imágenes', 'Informe', 'Entrega'];

/** Resumen en vivo: así quedará el estudio (número, tipo, paciente, etiquetas y los pasos del flujo). */
export function Resumen({ f }: { f: FormNuevo }) {
  const tipo = tipoFinal(f), anio = new Date().getFullYear();
  return (
    <aside className="min-w-0 lg:sticky lg:top-20">
      <Tarjeta libre como="div" clase="grid gap-2 p-4 sm:p-6">
        <span className="text-xs text-muted-foreground">Así quedará el estudio</span>
        <div className="font-mono text-base font-bold tracking-wide">{f.modalidad}-{anio}-······</div>
        <div className={cn('text-base font-bold break-words', !tipo && 'font-semibold text-muted-foreground')}>{tipo || 'Elige el tipo de estudio'}</div>
        <div className={cn('flex items-center gap-2 text-sm font-semibold [&>svg]:size-4', !f.paciente && 'text-muted-foreground')}><Icono n="user-round" /> {f.paciente ? nombrePac(f.paciente) : 'Sin paciente'}</div>
        <div className="flex flex-wrap items-center gap-2">
          <TagModal m={f.modalidad} />
          {f.prioridad !== 'normal' && <Insignia tono={f.prioridad === 'stat' ? 'peligro' : 'aviso'} icono={f.prioridad === 'stat' ? 'zap' : 'siren'}>{f.prioridad === 'stat' ? 'STAT' : 'Urgente'}</Insignia>}
          {f.urgente && f.prioridad === 'normal' && <Insignia tono="peligro" icono="siren">Urgente</Insignia>}
          {f.vigencia && <Insignia tono="info" icono="hourglass">Imágenes {f.vigencia} días</Insignia>}
        </div>
        <ol className="m-0 mt-2 grid list-none grid-cols-4 gap-2 p-0">
          {PASOS.map((t, i) => <li key={t} className={cn('grid justify-items-center gap-2 text-center text-2xs text-muted-foreground', i === 0 && 'font-bold text-foreground')}>
            <span className={cn('grid size-6 place-items-center rounded-full border border-border bg-muted font-bold', i === 0 && 'border-primary bg-primary text-primary-foreground')}>{i + 1}</span>{t}</li>)}
        </ol>
      </Tarjeta>
    </aside>
  );
}
