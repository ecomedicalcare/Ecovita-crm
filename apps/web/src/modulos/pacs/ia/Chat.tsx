import { useEffect, useRef, useState } from 'react';
import { SECCIONES_INFORME, type MensajeIaPacs, type RespChatIaPacs, type SeccionInforme, type TextosInforme, type UsoIaPacs } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, Panel, abrirMenu, confirmar, toast } from '@/kit';
import { api } from '@/lib/api';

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
    const el = b.closest('.pxia-msg')?.querySelector<HTMLElement>('.pxia-html') ?? null, h = elegido(el, html);
    abrirMenu(b, [
      ...SECCIONES_INFORME.map((x) => ({ ico: 'arrow-down-to-line', txt: `Agregar a ${x.t}`, fn: () => { aplicar(x.k, (textos()[x.k] || '') + h); toast('ok', `Agregado a ${x.t}.`); } })),
      ...SECCIONES_INFORME.map((x) => ({ ico: 'repeat', txt: `Reemplazar ${x.t}`, fn: () => { aplicar(x.k, h); toast('ok', `${x.t} reemplazada.`); } })),
      { ico: 'copy', txt: 'Copiar texto', fn: () => { void navigator.clipboard?.writeText(el?.innerText ?? '').then(() => toast('ok', 'Copiado.')); } },
    ]);
  };
  return (
    <Panel abierto={abierto} onCerrar={onCerrar} antetitulo="Asistente de IA" iconoAntetitulo="sparkles" nombre="Chat sobre este estudio" ancho className="pxia-chat"
      meta={<span className="ck-muted">{restantes} {restantes === 1 ? 'consulta disponible' : 'consultas disponibles'} hoy · la conversación queda guardada en el estudio</span>}
      pie={<form className="pxia-chat__form" onSubmit={(e) => { e.preventDefault(); void mandar(); }}>
        <textarea className="ck-input" rows={2} maxLength={4000} value={txt} placeholder="Escribe tu pregunta o pide una sección…" aria-label="Mensaje para la IA" data-autofocus
          onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void mandar(); } }} />
        <Boton type="submit" variante="primary" icono="send" ocupado={enviando} disabled={!txt.trim() || restantes <= 0}>Enviar</Boton>
      </form>}>
      <div className="pxia-chat__cuerpo" aria-live="polite">
        {msgs && msgs.length > 0 && <div className="pxia-chat__top"><Boton variante="ghost" icono="rotate-ccw" onClick={() => void limpiar()}>Nueva conversación</Boton></div>}
        {!msgs ? <div className="eco-esqueleto" aria-busy="true"><i /><i /></div> : !msgs.length ? (
          <div className="pxia-chat__vacio"><Icono n="message-circle" /><p>Pregunta lo que necesites sobre este estudio. La IA ve el tipo de estudio, la indicación, edad y sexo, y lo que ya escribiste; no ve las imágenes ni el nombre del paciente.</p>
            <div className="ck-chips">{IDEAS.map((i) => <button key={i} type="button" className="ck-chip" disabled={restantes <= 0} onClick={() => void mandar(i)}>{i}</button>)}</div></div>
        ) : msgs.map((m, n) => (
          <div key={n} className={`pxia-msg is-${m.rol}`}>
            {m.rol === 'assistant' ? <>
              <div className="pxia-html" dangerouslySetInnerHTML={{ __html: m.contenido }} />
              <div className="pxia-msg__acts"><BotonIcono icono="arrow-down-to-line" etiqueta="Pasar al informe" onClick={(e) => pasar(e.currentTarget, m.contenido)} /></div>
            </> : <p>{m.contenido}</p>}
          </div>
        ))}
        {enviando && <div className="pxia-msg is-assistant is-pensando" aria-label="La IA está respondiendo"><i /><i /><i /></div>}
        <div ref={fin} />
      </div>
    </Panel>
  );
}
