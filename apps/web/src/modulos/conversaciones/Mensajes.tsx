import { Fragment } from 'react';
import { NOMBRE_CHAT, type CanalChat, type DetalleConversacion, type EnvioChat, type MensajeChat, type NotaChat } from '@ecovita/shared';
import { BotonIcono, Icono, confirmar, toast } from '@/kit';
import { cn } from '@/lib/utils';
import { BurbujaChat } from '@/components/ecognia/BurbujaChat';
import * as api from './api';
import { claveDia, diaDe, hora } from './fechas';

const ESTADO: Partial<Record<MensajeChat['estado'], string>> = { enviando: 'Enviando', enviado: 'Enviado', entregado: 'Entregado', leido: 'Leído' };

/** Nota interna: con otro aspecto y a todo lo ancho, para que nadie la confunda con un mensaje al paciente. */
function Nota({ n }: { n: NotaChat }) {
  const quitar = async () => {
    if (!(await confirmar({ title: '¿Quitar esta nota?', text: 'Nadie más la podrá leer.', confirmButtonText: 'Quitar' })).isConfirmed) return;
    try { toast('ok', await api.enviar('nota_quitar', { nota: n.id })); } catch (e) { toast('error', (e as Error).message); }
  };
  return (
    <li className="flex min-w-0 flex-wrap items-start gap-2 rounded-lg border border-dashed border-aviso/50 bg-aviso/10 p-4 text-sm text-foreground">
      <Icono n="lock" className="mt-0.5 size-4 flex-none text-aviso-texto" />
      <div className="min-w-0 flex-1 basis-32">
        <p className="m-0 break-words whitespace-pre-wrap">{n.texto}</p>
        <p className="m-0 mt-1 text-xs text-muted-foreground">Nota interna de {n.mia ? 'ti' : (n.quien ?? 'alguien de la clínica')}, {hora(n.en)}</p>
      </div>
      {n.mia && <BotonIcono icono="trash-2" etiqueta="Quitar la nota" className="pointer-coarse:size-12" onClick={() => void quitar()} />}
    </li>
  );
}

/** Lo que alguien contestó fuera de Ecognia. */
const FUERA: Record<CanalChat, string> = { whatsapp: 'Desde WhatsApp', instagram: 'Desde la app de Instagram', messenger: 'Desde la página de Facebook' };

const POR = { whatsapp: 'WhatsApp', sms: 'SMS', correo: 'correo' } as const;
/** Lo que Ecognia le envió solo: un renglón al centro, para que no parezca que lo escribió alguien en este chat. */
function Envio({ e }: { e: EnvioChat }) {
  return (
    <li className="flex min-w-0 items-start gap-2 rounded-lg bg-muted p-4 text-sm text-foreground">
      <Icono n={e.canal === 'correo' ? 'mail' : e.cita ? 'bell' : 'file-text'} className="mt-0.5 size-4 flex-none text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <p className="m-0 font-semibold break-words">{e.que}</p>
        {e.texto && <p className="m-0 mt-1 break-words whitespace-pre-wrap">{e.texto}</p>}
        <p className="m-0 mt-1 text-xs text-muted-foreground">{e.ok ? 'Lo envió' : 'Lo intentó enviar'} Ecognia por {POR[e.canal]}, {hora(e.en)}</p>
        {!e.ok && <p role="note" className="m-0 mt-1 flex items-start gap-1 text-xs text-destructive-texto"><Icono n="circle-alert" className="size-4 flex-none" /> No salió.</p>}
        {e.cita && <a className="mt-1 inline-flex items-center text-sm text-foreground underline underline-offset-4 pointer-coarse:min-h-12" href={`/agenda?cita=${e.cita}`}>Ver la cita</a>}
      </div>
    </li>
  );
}

function Mensaje({ m, varios }: { m: MensajeChat; /** El hilo junta varios canales: cada mensaje dice por dónde fue. */ varios: boolean }) {
  const suyo = m.autor === 'paciente', quien = suyo ? 'Paciente' : m.autor === 'recepcionista' ? 'Recepcionista' : (m.quien ?? FUERA[m.canal]);
  return (
    <li className={cn('flex max-w-prose min-w-0 flex-col gap-1', suyo ? 'mr-8 items-start self-start' : 'ml-8 items-end self-end')}>
      <BurbujaChat propio={!suyo}>{m.texto}</BurbujaChat>
      <span className="text-xs text-muted-foreground">{quien}, {hora(m.en)}{varios ? ` · ${NOMBRE_CHAT[m.canal]}` : ''}{!suyo && ESTADO[m.estado] ? ` · ${ESTADO[m.estado]}` : ''}</span>
      {m.estado === 'fallido' && <span role="note" className="flex items-start gap-1 text-xs text-destructive-texto"><Icono n="circle-alert" className="size-4 flex-none" /> No le llegó. {m.error}</span>}
    </li>
  );
}

/** Los mensajes, del más viejo al más nuevo: a la izquierda el paciente y a la derecha la clínica, con las notas internas y los avisos de Ecognia en su momento. */
export function Mensajes({ d }: { d: DetalleConversacion }) {
  const todo = [...d.mensajes.map((m) => ({ k: `m${m.id}`, en: m.en, ver: <Mensaje m={m} varios={!!d.unidas.length} /> })), ...d.notas.map((n) => ({ k: `n${n.id}`, en: n.en, ver: <Nota n={n} /> })),
    ...d.envios.map((e) => ({ k: `e${e.id}`, en: e.en, ver: <Envio e={e} /> }))].sort((a, b) => Date.parse(a.en) - Date.parse(b.en));
  return (
    <ol className="m-0 flex list-none flex-col gap-4 p-0">
      {todo.map((x, i) => (
        <Fragment key={x.k}>
          {(!i || claveDia(todo[i - 1]!.en) !== claveDia(x.en)) && <li className="text-center text-xs text-muted-foreground first-letter:uppercase">{diaDe(x.en)}</li>}
          {x.ver}
        </Fragment>
      ))}
    </ol>
  );
}
