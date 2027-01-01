import { useEffect, useRef, useState } from 'react';
import { Boton, BotonIcono } from '@/kit';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { BarraOido } from '@/marco/eco/BarraOido';
import { useConOido } from '@/marco/eco/identidad';
import { puedeOir } from '@/marco/eco/oido';
import { useOido, type FaseOido } from '@/marco/eco/oido/useOido';

/** Ronda 2 · El campo del chat. Lo dictado se entiende en este equipo (la voz no sale de él) y queda escrito para leerlo antes de mandarlo. */
const DICE: Partial<Record<FaseOido, string>> = { permiso: 'Abriendo el micrófono…', escucha: 'Te escucho. Al callarte, lo escribo.', entiende: 'Entendiendo lo que dijiste…' };
const MAX = 4000;
interface P { txt: string; setTxt: (f: (x: string) => string) => void; editando: boolean; dejarDeEditar: () => void; enCamino: boolean; parando: boolean; bloqueado: boolean; mandar: () => void; parar: () => void }

export function Preguntar({ txt, setTxt, editando, dejarDeEditar, enCamino, parando, bloqueado, mandar, parar }: P) {
  const [oye] = useState(puedeOir), conOido = useConOido() && oye, ref = useRef<HTMLFormElement>(null);
  const oido = useOido({ alOir: (t) => setTxt((x) => `${x} ${t}`.trim().slice(0, MAX)), alCambiar: () => null, alNivel: () => null });
  const escucha = oido.fase === 'escucha', espera = oido.carga.bajando || oido.fase === 'permiso' || oido.fase === 'entiende', dice = conOido ? DICE[oido.fase] ?? oido.aviso : '';
  // «Parar» y «Enviar» comparten sitio: el segundo toque de un doble clic no cuenta para el botón que acaba de aparecer
  const cambio = useRef(0), recien = () => Date.now() - cambio.current < 600;
  useEffect(() => { cambio.current = Date.now(); }, [enCamino]);
  const enviar = () => { if (enCamino || bloqueado || !txt.trim()) return; oido.cancelar(); mandar(); };
  return (
    <form ref={ref} className="grid grid-cols-1 gap-2" onSubmit={(e) => { e.preventDefault(); if (!recien()) enviar(); }}>
      {editando && <p className="m-0 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><span className="mr-auto">Al enviarla, lo que seguía a esta pregunta se reemplaza.</span>
        <Boton variante="ghost" tamano="sm" className="pointer-coarse:min-h-12" onClick={dejarDeEditar}>Dejar como estaba</Boton></p>}
      {conOido && <BarraOido oido={oido} className="border-border bg-muted p-4" />}
      <Textarea id="ia-chat-pregunta" className="max-h-40 min-h-16 resize-none" rows={2} maxLength={MAX} value={txt} placeholder="Pregunta o pide una sección" aria-label="Mensaje para la IA"
        onChange={(e) => { const v = e.target.value; cambio.current = 0; if (escucha) oido.cancelar(); setTxt(() => v); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); enviar(); } }} />
      <div className="flex items-center justify-end gap-2">
        {conOido && <>
          <p role="status" className={cn('m-0 mr-auto text-xs text-muted-foreground', !dice && 'sr-only')}>{dice}</p>
          <BotonIcono icono={escucha ? 'square' : 'mic'} etiqueta={escucha ? 'Terminar de dictar' : 'Dictar la pregunta'} aria-pressed={escucha} data-oido="" aria-disabled={espera}
            className={cn('aria-disabled:cursor-default aria-disabled:opacity-50', escucha && 'border-primary text-primary')} onClick={() => { if (!espera) oido.tocar(); }} /></>}
        {enCamino ? <Boton key="parar" variante="soft" icono="square" disabled={parando} onClick={() => { if (!recien()) parar(); }}>{parando ? 'Parando…' : 'Parar'}</Boton>
          : <Boton key="enviar" type="submit" variante="soft" icono="send" disabled={!txt.trim() || bloqueado}>Enviar</Boton>}
      </div>
    </form>
  );
}
