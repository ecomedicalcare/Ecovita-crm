import { useEffect, useRef } from 'react';
import { Dialog as D } from 'radix-ui';
import type { TemaEco } from '@ecovita/shared';
import { Boton, BotonIcono, Icono, useDesvanecer } from '@/kit';
import { useConsulta } from '@/lib/consulta';
import { cn } from '@/lib/utils';
import * as api from './api';
import { Temas } from './Mensaje';
import { OpinionRecorrido } from './OpinionRecorrido';
import { Recorridos } from './Recorridos';
import type { VistaRecorrido } from './Recorrido';

/** Los módulos con guía propia: sus preguntas salen al pie del desglose. */
const CON_GUIA = ['agenda', 'pacientes', 'facturacion'];

/**
 * eco-3 (Carlos, 25-dic-2026: «un panel emergente lateral en pantallas grandes, con desglose de cada cosa del módulo») · Va
 * a la derecha y la pantalla se corre para dejarle sitio. Lista todas las partes con su explicación; tocar una la ilumina.
 */
export function PanelRecorrido({ v, lista, quieto, onLista, onElegir, onPreguntar }: { v: VistaRecorrido; lista: boolean; quieto: boolean; onLista: (x: boolean) => void; onElegir: (clave: string) => void; onPreguntar: (t: TemaEco) => void }) {
  const { r, pasos, n, total, fin, falta, dice } = v, activa = useRef<HTMLLIElement>(null), cuerpo = useRef<HTMLDivElement>(null);
  useDesvanecer(cuerpo, 'y');
  const url = api.claveInicio(r.ruta ?? '/'), guia = CON_GUIA.includes(r.clave), { datos: ini } = useConsulta(url, () => api.inicio(url), { activa: guia });
  useEffect(() => {
    if (n === 0 || fin) cuerpo.current?.scrollTo({ top: 0 });
    else activa.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [n, lista, fin]);
  const ALTO = 'min-h-10 pointer-coarse:min-h-12';
  return (
    <aside data-theme="dark" data-eco-panel="" aria-label="Recorridos" className={cn('eco-noche eco-panel fixed inset-y-0 right-0 flex flex-col border-l border-menta/40 text-foreground shadow-2xl', !quieto && 'animable:animate-in animable:slide-in-from-right animable:duration-300')}>
      <div className="flex items-center gap-2 border-b border-border p-4">
        <span data-eco-ancla="" aria-hidden="true" className="size-10 flex-none" />
        <p className="m-0 mr-auto min-w-0 text-sm font-semibold break-words">Recorridos</p>
        {v.alternarVoz && <BotonIcono icono={v.voz ? 'volume-2' : 'volume-x'} etiqueta="Leer en voz alta" aria-pressed={v.voz} className={cn('pointer-coarse:size-12', v.voz && 'border-menta text-menta')} onClick={v.alternarVoz} />}
        <BotonIcono icono="x" etiqueta="Salir del recorrido" className="pointer-coarse:size-12" onClick={v.salir} />
      </div>
      {lista ? (
        <div className="flex min-h-0 flex-1 flex-col gap-4 p-4">
          <D.Title className="sr-only">Elegir otro recorrido</D.Title>
          <p id="eco-paso" className="sr-only">Elige un módulo para ver sus partes.</p>
          <Boton tamano="sm" icono="arrow-left" className={cn('h-auto self-start py-2 whitespace-normal', ALTO)} onClick={() => onLista(false)}>Volver a {r.titulo}</Boton>
          <Recorridos enPanel onElegir={(k) => { onLista(false); if (k === r.clave) v.irA(0); else onElegir(k); }} />
        </div>
      ) : (
        <>
          <div ref={cuerpo} className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto scroll-oculto p-4">
            <div className="flex flex-col gap-6">
              <Boton tamano="sm" icono="arrow-left" className={cn('self-start', ALTO)} onClick={() => onLista(true)}>Todos los recorridos</Boton>
              <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="grid size-10 flex-none place-items-center rounded-lg bg-muted text-menta"><Icono n={r.icono} className="size-5" /></span>
                <div className="min-w-0">
                  <D.Title ref={v.titulo} tabIndex={-1} className="m-0 text-lg leading-tight font-semibold text-balance outline-none">{r.titulo}</D.Title>
                  {!!total && <p className="m-0 text-xs text-muted-foreground">{n > 0 && !fin ? `Paso ${n} de ${total}` : `${total} partes`}</p>}
                </div>
              </div>
              <p id="eco-paso" className="m-0 text-sm text-foreground">{pasos && total ? r.intro : dice.texto}</p>
              </div>
              {fin && <p role="status" className="m-0 rounded-lg border border-menta/40 bg-card p-2 text-sm"><b className="block">{dice.titulo}</b>{dice.texto}</p>}
              {v.opinar && <OpinionRecorrido ocupado={v.opinando} onOpinar={v.opinar} />}
            </div>
            <p className="sr-only" aria-live="polite">{n > 0 && !fin ? `Paso ${n} de ${total}. ${dice.titulo}. ${dice.texto}` : ''}</p>
            {!!total && (
              <ol aria-label={`Partes de ${r.titulo}`} className="m-0 flex list-none flex-col gap-2 p-0">
                {pasos!.map((p, i) => {
                  const esta = n === i + 1;
                  return (
                    <li key={p[0]} ref={esta ? activa : undefined}>
                      <button type="button" aria-current={esta ? 'step' : undefined} onClick={() => v.irA(i + 1)}
                        className={cn('flex min-h-12 w-full cursor-pointer items-start gap-2 rounded-lg border p-2 text-left text-foreground transition-colors duration-150 hover:border-menta focus-visible:outline-2 focus-visible:outline-ring', esta ? 'border-menta bg-muted' : 'border-border bg-card')}>
                        <span className={cn('grid size-6 flex-none place-items-center rounded-full text-xs font-semibold tabular-nums', esta ? 'bg-menta text-noche-2' : 'bg-muted text-menta')}>{i + 1}</span>
                        <span className="min-w-0 flex-1 break-words"><span className="block text-sm font-semibold">{p[1]}</span><span className="block text-sm text-muted-foreground">{p[2]}</span></span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            )}
            {guia && !!ini?.sugerencias.length && (
              <div className="flex flex-col gap-2">
                <h3 className="m-0 text-xs font-semibold text-muted-foreground">También puedes preguntarme</h3>
                <Temas etiqueta={`Preguntas de ${r.titulo}`} temas={ini.sugerencias} onTocar={onPreguntar} />
              </div>
            )}
          </div>
          {pasos && (
            <div className="flex justify-end gap-2 border-t border-border p-4">
              {fin || !total ? <><Boton className={ALTO} onClick={v.salir}>{falta ? 'Salir' : 'Terminar'}</Boton>{falta ? <Boton variante="primary" className={ALTO} onClick={() => v.irA(falta)}>Ver lo que falta</Boton> : <Boton variante="primary" icono="compass" className={ALTO} onClick={() => onLista(true)}>Otro recorrido</Boton>}</>
                : <>{n > 0 && <Boton className={ALTO} onClick={() => v.irA(n - 1)}>Atrás</Boton>}<Boton variante="primary" className={ALTO} onClick={() => v.irA(n + 1)}>{n === 0 ? 'Empezar' : n === total ? 'Listo' : 'Siguiente'}</Boton></>}
            </div>
          )}
        </>
      )}
    </aside>
  );
}
