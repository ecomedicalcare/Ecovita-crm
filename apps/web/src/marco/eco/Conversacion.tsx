import { useEffect, useRef, useState } from 'react';
import type { AccionEco, PuedeIaEco, TemaEco } from '@ecovita/shared';
import { Boton, Deslizable } from '@/kit';
import { useNombreEco } from './identidad';
import { Mensaje } from './Mensaje';
import { sinMovimiento } from './escena';
import type { useEco } from './useEco';

/** El chat de siempre (eco-1), dentro de la noche de Eco. Las sugerencias van abajo, junto al campo. */
export function Conversacion({ eco, ia, leyendo, onAccion, onTocar }: { /** eco-17 · El turno que Eco está leyendo y cuántas palabras lleva. */ leyendo: { id: number; dichas: number } | null; eco: ReturnType<typeof useEco>; ia: PuedeIaEco | null; onAccion: (a: AccionEco) => void; onTocar: (t: TemaEco, de?: (typeof eco.turnos)[number]) => void }) {
  const lista = useRef<HTMLOListElement>(null), ultimo = eco.turnos.at(-1);
  // La pregunta nueva queda arriba, con su respuesta debajo: así una respuesta larga se lee desde el principio
  useEffect(() => {
    if (ultimo) lista.current?.lastElementChild?.scrollIntoView({ block: 'start', behavior: sinMovimiento() ? 'auto' : 'smooth' });
  }, [ultimo?.id, ultimo?.respuesta, ultimo?.error, ultimo?.imagen]); // eslint-disable-line react-hooks/exhaustive-deps
  // «Empezar de nuevo» sale un momento después de la respuesta: cae donde estaba la sugerencia, y un doble toque la pulsaba
  const [puedeLimpiar, setPuedeLimpiar] = useState(false), quieto = !eco.pensando && eco.turnos.length > 0;
  useEffect(() => {
    setPuedeLimpiar(false);
    const id = quieto ? setTimeout(() => setPuedeLimpiar(true), 700) : undefined;
    return () => clearTimeout(id);
  }, [quieto]);
  // `relative`: lo que es solo para el lector de pantalla se queda dentro; si no, alarga la ventana y la corre al bajar
  return (
    <Deslizable eje="y" className="relative min-h-0 flex-1 overflow-y-auto scroll-oculto max-xs:flex-none max-xs:overflow-visible apaisado:flex-none apaisado:overflow-visible">
      <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-end gap-6 py-2">
        {!eco.turnos.length && <p className="m-0 text-center text-base text-foreground">{ia && eco.modo === 'ia' ? `Pregúntame de cualquier tema. También escribo documentos que descargas en PDF${ia.imagenes ? ', creo imágenes' : ''}${ia.internet ? ' y busco en internet' : ''}.` : 'Pregúntame cómo se hace algo, dónde está o qué hay para hoy. También creo, muevo y cancelo citas, registro pacientes y anoto tareas: «mueve la cita de Rosa Pérez para el jueves a las 3».'}</p>}
        <ol ref={lista} role="log" aria-label={`Conversación con ${useNombreEco()}`} className="m-0 flex list-none flex-col gap-6 p-0">
          {eco.turnos.map((t) => <Mensaje key={t.id} t={t} dichas={leyendo?.id === t.id ? leyendo.dichas : undefined} eco={eco} ia={!!ia} onTocar={(x) => onTocar(x, t)} onAccion={onAccion} onOpinar={(s) => eco.opinar(t, s)} onReintentar={() => eco.reintentar(t)} />)}
        </ol>
        {puedeLimpiar && <Boton variante="ghost" tamano="sm" icono="rotate-ccw" className="self-start pointer-coarse:min-h-12" onClick={eco.limpiar}>Empezar de nuevo</Boton>}
      </div>
    </Deslizable>
  );
}
