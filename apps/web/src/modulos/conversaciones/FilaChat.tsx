import { NOMBRE_CHAT, type FilaConversacion } from '@ecovita/shared';
import { Insignia } from '@/components/ecognia/Insignias';
import { cn } from '@/lib/utils';
import { cuando, espera, pasado } from './fechas';

export const nombreDe = (c: Pick<FilaConversacion, 'nombre' | 'telefono'>) => c.nombre || c.telefono || 'Sin nombre';
const DE = { paciente: '', recepcionista: 'Recepcionista: ', persona: 'Clínica: ' } as const;

/** Cuánto lleva esperando, en rojo cuando pasa del tiempo que fijó la clínica. */
export function Espera({ c, limite }: { c: Pick<FilaConversacion, 'pendiente' | 'espera'>; limite: number }) {
  if (!c.pendiente) return null;
  if (!c.espera) return <Insignia tono="aviso">Por contestar</Insignia>;
  const tarde = pasado(c.espera, limite);
  return <Insignia tono={tarde ? 'peligro' : 'aviso'} icono={tarde ? 'alarm-clock' : 'clock'}>Espera: {espera(c.espera).toLowerCase()}</Insignia>;
}

/** Una conversación en la lista: quién, por dónde, lo último que se dijo, cuánto espera, de quién es y sus etiquetas. */
export function FilaChat({ c, abierta, limite, yo, abrir }: { c: FilaConversacion; abierta: boolean; limite: number; yo: number; abrir: () => void }) {
  return (
    <li>
      <button type="button" onClick={abrir} aria-current={abierta || undefined}
        className={cn('flex min-h-16 w-full min-w-0 flex-col gap-1 border-0 bg-transparent p-4 text-left text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring', abierta && 'bg-muted')}>
        <span className="flex w-full min-w-0 items-baseline justify-between gap-2">
          <b className="min-w-0 text-sm font-semibold break-words">{nombreDe(c)}</b>
          <time dateTime={c.en} className="flex-none text-xs text-muted-foreground">{cuando(c.en)}</time>
        </span>
        <span className="line-clamp-2 w-full text-sm break-words text-muted-foreground">{DE[c.ultimo_autor]}{c.ultimo}</span>
        {c.hallado && <span className="line-clamp-2 w-full text-sm break-words text-foreground">Encontrado: «{c.hallado}»</span>}
        <span className="mt-1 flex flex-wrap gap-2">
          {c.urgente && c.pendiente && <Insignia tono="peligro" icono="siren">Urgente</Insignia>}
          <Espera c={c} limite={limite} />
          <Insignia>{NOMBRE_CHAT[c.canal]}</Insignia>
          {c.atiende && <Insignia tono="info" icono="user-round">{c.atiende_id === yo ? 'Mía' : c.atiende}</Insignia>}
          {c.etiquetas.map((e) => <Insignia key={e} icono="tag">{e}</Insignia>)}
        </span>
      </button>
    </li>
  );
}
