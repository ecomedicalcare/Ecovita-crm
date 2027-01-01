import { useRef, useState } from 'react';
import { preferenciasIa, repartirIa, seccionProbable, type MensajeIaPacs, type TextosInforme } from '@ecovita/shared';
import { Boton, BotonIcono, abrirMenu, toast } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { tituloDe, type Pase } from './PasarAlInforme';

/**
 * Ronda 2 · Una respuesta de la IA: la sección más probable ya elegida (siempre se ve antes de entrar), lo demás en el menú, y si sirvió o no. Al marcarla se
 * ofrece recordar cómo la quiere la próxima vez; nada se recuerda sin elegirlo.
 */
const esc = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
/** Lo seleccionado dentro de la respuesta (si hay) o la respuesta completa. */
function elegido(el: HTMLElement | null, html: string) {
  const s = window.getSelection();
  if (!s || s.isCollapsed || !el?.contains(s.anchorNode) || !el.contains(s.focusNode)) return html;
  const d = document.createElement('div');
  d.appendChild(s.getRangeAt(0).cloneContents());
  return d.querySelector('p, li, ul, ol') ? d.innerHTML : `<p>${d.innerHTML || esc(s.toString())}</p>`;
}
export interface Acciones { pasar: (p: Pase) => void; repartir: (t: TextosInforme) => void; valorar: (id: number, util: boolean | null, preferencia?: string) => Promise<boolean>; repetir?: () => void }

export function Respuesta({ m, pregunta, editable, acciones: a }: { m: MensajeIaPacs; pregunta: string; /** El asistente puede contestar otra vez. */ editable: boolean; acciones: Acciones }) {
  const ref = useRef<HTMLDivElement>(null), [aprende, setAprende] = useState(false);
  const entero = m.parada ? null : repartirIa(m.contenido), k = seccionProbable(pregunta, m.contenido), parte = () => elegido(ref.current, m.contenido);
  const marcar = (util: boolean) => { const u = m.util === util ? null : util; setAprende(u !== null); void a.valorar(m.id, u); };
  const recordar = async (p: string) => { setAprende(false); if (await a.valorar(m.id, m.util ?? null, p)) toast('ok', 'Lo tendré en cuenta. Está en «Lo que recuerdo».'); };
  return (
    <div className="grid grid-cols-1 gap-2" data-msg="">
      <div ref={ref} className="html-informe" data-html="" dangerouslySetInnerHTML={{ __html: m.contenido }} />
      {m.parada && <p className="m-0 text-xs text-muted-foreground">Está incompleta.</p>}
      <div className="flex flex-wrap items-center gap-2">
        {entero ? <Boton variante="soft" tamano="sm" className="pointer-coarse:min-h-12" icono="arrow-down-to-line" onClick={() => a.repartir(entero)}>Pasar al informe</Boton>
          : <Boton variante="soft" tamano="sm" className="h-auto min-h-8 py-1 min-w-0 shrink text-left whitespace-normal pointer-coarse:min-h-12" icono="arrow-down-to-line" onMouseDown={(e) => e.preventDefault()} onClick={() => a.pasar({ html: parte(), seccion: k, modo: 'agregar', incompleta: m.parada })}>Agregar a {tituloDe(k)}</Boton>}
        <BotonIcono icono="ellipsis-vertical" etiqueta="Más con esta respuesta" onMouseDown={(e) => e.preventDefault()} onClick={(e) => { const html = parte(); abrirMenu(e.currentTarget, [
          { ico: 'repeat', txt: 'Reemplazar la sección…', fn: () => a.pasar({ html, seccion: k, modo: 'reemplazar', incompleta: m.parada }) },
          { ico: 'list-checks', txt: 'Elegir la sección…', fn: () => a.pasar({ html, seccion: k, modo: 'agregar', incompleta: m.parada }) },
          { ico: 'copy', txt: 'Copiar texto', fn: () => { void navigator.clipboard?.writeText(ref.current?.innerText ?? '').then(() => toast('ok', 'Copiado.')); } },
          editable && a.repetir && { ico: 'rotate-ccw', txt: 'Responder otra vez', fn: a.repetir },
        ]); }} />
        <span className="ml-auto flex gap-2" role="group" aria-label="¿Te sirvió?">
          <BotonIcono icono="thumbs-up" etiqueta="Útil" aria-pressed={m.util === true} className={m.util === true ? 'border-ok text-ok-texto' : ''} onClick={() => marcar(true)} />
          <BotonIcono icono="thumbs-down" etiqueta="No útil" aria-pressed={m.util === false} className={m.util === false ? 'border-aviso text-aviso-texto' : ''} onClick={() => marcar(false)} />
        </span>
      </div>
      {aprende && typeof m.util === 'boolean' && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Qué recordar">
          <span className="text-xs text-muted-foreground">{m.util ? '¿La recuerdo así?' : '¿Cómo la prefieres?'}</span>
          {preferenciasIa(m.contenido, m.util).map((p) => <Chip key={p.k} amplio onClick={() => void recordar(p.k)}>{p.t}</Chip>)}
          <Chip amplio onClick={() => setAprende(false)}>Ahora no</Chip>
        </div>
      )}
    </div>
  );
}
