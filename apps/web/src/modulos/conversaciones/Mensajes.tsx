import { Fragment } from 'react';
import type { DetalleConversacion, MensajeChat } from '@ecovita/shared';
import { Icono } from '@/kit';
import { cn } from '@/lib/utils';
import { claveDia, diaDe, hora } from './fechas';

const ESTADO: Partial<Record<MensajeChat['estado'], string>> = { enviando: 'Enviando', enviado: 'Enviado', entregado: 'Entregado', leido: 'Leído' };

/** Los mensajes, del más viejo al más nuevo: a la izquierda el paciente y a la derecha la clínica, con quién lo escribió. */
export function Mensajes({ d }: { d: DetalleConversacion }) {
  return (
    <ol className="m-0 flex list-none flex-col gap-4 p-0">
      {d.mensajes.map((m, i) => {
        const suyo = m.autor === 'paciente', nuevo = !i || claveDia(d.mensajes[i - 1]!.en) !== claveDia(m.en);
        const quien = suyo ? 'Paciente' : m.autor === 'recepcionista' ? 'Recepcionista' : (m.quien ?? 'Desde la app de Instagram');
        return (
          <Fragment key={m.id}>
            {nuevo && <li className="text-center text-xs text-muted-foreground first-letter:uppercase">{diaDe(m.en)}</li>}
            <li className={cn('flex max-w-prose min-w-0 flex-col gap-1', suyo ? 'mr-8 items-start self-start' : 'ml-8 items-end self-end')}>
              <p className={cn('m-0 max-w-full rounded-lg border px-4 py-2 text-sm break-words whitespace-pre-wrap text-foreground', suyo ? 'border-border bg-muted' : 'border-primary/25 bg-primary/10')}>{m.texto}</p>
              <span className="text-xs text-muted-foreground">{quien}, {hora(m.en)}{!suyo && ESTADO[m.estado] ? ` · ${ESTADO[m.estado]}` : ''}</span>
              {m.estado === 'fallido' && <span role="note" className="flex items-start gap-1 text-xs text-destructive-texto"><Icono n="circle-alert" className="mt-px size-3.5 flex-none" /> No le llegó. {m.error}</span>}
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}
