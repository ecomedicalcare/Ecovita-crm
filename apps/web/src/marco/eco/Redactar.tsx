import { useState } from 'react';
import { ECO_IA_LARGO, type PuedeIaEco } from '@ecovita/shared';
import { Alternar, Boton, Campo, CampoArea } from '@/kit';
import { useNombreEco } from './identidad';
import type { useEco } from './useEco';

/** eco-7b · Donde se escribe: a Eco (gratis) o, con permiso, a la IA de pago, que admite textos largos. */
const IDEAS = (p: PuedeIaEco) => ['Redacta una carta para los pacientes', 'Explícame un tema en palabras fáciles', ...(p.imagenes ? ['Crea una imagen para un afiche'] : []), ...(p.internet ? ['Busca en internet'] : [])];

export function Redactar({ eco, ia, suave, onMandar }: { eco: ReturnType<typeof useEco>; ia: PuedeIaEco | null; /** Hay otra acción principal en pantalla. */ suave: boolean; onMandar: (t: string) => void }) {
  const [txt, setTxt] = useState(''), conIa = !!ia && eco.modo === 'ia', nombre = useNombreEco();
  const enfocar = () => document.getElementById('eco-pregunta')?.focus();
  const mandar = () => { const t = txt.trim(); if (eco.pensando) return; if (!t) return enfocar(); setTxt(''); onMandar(t); };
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
          <CampoArea {...comun} className="flex-1" contador="cerca" claseEntrada="min-h-16 max-h-48 resize-none xxs:min-h-12" placeholder="Pregunta lo que quieras" rows={2} maxLength={ECO_IA_LARGO}
            onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && matchMedia('(pointer: fine)').matches) { e.preventDefault(); mandar(); } }} />
        ) : (
          <Campo {...comun} className="flex-1" placeholder={`Pregúntale a ${nombre}`} maxLength={300} claseEntrada="min-h-12" onChange={(e) => setTxt(e.target.value)} />
        )}
        <Boton type="submit" variante={suave ? 'soft' : 'primary'} icono="send" className="min-h-12 max-xs:w-full" disabled={eco.pensando}>Preguntar</Boton>
      </form>
      <p id="eco-nota" className="m-0 text-center text-xs text-muted-foreground">{conIa ? 'Ecognia tapa nombres, cédulas y teléfonos. No escribas otros datos de pacientes.' : 'No escribas nombres ni datos de pacientes.'}</p>
    </>
  );
}
