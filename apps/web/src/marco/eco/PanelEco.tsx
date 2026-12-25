import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { AccionEco } from '@ecovita/shared';
import { Boton, Campo, Panel } from '@/kit';
import { Skeleton } from '@/components/ui/skeleton';
import { useConsulta } from '@/lib/consulta';
import { rutaDeClave } from '../catalogo';
import { abrirModalNuevaCita, hayModalNuevaCita } from '../nuevaCita';
import * as api from './api';
import { Mensaje, Temas } from './Mensaje';
import { useEco } from './useEco';

/**
 * El chat de Eco (eco-1, Carlos 25-dic-2026: propio y sin gasto). Contesta con la guía de Ecognia y con los datos que el
 * permiso de cada quien deja ver; si duda, pregunta cuál, y si no lo sabe, lo dice y lo anota. Nada sale de Ecognia.
 */
export function PanelEco({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const ruta = useLocation().pathname, navegar = useNavigate();
  // Solo la pantalla, nunca el número del registro abierto
  const pathname = ruta.replace(/\/(?=[^/]*\d).*$/, '') || '/';
  const [txt, setTxt] = useState('');
  const eco = useEco(pathname), lista = useRef<HTMLOListElement>(null);
  const clave = api.claveInicio(pathname);
  const { datos: ini, error, recargar } = useConsulta(clave, () => api.inicio(clave), { activa: abierto });
  // En táctil el teclado taparía las sugerencias: ahí el foco va a «Cerrar» y el campo se toca cuando se necesita
  const [raton] = useState(() => matchMedia('(pointer: fine)').matches);

  // La pregunta nueva queda arriba, con su respuesta debajo: así una respuesta larga se lee desde el principio
  const ultimo = eco.turnos.at(-1);
  useEffect(() => {
    if (!ultimo) return;
    lista.current?.lastElementChild?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [ultimo?.id, ultimo?.respuesta, ultimo?.error]); // eslint-disable-line react-hooks/exhaustive-deps

  const mandar = () => {
    const t = txt.trim();
    if (!t || eco.pensando) return;
    setTxt('');
    eco.escribir(t);
  };
  const ir = (a: AccionEco) => {
    onCerrar();
    if (a.tipo === 'cita') return hayModalNuevaCita() ? abrirModalNuevaCita() : navegar('/agenda?nueva=1');
    navegar(a.tipo === 'modulo' ? rutaDeClave(a.clave) : a.ruta);
  };

  return (
    <Panel
      abierto={abierto}
      onCerrar={onCerrar}
      nombre="Eco"
      meta="Tu guía dentro de Ecognia"
      pie={
        <form className="flex w-full flex-col gap-2" onSubmit={(e) => { e.preventDefault(); mandar(); }}>
          <div className="flex w-full items-end gap-2 max-xs:flex-col max-xs:items-stretch">
            <Campo className="flex-1" aria-label="Escribe tu pregunta" placeholder="Escribe tu pregunta" maxLength={300} autoComplete="off" enterKeyHint="send" value={txt} data-autofocus={raton || undefined}
              claseEntrada="pointer-coarse:min-h-12" aria-describedby="eco-nota" onChange={(e) => setTxt(e.target.value)} />
            <div className="flex-none"><Boton type="submit" variante="primary" icono="send" className="pointer-coarse:min-h-12 max-xs:w-full" disabled={!txt.trim() || eco.pensando}>Preguntar</Boton></div>
          </div>
          <p id="eco-nota" className="m-0 text-xs text-muted-foreground">No escribas nombres ni datos de pacientes.</p>
        </form>
      }
    >
      {!eco.turnos.length ? (
        <div className="flex flex-col gap-6">
          <p className="m-0 text-sm text-foreground">Pregúntame cómo se hace algo o dónde está. También te digo cuántas citas hay, quién sigue y qué horas quedan libres.</p>
          <div className="flex flex-col gap-2">
            <p className="m-0 text-xs text-muted-foreground">Para empezar</p>
            {ini ? <Temas etiqueta="Preguntas para empezar" temas={ini.sugerencias} onTocar={(t) => eco.tocar(t)} />
              : error ? <div className="flex flex-wrap items-center gap-2 text-sm text-foreground" role="alert"><span>No se pudieron cargar las sugerencias. Puedes escribir tu pregunta.</span><Boton tamano="sm" className="pointer-coarse:min-h-12" onClick={() => void recargar()}>Reintentar</Boton></div>
              : <div className="flex flex-wrap gap-2" aria-busy="true">{['w-40', 'w-32', 'w-48', 'w-32', 'w-40'].map((w, i) => <Skeleton key={i} className={`h-8 pointer-coarse:h-12 ${w}`} />)}</div>}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          <ol ref={lista} role="log" aria-label="Conversación con Eco" className="m-0 flex list-none flex-col gap-6 p-0">
            {eco.turnos.map((t) => <Mensaje key={t.id} t={t} onTocar={(x) => eco.tocar(x, t)} onAccion={ir} onOpinar={(s) => eco.opinar(t, s)} onReintentar={() => eco.reintentar(t)} />)}
          </ol>
          <Boton variante="ghost" tamano="sm" icono="rotate-ccw" className="self-start pointer-coarse:min-h-12" onClick={eco.limpiar}>Empezar de nuevo</Boton>
        </div>
      )}
    </Panel>
  );
}
