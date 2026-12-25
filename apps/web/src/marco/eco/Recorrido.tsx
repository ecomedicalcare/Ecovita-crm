import { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog as D } from 'radix-ui';
import { Boton, BotonIcono } from '@/kit';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { OrbeEco } from './OrbeEco';
import { marcarHecho, recorridoDe, type Recorrido as Datos } from './recorridos';
import { usePasos } from './recorridos/usePasos';
import { useGuion } from './useGuion';
import { useSenal } from './useSenal';
import type { ModoEsfera } from './esfera';

interface P { clave: string; voz: boolean; setVoz: (v: boolean) => void; onSalir: () => void; onOtro: () => void; alCerrar: (e: Event) => void }

/**
 * eco-3 (Carlos, 25-dic-2026) · Eco enseña un módulo en su propia pantalla: abre el módulo, atenúa todo e ilumina cada
 * parte con su explicación al lado. Solo enseña: mientras dura, lo de atrás no se puede tocar, así que no cambia nada.
 */
export function Recorrido(p: P) {
  const r = useMemo(() => recorridoDe(p.clave), [p.clave]);
  return r ? <Andar key={r.clave} r={r} {...p} /> : null;
}

function Andar({ r, voz, setVoz, onSalir, onOtro, alCerrar }: P & { r: Datos }) {
  const hallado = usePasos(r, onSalir), pasos = hallado?.pasos ?? null, aMedias = !!hallado?.aMedias, [n, setN] = useState(0), [modo, setModo] = useState<ModoEsfera>('piensa');
  const foco = useRef<HTMLDivElement>(null), tarjeta = useRef<HTMLDivElement>(null), titulo = useRef<HTMLHeadingElement>(null);
  const guion = useGuion(setModo, voz, setVoz), { decir } = guion;
  // 0 = presentación, 1…N = los pasos, N + 1 = el final
  const total = pasos?.length ?? 0, paso = n > 0 && n <= total ? pasos![n - 1]! : null, fin = !!pasos && n > total;
  const dice = useMemo(() => {
    if (!pasos) return { titulo: r.titulo, texto: 'Abriendo la pantalla…' };
    if (paso) return { titulo: paso[1], texto: paso[2] };
    if (fin && aMedias) return { titulo: 'Vimos una parte', texto: 'La pantalla no terminó de cargar. Repite el recorrido en un momento para verla completa.' };
    if (fin) return { titulo: 'Eso es todo', texto: `Ya conoces ${r.clave === 'general' ? 'Ecognia' : r.titulo}. Puedes repetirlo cuando quieras.` };
    return total ? { titulo: r.titulo, texto: r.intro } : { titulo: r.titulo, texto: 'No pude ver esta pantalla ahora. Prueba otra vez en un momento.' };
  }, [pasos, paso, fin, aMedias, total, r]);
  useSenal(paso ? paso[0] : null, r.clave === 'general', foco, tarjeta);
  useEffect(() => {
    if (!pasos) return;
    decir(`${dice.titulo}. ${dice.texto}`, voz, false);
    if (fin && !aMedias) marcarHecho(r.clave);
    titulo.current?.focus({ preventScroll: true });
  }, [n, pasos]); // eslint-disable-line react-hooks/exhaustive-deps
  const ir = (d: number) => setN((x) => Math.max(0, Math.min(total + 1, x + d)));
  const ALTO = 'h-auto min-h-10 py-2 whitespace-normal pointer-coarse:min-h-12';
  return (
    <D.Root open onOpenChange={(o) => !o && onSalir()}>
      <D.Portal>
        {/* Deja quieto lo de atrás: sin esto la rueda o el dedo se llevan lo que Eco señala */}
        <D.Overlay className="fixed inset-0" />
        <D.Content data-eco-recorrido={r.clave} aria-describedby="eco-paso" onOpenAutoFocus={(e) => { e.preventDefault(); titulo.current?.focus({ preventScroll: true }); }} onCloseAutoFocus={alCerrar}
          onKeyDown={(e) => { if (!total) return; if (e.key === 'ArrowRight' && !fin) ir(1); if (e.key === 'ArrowLeft') ir(-1); }}
          className="eco-capa fixed inset-0 overflow-hidden outline-none animable:animate-in animable:fade-in">
          <div ref={foco} key={n} aria-hidden="true" className={cn('pointer-events-none fixed', paso ? 'eco-foco animable:animate-in animable:fade-in' : 'eco-foco-nada')} />
          <div ref={tarjeta} data-theme="dark" className="eco-noche fixed top-0 left-0 flex max-h-11/12 w-sm max-w-11/12 flex-col gap-4 overflow-y-auto scroll-oculto rounded-2xl border border-menta/40 p-4 max-xs:gap-2 text-foreground shadow-2xl animable:transition-transform animable:duration-300">
            <div className="flex items-center gap-2">
              <span className="flex-none max-xs:hidden"><OrbeEco modo={modo} /></span>
              <p className="m-0 mr-auto min-w-0 text-xs break-words text-muted-foreground">{paso ? <><span className="max-xs:sr-only">{r.titulo}</span> <span className="block">Paso {n} de {total}</span></> : 'Recorrido'}</p>
              <BotonIcono icono="volume-2" etiqueta="Leer en voz alta" aria-pressed={voz} className={cn('pointer-coarse:size-12', voz && 'border-menta text-menta')} onClick={() => { if (guion.alternarVoz()) decir(`${dice.titulo}. ${dice.texto}`, true, false); }} />
              <BotonIcono icono="x" etiqueta="Salir del recorrido" className="pointer-coarse:size-12" onClick={onSalir} />
            </div>
            <div className="flex flex-col gap-2" aria-live="polite">
              <D.Title ref={titulo} tabIndex={-1} className="m-0 text-lg leading-tight font-semibold text-balance outline-none">{dice.titulo}</D.Title>
              <p id="eco-paso" className="m-0 text-sm text-foreground">{dice.texto}</p>
            </div>
            {paso && <Progress aria-hidden="true" className="h-1" value={(n / total) * 100} />}
            {pasos && (
              <div className="flex flex-wrap justify-end gap-2">
                {fin || !total ? (
                  <><Boton className={ALTO} onClick={onSalir}>Terminar</Boton><Boton variante="primary" icono="compass" className={ALTO} onClick={onOtro}>Otro recorrido</Boton></>
                ) : (
                  <>{n > 0 && <Boton className={ALTO} onClick={() => ir(-1)}>Atrás</Boton>}<Boton variante="primary" className={ALTO} onClick={() => ir(1)}>{n === 0 ? 'Empezar' : n === total ? 'Listo' : 'Siguiente'}</Boton></>
                )}
              </div>
            )}
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
