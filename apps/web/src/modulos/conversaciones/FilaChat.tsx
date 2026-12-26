import { NOMBRE_CHAT, type FilaConversacion } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { cuando } from './fechas';

export const nombreDe = (c: Pick<FilaConversacion, 'nombre' | 'telefono'>) => c.nombre || c.telefono || 'Sin nombre';
const DE = { paciente: '', recepcionista: 'Recepcionista: ', persona: 'Clínica: ' } as const;

/** Una conversación en la lista: quién, por dónde, lo último que se dijo y si espera respuesta. */
export function FilaChat({ c, abierta, abrir }: { c: FilaConversacion; abierta: boolean; abrir: () => void }) {
  return (
    <li>
      <button type="button" onClick={abrir} aria-current={abierta || undefined}
        className={cn('flex min-h-16 w-full min-w-0 flex-col gap-1 border-0 bg-transparent p-4 text-left text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring', abierta && 'bg-muted')}>
        <span className="flex w-full min-w-0 items-baseline justify-between gap-2">
          <b className="min-w-0 text-sm font-semibold break-words">{nombreDe(c)}</b>
          <time dateTime={c.en} className="flex-none text-xs text-muted-foreground">{cuando(c.en)}</time>
        </span>
        <span className="line-clamp-2 w-full text-sm break-words text-muted-foreground">{DE[c.ultimo_autor]}{c.ultimo}</span>
        <span className="mt-1 flex flex-wrap gap-2">
          <Insignia>{NOMBRE_CHAT[c.canal]}</Insignia>
          {c.pendiente ? <Insignia tono="aviso">Por contestar</Insignia> : c.estado === 'persona' && <Insignia tono="info">La lleva la clínica</Insignia>}
        </span>
      </button>
    </li>
  );
}
