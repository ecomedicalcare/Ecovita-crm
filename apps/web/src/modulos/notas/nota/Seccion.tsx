import { forwardRef, useEffect, useRef, useState } from 'react';
import { Icono, confirmar, toast } from '@/kit';
import { EditorSoap, type EditorSoapRef } from './EditorSoap';

/**
 * Una sección SOAP (nex-sec-card del CRM): número, título, herramientas («Texto normal», «De la nota anterior», «Dictar»,
 * «Vaciar»), frases rápidas que se insertan en el cursor, el editor y el pie con palabras y campos «___» por completar.
 */
type SR = { new (): { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; onresult: (e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void; onend: () => void; onerror: (e: { error: string }) => void } };
const Reconocimiento = (window as unknown as { SpeechRecognition?: SR; webkitSpeechRecognition?: SR }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: SR }).webkitSpeechRecognition;

interface Props {
  n: number; id: string; titulo: string; hint: string; requerida?: boolean; inicial: string; normal: () => string; anterior?: { codigo: string; html: string };
  frases: Record<string, string>; alCambiar: (usuario: boolean) => void; conteo: { palabras: number; pendientes: number };
}
export const Seccion = forwardRef<EditorSoapRef, Props>(function Seccion({ n, id, titulo, hint, requerida, inicial, normal, anterior, frases, alCambiar, conteo }, ref) {
  const ed = ref as React.RefObject<EditorSoapRef | null>;
  const [dictando, setDictando] = useState(false);
  const rec = useRef<InstanceType<SR> | null>(null);
  useEffect(() => () => rec.current?.stop(), []); // al salir de la nota el micrófono se apaga
  const conConfirmar = async (titulo2: string, texto: string, fn: () => void) => {
    if (ed.current?.texto() && !(await confirmar({ title: titulo2, text: texto, icon: 'question', confirmButtonText: 'Sí, continuar' })).isConfirmed) return;
    fn();
  };
  const dictar = () => {
    if (rec.current) { rec.current.stop(); return; }
    if (!Reconocimiento) return;
    const r = new Reconocimiento(); r.lang = 'es-DO'; r.continuous = true; r.interimResults = false;
    r.onresult = (e) => { for (let i = e.resultIndex; i < e.results.length; i++) { const x = e.results[i]!; if (x.isFinal && x[0].transcript.trim()) { const t = x[0].transcript.trim(); ed.current?.insertar(`${t.charAt(0).toUpperCase()}${t.slice(1)} `); } } };
    r.onend = () => { rec.current = null; setDictando(false); };
    r.onerror = (e) => { if (e.error === 'not-allowed') toast('error', 'El navegador no tiene permiso para usar el micrófono.'); };
    try { r.start(); rec.current = r; setDictando(true); toast('ok', 'Dictando… habla con claridad; vuelve a pulsar para detener.'); } catch { rec.current = null; }
  };
  return (
    <article className="ck-card nt-sec" id={id}>
      <header className="nt-sec__head"><span className="nt-sec__num">{n}</span>
        <h3 className="nt-sec__t"><span>{titulo}{requerida && <span className="nt-req" aria-label="obligatorio">*</span>}</span><small>{hint}</small></h3>
        <div className="nt-sec__tools">
          <button type="button" className="nt-tool" title="Poner el texto normal redactado de esta sección" onClick={() => void conConfirmar('¿Restaurar el texto normal?', 'Se reemplaza lo escrito en esta sección.', () => ed.current?.cargar(normal()))}><Icono n="rotate-ccw" /> Texto normal</button>
          {anterior && <button type="button" className="nt-tool" title={`Copiar desde la nota anterior (${anterior.codigo})`} onClick={() => void conConfirmar('¿Copiar desde la nota anterior?', 'Se reemplaza lo escrito en esta sección.', () => ed.current?.cargar(anterior.html))}><Icono n="copy" /> De la nota anterior</button>}
          {Reconocimiento && <button type="button" className={`nt-tool${dictando ? ' is-rec' : ''}`} aria-pressed={dictando} onClick={dictar}><Icono n="mic" /> {dictando ? 'Detener' : 'Dictar'}</button>}
          <button type="button" className="nt-tool" title="Vaciar esta sección" onClick={() => void conConfirmar('¿Vaciar esta sección?', 'Podrás volver a ponerla con «Texto normal».', () => ed.current?.cargar(''))}><Icono n="eraser" /> Vaciar</button>
        </div>
      </header>
      {Object.keys(frases).length > 0 && <div className="nt-frases" role="group" aria-label={`Frases rápidas de ${titulo}`}>
        <span className="nt-frases__lbl"><Icono n="sparkles" /> Frases rápidas</span>
        {Object.entries(frases).map(([k, t]) => <button key={k} type="button" className="nt-frase" title={t} onClick={() => ed.current?.insertar(t)}>{k}</button>)}
      </div>}
      <EditorSoap ref={ref} inicial={inicial} alCambiar={alCambiar} etiqueta={titulo} />
      <footer className="nt-sec__pie"><span><b>{conteo.palabras}</b> palabras</span>
        {conteo.pendientes > 0 && <span className="nt-pend"><Icono n="pencil-line" /> {conteo.pendientes} «___» por completar</span>}</footer>
    </article>
  );
});
