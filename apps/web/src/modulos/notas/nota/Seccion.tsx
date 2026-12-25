import { forwardRef, useEffect, useRef, useState } from 'react';
import { Boton, BotonIcono, abrirMenu, confirmar, toast, type ItemMenu } from '@/kit';
import { Chip } from '@/components/ecognia/Chips';
import { NotaCampo } from '@/components/ecognia/Bloques';
import { BloqueNota } from './Bloque';
import { EditorSoap, type EditorSoapRef } from './EditorSoap';

/**
 * Una sección SOAP: herramientas («Texto normal», «De la nota anterior», «Dictar», «Vaciar»; en el celular, «Dictar» y lo
 * demás en «⋯»), frases rápidas que se insertan en el cursor, el editor y cuántos campos «___» faltan por completar.
 */
type SR = { new (): { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; onresult: (e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void; onend: () => void; onerror: (e: { error: string }) => void } };
const Reconocimiento = (window as unknown as { SpeechRecognition?: SR; webkitSpeechRecognition?: SR }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: SR }).webkitSpeechRecognition;

interface Props {
  n: number; id: string; icono: string; titulo: string; hint?: string; requerida?: boolean; inicial: string; normal: () => string; anterior?: { codigo: string; html: string };
  frases: Record<string, string>; alCopiar?: () => void; alCambiar: (usuario: boolean) => void; conteo: { palabras: number; pendientes: number };
}
export const Seccion = forwardRef<EditorSoapRef, Props>(function Seccion({ n, id, icono, titulo, hint, requerida, inicial, normal, anterior, frases, alCopiar, alCambiar, conteo }, ref) {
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
  const tomar = (h: string) => () => ed.current?.cargar(h);
  const ponerNormal = () => void conConfirmar('¿Restaurar el texto normal?', 'Se reemplaza lo escrito en esta sección.', () => ed.current?.cargar(normal()));
  const copiar = () => void conConfirmar('¿Copiar desde la nota anterior?', 'Se reemplaza lo escrito en esta sección.', () => { ed.current?.cargar(anterior!.html); alCopiar?.(); });
  const vaciar = () => void conConfirmar('¿Vaciar esta sección?', 'Puedes volver a ponerla con «Texto normal».', tomar(''));
  const menu: ItemMenu[] = [{ ico: 'rotate-ccw', txt: 'Texto normal', fn: ponerNormal }, !!anterior && { ico: 'copy', txt: 'De la nota anterior', fn: copiar }, { ico: 'eraser', txt: 'Vaciar', fn: vaciar }];
  const lf = Object.entries(frases);
  return (
    <BloqueNota id={id} n={n} icono={icono} titulo={titulo} hint={hint} obligatorio={requerida} extra={<>
      <Boton variante="ghost" tamano="sm" icono="rotate-ccw" className="max-sm:hidden" title="Poner el texto normal redactado de esta sección" onClick={ponerNormal}>Texto normal</Boton>
      {anterior && <Boton variante="ghost" tamano="sm" icono="copy" className="max-sm:hidden" title={`Copiar de ${anterior.codigo}`} onClick={copiar}>De la nota anterior</Boton>}
      {Reconocimiento && <Boton variante={dictando ? 'danger-ghost' : 'ghost'} tamano="sm" icono="mic" aria-pressed={dictando} onClick={dictar}>{dictando ? 'Detener' : 'Dictar'}</Boton>}
      <Boton variante="ghost" tamano="sm" icono="eraser" className="max-sm:hidden" onClick={vaciar}>Vaciar</Boton>
      <BotonIcono icono="ellipsis-vertical" etiqueta={`Más herramientas de ${titulo}`} className="sm:hidden" onClick={(e) => abrirMenu(e.currentTarget, menu)} />
    </>}>
      {lf.length > 0 && <div className="scroll-sutil flex min-w-0 gap-2 max-sm:overflow-x-auto max-sm:pb-1 sm:flex-wrap" role="group" aria-label={`Frases rápidas de ${titulo}`}>
        {lf.map(([k, t]) => <Chip key={k} icono="plus" className="pointer-coarse:h-12" title={t} onClick={() => ed.current?.insertar(t)}>{k}</Chip>)}
      </div>}
      <EditorSoap ref={ref} inicial={inicial} alCambiar={alCambiar} etiqueta={titulo} />
      <p className="m-0 text-xs text-muted-foreground tabular-nums">{conteo.palabras} {conteo.palabras === 1 ? 'palabra' : 'palabras'}</p>
      {conteo.pendientes > 0 && <NotaCampo tono="aviso">{conteo.pendientes === 1 ? 'Falta completar 1 campo «___».' : `Faltan completar ${conteo.pendientes} campos «___».`}</NotaCampo>}
    </BloqueNota>
  );
});
