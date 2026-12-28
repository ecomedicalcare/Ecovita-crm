import { useEffect, useRef, useState } from 'react';
import { SECCIONES_INFORME, type MensajeIaPacs, type RespChatIaPacs, type SeccionInforme, type TextosInforme, type UsoIaPacs } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Panel, abrirMenu, confirmar, preguntarDescartar, toast } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { Chip } from '@/components/ecognia/Chips';
import { Textarea } from '@/components/ui/textarea';

/**
 * Chat con IA sobre el estudio (modo «chat» de pacs-ai.php): la conversación se guarda en el estudio y se puede seguir
 * otro día. Cada respuesta se puede pasar a una sección del informe (completa o solo el texto seleccionado, al final o
 * reemplazando) o copiar. Enter envía; Mayús+Enter hace salto de línea. «Nueva conversación» la borra.
 */
interface P { abierto: boolean; onCerrar: () => void; estudioId: number; textos: () => TextosInforme; aplicar: (k: SeccionInforme, html: string) => void; ponerUso: (u: UsoIaPacs) => void; restantes: number }
const IDEAS = ['Redacta el informe completo', 'Sugiere diagnósticos diferenciales', 'Resume el caso para el paciente', '¿Qué estudio adicional pedirías?'];
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function ChatIa({ abierto, onCerrar, estudioId, textos, aplicar, ponerUso, restantes }: P) {
  const [msgs, setMsgs] = useState<MensajeIaPacs[] | null>(null), [txt, setTxt] = useState(''), [enviando, setEnviando] = useState(false);
  const fin = useRef<HTMLDivElement>(null);
  useEffect(() => { if (abierto && !msgs) void api<MensajeIaPacs[]>(`/api/pacs/ia_historial?id=${estudioId}`, { cache: 'no-store' }).then(setMsgs).catch(() => setMsgs([])); }, [abierto, msgs, estudioId]);
  useEffect(() => { fin.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }); }, [msgs, enviando]);
  const mandar = async (m = txt.trim()) => {
    if (!m || enviando) return;
    setEnviando(true); setTxt(''); setMsgs((x) => [...(x ?? []), { rol: 'user', contenido: m, creado: '' }]);
    try {
      const r = await api<RespChatIaPacs>('/api/pacs/ia_chat', { method: 'POST', body: JSON.stringify({ estudio_id: estudioId, mensaje: m, contexto: textos() }) });
      ponerUso(r.uso); setMsgs((x) => [...(x ?? []), { rol: 'assistant', contenido: r.respuesta, creado: '' }]);
    } catch (e) { toast('error', (e as Error).message); setMsgs((x) => (x ?? []).slice(0, -1)); setTxt(m); } finally { setEnviando(false); }
  };
  const limpiar = async () => {
    if (!(await confirmar({ title: '¿Empezar una conversación nueva?', text: 'Se borra la conversación de este estudio. El informe no cambia.', confirmButtonText: 'Borrar conversación' })).isConfirmed) return;
    try { await api('/api/pacs/ia_limpiar', { method: 'POST', body: JSON.stringify({ estudio_id: estudioId }) }); setMsgs([]); } catch (e) { toast('error', (e as Error).message); }
  };
  /** Lo seleccionado dentro de la respuesta (si hay) o la respuesta completa. */
  const elegido = (el: HTMLElement | null, html: string) => {
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && el && el.contains(sel.anchorNode)) { const d = document.createElement('div'); d.appendChild(sel.getRangeAt(0).cloneContents()); return d.innerHTML || `<p>${esc(sel.toString())}</p>`; }
    return html;
  };
  const pasar = (b: HTMLElement, html: string) => {
    const el = b.closest('[data-msg]')?.querySelector<HTMLElement>('[data-html]') ?? null, h = elegido(el, html);
    abrirMenu(b, [
      ...SECCIONES_INFORME.map((x) => ({ ico: 'arrow-down-to-line', txt: `Agregar a ${x.t}`, fn: () => { aplicar(x.k, (textos()[x.k] || '') + h); toast('ok', `Agregado a ${x.t}.`); } })),
      ...SECCIONES_INFORME.map((x) => ({ ico: 'repeat', txt: `Reemplazar ${x.t}`, fn: () => { aplicar(x.k, h); toast('ok', `${x.t} reemplazada.`); } })),
      { ico: 'copy', txt: 'Copiar texto', fn: () => { void navigator.clipboard?.writeText(el?.innerText ?? '').then(() => toast('ok', 'Copiado.')); } },
    ]);
  };
  return (
    <Panel abierto={abierto} onCerrar={onCerrar} antesDeCerrar={async () => !txt.trim() || preguntarDescartar('Se perderá la pregunta que escribiste.')} antetitulo="Asistente de IA" iconoAntetitulo="sparkles" nombre="Chat sobre este estudio" ancho
      meta={<span className="text-muted-foreground">{restantes} {restantes === 1 ? 'consulta disponible' : 'consultas disponibles'} hoy · la conversación queda guardada en el estudio</span>}
      pie={<form className="flex w-full items-end gap-2 max-xs:flex-col max-xs:items-stretch" onSubmit={(e) => { e.preventDefault(); void mandar(); }}>
        <Textarea className="max-h-40 min-h-10 min-w-0 flex-1 resize-y" rows={2} maxLength={4000} value={txt} placeholder="Escribe tu pregunta o pide una sección…" aria-label="Mensaje para la IA" data-autofocus
          onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void mandar(); } }} />
        <Boton type="submit" variante="primary" icono="send" ocupado={enviando} disabled={!txt.trim() || restantes <= 0}>Enviar</Boton>
      </form>}>
      <div className="flex flex-col gap-2" aria-live="polite">
        {msgs && msgs.length > 0 && <div className="flex justify-end"><Boton variante="ghost" icono="rotate-ccw" onClick={() => void limpiar()}>Nueva conversación</Boton></div>}
        {!msgs ? <div className="grid gap-2" aria-busy="true"><Skeleton className="h-16" /><Skeleton className="h-24" /></div> : !msgs.length ? (
          <div className="flex flex-col items-center gap-4 px-2 py-6 text-center text-sm text-muted-foreground [&>svg]:size-8"><Icono n="message-circle" /><p className="m-0">Pregunta lo que necesites sobre este estudio. La IA ve el tipo de estudio, la indicación, edad y sexo, y lo que ya escribiste; no ve las imágenes ni el nombre del paciente.</p>
            <div className="flex flex-wrap justify-center gap-2">{IDEAS.map((i) => <Chip key={i} amplio className="pointer-coarse:h-12" disabled={restantes <= 0} onClick={() => void mandar(i)}>{i}</Chip>)}</div></div>
        ) : msgs.map((m, n) => (
          <div key={n} data-msg="" className={cn('relative max-w-11/12 rounded-lg p-2 px-4 text-sm', m.rol === 'user' ? 'self-end rounded-br-sm bg-primary text-primary-foreground [&_p]:m-0 [&_p]:break-words [&_p]:whitespace-pre-wrap' : 'self-start rounded-bl-sm border border-border bg-muted pr-12')}>
            {m.rol === 'assistant' ? <>
              <div className="html-informe" data-html="" dangerouslySetInnerHTML={{ __html: m.contenido }} />
              <div className="absolute top-1 right-1"><BotonIcono icono="arrow-down-to-line" etiqueta="Pasar al informe" onClick={(e) => pasar(e.currentTarget, m.contenido)} /></div>
            </> : <p>{m.contenido}</p>}
          </div>
        ))}
        {enviando && <div className="inline-flex gap-1 self-start rounded-lg rounded-bl-sm border border-border bg-muted p-4 [&>i]:size-2 [&>i]:animate-pulse [&>i]:rounded-full [&>i]:bg-muted-foreground motion-reduce:[&>i]:animate-none" aria-label="La IA está respondiendo"><i /><i /><i /></div>}
        <div ref={fin} />
      </div>
    </Panel>
  );
}
