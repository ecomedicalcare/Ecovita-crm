import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Dialog as D } from 'radix-ui';
import { Boton, BotonIcono } from '@/kit';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { OrbeEco } from './OrbeEco';
import { marcarHecho, recorridoDe, type Recorrido as Datos } from './recorridos';
import { buscar } from './recorridos/buscar';
import type { Paso } from './recorridos/tipos';
import { useGuion } from './useGuion';
import { useSenal } from './useSenal';
import type { ModoEsfera } from './esfera';

interface P { clave: string; voz: boolean; setVoz: (v: boolean) => void; onSalir: () => void; onOtro: () => void; alCerrar: (e: Event) => void }

/**
 * eco-3 (Carlos, 25-dic-2026) · Eco enseña un módulo en su propia pantalla: abre el módulo, atenúa todo e ilumina cada
 * parte con su explicación al lado. Solo enseña: mientras dura, lo de atrás no se puede tocar, así que no cambia nada.
 */
export function Recorrido(p: P) {
  const r = recorridoDe(p.clave);
  return r ? <Andar key={r.clave} r={r} {...p} /> : null;
}

/** Espera a que la pantalla abra y se queda con los pasos que esta persona ve ahí. */
function usePasos(r: Datos) {
  const navegar = useNavigate(), { pathname } = useLocation(), [pasos, setPasos] = useState<readonly Paso[] | null>(null), salio = useRef(false);
  // Algún módulo lleva solo a su ficha (Médicos, al propio médico): cuenta igual como haber llegado
  const llego = !r.ruta || pathname === r.ruta || (r.ruta !== '/' && salio.current && pathname.startsWith(`${r.ruta}/`));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { salio.current = true; if (!llego) navegar(r.ruta!); }, []);
  useEffect(() => {
    if (!llego) return;
    const t0 = Date.now();
    let antes = -1, iguales = 0;
    const id = setInterval(() => {
      const ve = r.pasos.filter(([b]) => buscar(b)), va = Date.now() - t0;
      iguales = ve.length === antes ? iguales + 1 : 0;
      antes = ve.length;
      // Lista cuando están todos, o cuando dejó de aparecer lo que falta
      if (ve.length === r.pasos.length || (ve.length > 0 && iguales >= 6 && va > 1500) || va > 9000) { clearInterval(id); setPasos(ve); }
    }, 200);
    return () => clearInterval(id);
  }, [llego, r]);
  return pasos;
}

function Andar({ r, voz, setVoz, onSalir, onOtro, alCerrar }: P & { r: Datos }) {
  const pasos = usePasos(r), [n, setN] = useState(0), [modo, setModo] = useState<ModoEsfera>('piensa');
  const foco = useRef<HTMLDivElement>(null), tarjeta = useRef<HTMLDivElement>(null), titulo = useRef<HTMLHeadingElement>(null);
  const guion = useGuion(setModo, voz, setVoz), { decir } = guion;
  // 0 = presentación, 1…N = los pasos, N + 1 = el final
  const total = pasos?.length ?? 0, paso = n > 0 && n <= total ? pasos![n - 1]! : null, fin = !!pasos && n > total;
  const dice = useMemo(() => {
    if (!pasos) return { titulo: r.titulo, texto: 'Abriendo la pantalla…' };
    if (paso) return { titulo: paso[1], texto: paso[2] };
    if (fin) return { titulo: 'Eso es todo', texto: `Ya conoces ${r.clave === 'general' ? 'Ecognia' : r.titulo}. Puedes repetirlo cuando quieras.` };
    return total ? { titulo: r.titulo, texto: r.intro } : { titulo: r.titulo, texto: 'No pude ver esta pantalla ahora. Prueba otra vez en un momento.' };
  }, [pasos, paso, fin, total, r]);
  useSenal(paso ? paso[0] : null, foco, tarjeta);
  useEffect(() => {
    if (!pasos) return;
    decir(`${dice.titulo}. ${dice.texto}`, voz, false);
    if (fin) marcarHecho(r.clave);
    titulo.current?.focus({ preventScroll: true });
  }, [n, pasos]); // eslint-disable-line react-hooks/exhaustive-deps
  const ir = (d: number) => setN((x) => Math.max(0, Math.min(total + 1, x + d)));
  const ALTO = 'h-auto min-h-10 py-2 whitespace-normal pointer-coarse:min-h-12';
  return (
    <D.Root open onOpenChange={(o) => !o && onSalir()}>
      <D.Portal>
        <D.Content data-eco-recorrido={r.clave} aria-describedby="eco-paso" onOpenAutoFocus={(e) => { e.preventDefault(); titulo.current?.focus({ preventScroll: true }); }} onCloseAutoFocus={alCerrar}
          onKeyDown={(e) => { if (!total || fin) return; if (e.key === 'ArrowRight') ir(1); if (e.key === 'ArrowLeft') ir(-1); }}
          className="eco-capa fixed inset-0 overflow-hidden outline-none animable:animate-in animable:fade-in">
          <div ref={foco} key={n} aria-hidden="true" className={cn('pointer-events-none fixed', paso ? 'eco-foco animable:animate-in animable:fade-in' : 'eco-foco-nada')} />
          <div ref={tarjeta} data-theme="dark" className="eco-noche fixed top-0 left-0 flex max-h-11/12 w-sm max-w-11/12 flex-col gap-4 overflow-y-auto scroll-oculto rounded-2xl border border-menta/40 p-4 max-xs:gap-2 text-foreground shadow-2xl animable:transition-transform animable:duration-300">
            <div className="flex items-center gap-2">
              <OrbeEco modo={modo} />
              <p className="m-0 mr-auto min-w-0 text-xs break-words text-muted-foreground">{paso ? `${r.titulo}. Paso ${n} de ${total}` : 'Recorrido'}</p>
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
