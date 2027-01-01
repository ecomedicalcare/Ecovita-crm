import { useState } from 'react';
import { ECO_IA_LARGO, type PuedeIaEco } from '@ecovita/shared';
import { Alternar, Boton, BotonIcono, Campo, CampoArea } from '@/kit';
import { cn } from '@/lib/utils';
import { useNombreEco } from './identidad';
import type { ModoOido } from './oido';
import { useConOido } from './oido/useConOido';
import { useOido, type FaseOido } from './oido/useOido';
import type { useEco } from './useEco';

/** eco-7b · Donde se escribe: a Eco (gratis) o, con permiso, a la IA de pago, que admite textos largos. */
const IDEAS = (p: PuedeIaEco) => ['Redacta una carta para los pacientes', 'Explícame un tema en palabras fáciles', ...(p.imagenes ? ['Crea una imagen para un afiche'] : []), ...(p.internet ? ['Busca en internet'] : [])];

/** eco-13 · Lo que se dice bajo el campo mientras se usa el micrófono. */
const QUIEN_OYE: Record<ModoOido, string> = { nube: 'Lo que dices lo pasa a texto ElevenLabs.', dictado: 'Lo que dices lo pasa a texto tu navegador, con Google o Apple.' };
const DICE: Partial<Record<FaseOido, string>> = { permiso: 'Abriendo el micrófono…', escucha: 'Te escucho. Al callarte, lo mando.', entiende: 'Entendiendo lo que dijiste…' };

export function Redactar({ eco, ia, suave, onMandar, onOido, onNivel }: { eco: ReturnType<typeof useEco>; ia: PuedeIaEco | null; /** Hay otra acción principal en pantalla. */ suave: boolean; onMandar: (t: string, hablado?: boolean) => void; onOido: (f: FaseOido) => void; onNivel: (n: number) => void }) {
  const [txt, setTxt] = useState(''), conIa = !!ia && eco.modo === 'ia', nombre = useNombreEco();
  const conOido = useConOido(), limite = conIa ? ECO_IA_LARGO : 300;
  // A la IA de pago no se le manda solo: la persona lee primero lo que va a salir
  const oido = useOido({ modo: conOido, alOir: (t) => { if (conIa) setTxt((x) => `${x} ${t}`.trim().slice(0, limite)); else onMandar(t.slice(0, limite), true); }, alCambiar: onOido, alNivel: onNivel });
  const espera = eco.pensando || oido.fase === 'permiso' || oido.fase === 'entiende';
  const dice = conOido ? DICE[oido.fase] ?? oido.aviso : '';
  const escucha = oido.fase === 'escucha', escribir = (t: string) => { if (escucha) oido.cancelar(); setTxt(t); };
  const enfocar = () => document.getElementById('eco-pregunta')?.focus();
  const mandar = () => { const t = txt.trim(); if (eco.pensando) return; if (!t) return enfocar(); oido.cancelar(); setTxt(''); onMandar(t); };
  const comun = { id: 'eco-pregunta', autoComplete: 'off', enterKeyHint: 'send' as const, value: txt, 'aria-label': 'Escribe tu pregunta', 'aria-describedby': 'eco-nota' };
  return (
    <>
      {conIa && !eco.turnos.length && !txt && (
        <ul aria-label="Ideas para la IA" className="m-0 flex list-none gap-2 overflow-x-auto scroll-oculto p-0 xxs:hidden md:flex-wrap md:justify-center">
          {IDEAS(ia).map((x) => <li key={x} className="flex-none"><Boton tamano="sm" className="pointer-coarse:min-h-12" onClick={() => { setTxt(`${x}: `); requestAnimationFrame(enfocar); }}>{x}</Boton></li>)}
        </ul>
      )}
      {ia && <Alternar className="self-center" etiqueta="A quién le preguntas" valor={eco.modo} opciones={[{ valor: 'eco', etiqueta: `${nombre}, sin costo` }, { valor: 'ia', etiqueta: 'IA de pago' }]} onCambiar={(v) => eco.setModo(v as 'eco' | 'ia')} />}
      <form className="flex w-full items-end gap-2 max-xs:flex-col max-xs:items-stretch" onSubmit={(e) => { e.preventDefault(); mandar(); }}>
        {conIa ? (
          <CampoArea {...comun} className="flex-1" contador="cerca" claseEntrada="min-h-16 max-h-48 resize-none xxs:min-h-12" placeholder="Pregunta lo que quieras" rows={2} maxLength={limite}
            onChange={(e) => escribir(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); mandar(); } }} />
        ) : (
          <Campo {...comun} className="flex-1" placeholder={`Pregúntale a ${nombre}`} maxLength={limite} claseEntrada="min-h-12" onChange={(e) => escribir(e.target.value)} />
        )}
        <div className="flex gap-2">
          {conOido && <BotonIcono icono={escucha ? 'square' : 'mic'} etiqueta={escucha ? 'Terminar de hablar' : `Hablarle a ${nombre}`} aria-pressed={escucha} data-oido="" className={cn('size-12 flex-none aria-disabled:cursor-default aria-disabled:opacity-50', escucha && 'border-menta text-menta')}
            // Con `disabled` el teclado perdería el foco al empezar a escuchar
            aria-disabled={espera} onClick={() => { if (!espera) oido.tocar(); }} />}
          <Boton type="submit" variante={suave ? 'soft' : 'primary'} icono="send" className="min-h-12 flex-1" disabled={eco.pensando}>Preguntar</Boton>
        </div>
      </form>
      {/* Lo que pasa con el micrófono ocupa el lugar de la nota: nada se mueve */}
      <p id="eco-nota" className={cn('m-0 text-center text-xs text-muted-foreground', dice && 'sr-only')}>{conIa ? 'Ecognia tapa nombres, cédulas y teléfonos. No escribas otros datos de pacientes.' : ia?.sola ? `Lo que ${nombre} no resuelva lo lee la IA de pago. Ecognia tapa nombres, cédulas y teléfonos: no escribas otros datos de pacientes.` : 'Lo que escribes no sale de Ecognia.'}{conOido && ` ${QUIEN_OYE[conOido]}`}</p>
      {conOido && <p role="status" className={cn('m-0 text-center text-xs font-medium text-menta', !dice && 'sr-only')}>{dice}</p>}
    </>
  );
}
