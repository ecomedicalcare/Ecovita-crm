import { useEffect, useRef, useState } from 'react';
import { ideasIa, textoPlanoIa, type SeccionInforme, type TextosInforme } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, abrirMenu, confirmar, fechaHora, toast } from '@/kit';
import { Aviso } from '@/components/ecognia/Bloques';
import { Chip } from '@/components/ecognia/Chips';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { PasarAlInforme, type Pase } from './PasarAlInforme';
import { Preguntar } from './Preguntar';
import { Respuesta } from './Respuesta';
import { TextoVivo } from './TextoVivo';
import type { ChatIaPacs } from './useChatIa';

/**
 * Chat con IA sobre el estudio, en el panel al lado de la hoja (plan de mejoras de la IA, ronda 2). Las conversaciones quedan en
 * el estudio y se pueden tener varias. Cada respuesta pasa a una sección del informe (completa o solo lo seleccionado).
 */
interface P { chat: ChatIaPacs; estudio: { modalidad: string; tipo: string }; textos: () => TextosInforme; aplicar: (k: SeccionInforme, html: string) => void; repartir: (t: TextosInforme) => void; /** Por qué no se puede preguntar ahora. */ motivo: string; txt: string; setTxt: (f: (x: string) => string) => void }
const BURBUJA = 'rounded-md border border-border bg-muted p-4 text-sm';

export function ChatIa({ chat: c, estudio, textos, aplicar, repartir, motivo, txt, setTxt }: P) {
  const [editando, setEditando] = useState<number | null>(null), [pase, setPase] = useState<Pase | null>(null), [hubo, setHubo] = useState(false);
  const caja = useRef<HTMLDivElement>(null), abajo = useRef(true), { msgs, vivo, fallo } = c;
  // Sigue el texto que llega, salvo que la persona haya subido a leer
  useEffect(() => { const x = caja.current; if (x && abajo.current) x.scrollTop = x.scrollHeight; }, [msgs, vivo, fallo]);
  const enfocar = () => requestAnimationFrame(() => document.getElementById('ia-chat-pregunta')?.focus());
  /** La pregunta vuelve al campo, delante de lo que se estuviera escribiendo, y si era una edición lo sigue siendo. */
  const volver = (m: string, desde?: number) => { setTxt((x) => (x.trim() ? `${m}\n${x}` : m)); setEditando(desde ?? null); };
  const mandar = async (m: string, desde?: number) => { abajo.current = true; setHubo(true); setEditando(null); if (!(await c.mandar(m, desde))) { volver(m, desde); toast('info', 'La paraste antes de que llegara la respuesta.'); } };
  const enviar = () => { const m = txt.trim(); setTxt(() => ''); void mandar(m, editando ?? undefined); };
  const ver = (b: HTMLElement) => abrirMenu(b, [
    ...c.convs.map((x) => ({ ico: 'message-circle', txt: `${(x.titulo || 'Conversación').slice(0, 40)} · ${fechaHora(x.creado)}`, actual: x.id === c.conv, fn: () => { abajo.current = true; setEditando(null); void c.abrir(x.id); } })),
    !!c.conv && { ico: 'trash-2', txt: 'Borrar esta conversación', danger: true, fn: () => void confirmar({ title: '¿Borrar esta conversación?', text: 'El informe no cambia.', confirmButtonText: 'Borrar' }).then((r) => { if (r.isConfirmed) void c.borrar(); }) },
  ]);
  const t = textos(), ultima = msgs?.at(-1)?.id;
  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex items-center gap-2">
        <p className="m-0 min-w-0 flex-1 truncate text-xs text-muted-foreground">{c.conv ? c.convs.find((x) => x.id === c.conv)?.titulo : 'Conversación nueva'}</p>
        {c.convs.length > 0 && <BotonIcono icono="history" etiqueta="Conversaciones de este estudio" disabled={!!vivo} onClick={(e) => ver(e.currentTarget)} />}
        <BotonIcono icono="plus" etiqueta="Nueva conversación" disabled={!!vivo || !msgs?.length} onClick={() => { c.nueva(); setEditando(null); enfocar(); }} />
      </div>
      <div ref={caja} tabIndex={0} role="log" aria-live="off" aria-label="Conversación con la IA" className="ck-scroll grid max-h-96 grid-cols-1 content-start gap-4 overflow-y-auto overscroll-contain"
        onScroll={(e) => { const x = e.currentTarget; abajo.current = x.scrollHeight - x.scrollTop - x.clientHeight < 48; }}>
        {c.noAbre ? <Aviso tono="peligro" accion={<Boton tamano="sm" onClick={() => void c.abrir(c.conv)}>Intentar de nuevo</Boton>}>{c.noAbre}</Aviso>
          : !msgs ? <div className="grid gap-2" aria-busy="true"><Skeleton className="h-16" /><Skeleton className="h-24" /></div>
          : !msgs.length && !vivo ? (
            <div className="grid gap-4">
              <p className="m-0 text-sm text-muted-foreground">La IA lee el tipo de estudio, la indicación, la edad, el sexo y lo que ya escribiste. No ve las imágenes ni el nombre del paciente.</p>
              <div className="flex flex-wrap gap-2">{ideasIa(estudio, !!textoPlanoIa(`${t.hallazgos}${t.conclusion}`)).map((i) => <Chip key={i} amplio disabled={!!motivo} onClick={() => void mandar(i)}>{i}</Chip>)}</div>
            </div>
          ) : msgs.map((m, n) => m.rol === 'user' ? (
            <div key={m.id || 'nueva'} className={cn('ml-6 flex items-start gap-2 justify-self-end', editando === m.id && !!m.id && 'opacity-60')}>
              {!!m.id && !vivo && !motivo && <BotonIcono icono="pencil" etiqueta="Editar la pregunta" onClick={() => { setEditando(m.id); setTxt(() => m.contenido); enfocar(); }} />}
              <p className="m-0 min-w-0 rounded-md bg-primary p-4 text-sm break-words whitespace-pre-wrap text-primary-foreground">{m.contenido}</p>
            </div>
          ) : (
            <div key={m.id} className={BURBUJA}>
              <Respuesta m={m} pregunta={msgs[n - 1]?.contenido ?? ''} editable={!motivo && !vivo} acciones={{ pasar: setPase, repartir, valorar: c.valorar,
                repetir: m.id === ultima && msgs[n - 1]?.rol === 'user' ? () => void mandar(msgs[n - 1]!.contenido, msgs[n - 1]!.id) : undefined }} />
            </div>
          ))}
        {vivo && <div className={BURBUJA} aria-busy="true">{vivo.texto ? <TextoVivo texto={vivo.texto} />
          : <p className="m-0 flex items-center gap-2 text-muted-foreground [&>svg]:size-4 [&>svg]:animate-pulse motion-reduce:[&>svg]:animate-none"><Icono n={vivo.busca ? 'globe' : 'sparkles'} />{vivo.busca ? 'Buscando en internet…' : 'Pensando…'}</p>}</div>}
        {fallo && <Aviso tono="peligro" titulo="No hubo respuesta" accion={<span className="flex flex-wrap gap-2">
          <Boton tamano="sm" className="pointer-coarse:min-h-12" icono="rotate-ccw" onClick={() => { if (fallo.cambio) volver(fallo.pregunta); void c.reintentar(); }}>{fallo.cambio ? 'Volver a abrirla' : 'Intentar de nuevo'}</Boton>
          {!fallo.cambio && <Boton tamano="sm" className="pointer-coarse:min-h-12" onClick={() => { volver(fallo.pregunta, fallo.desde); c.descartar(); enfocar(); }}>Cambiar la pregunta</Boton>}</span>}>
          {fallo.msg}</Aviso>}
      </div>
      <p role="status" className="sr-only">{vivo ? 'La IA está respondiendo.' : hubo && !fallo && msgs?.at(-1)?.rol === 'assistant' ? 'Respuesta lista.' : ''}</p>
      {motivo && <p className="m-0 text-xs text-muted-foreground">{motivo}</p>}
      <Preguntar txt={txt} setTxt={setTxt} editando={editando !== null} dejarDeEditar={() => { setEditando(null); setTxt(() => ''); }} enCamino={!!vivo} parando={!!vivo?.parando} bloqueado={!!motivo || !msgs} mandar={enviar} parar={c.parar} />
      {pase && <PasarAlInforme pase={pase} actuales={t} aplicar={aplicar} onCerrar={() => setPase(null)} />}
    </div>
  );
}
