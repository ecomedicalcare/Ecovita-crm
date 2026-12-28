import type { RefObject } from 'react';
import { Dialog as D } from 'radix-ui';
import { Boton, BotonIcono } from '@/kit';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';
import { OpinionRecorrido } from './OpinionRecorrido';
import type { VistaRecorrido } from './Recorrido';

/** eco-3 · En celular y tablet: una tarjeta chica al lado de lo que se ilumina. Al empezar lista las partes, para ir a una. */
export function TarjetaRecorrido({ v, caja, onOtro }: { v: VistaRecorrido; caja: RefObject<HTMLDivElement | null>; onOtro: () => void }) {
  const { r, pasos, n, total, fin, falta, dice } = v, paso = n > 0 && !fin && !!total;
  const ALTO = 'h-auto min-h-10 py-2 whitespace-normal pointer-coarse:min-h-12';
  return (
    <div ref={caja} data-theme="dark" className={cn('eco-noche fixed top-0 left-0 flex max-h-11/12 w-sm max-w-11/12 flex-col gap-4 overflow-y-auto scroll-oculto rounded-2xl border border-menta/40 p-4 text-foreground shadow-2xl animable:transition-transform animable:duration-300', !fin && 'max-xs:gap-2')}>
      <div className="flex flex-none items-center gap-2">
        <span data-eco-ancla="" aria-hidden="true" className="size-10 flex-none max-xs:size-6" />
        <p className="m-0 mr-auto min-w-0 text-xs break-words text-muted-foreground">{paso ? <><span className="max-xs:sr-only">{r.titulo}</span> <span className="block">Paso {n} de {total}</span></> : 'Recorrido'}</p>
        {v.alternarVoz && <BotonIcono icono={v.voz ? 'volume-2' : 'volume-x'} etiqueta="Leer en voz alta" aria-pressed={v.voz} className={cn('pointer-coarse:size-12', v.voz && 'border-menta text-menta')} onClick={v.alternarVoz} />}
        <BotonIcono icono="x" etiqueta="Salir del recorrido" className="pointer-coarse:size-12" onClick={v.salir} />
      </div>
      <div className="flex flex-none flex-col gap-2" aria-live="polite">
        <D.Title ref={v.titulo} tabIndex={-1} className="m-0 text-lg leading-tight font-semibold text-balance outline-none">{dice.titulo}</D.Title>
        <p id="eco-paso" className="m-0 text-sm text-foreground">{dice.texto}</p>
      </div>
      {n === 0 && !!total && (
        <ol aria-label={`Partes de ${r.titulo}`} className="m-0 flex min-h-24 list-none flex-wrap gap-2 overflow-y-auto scroll-oculto p-0">
          {pasos!.map((p, i) => <li key={p[0]}><Boton tamano="sm" className={ALTO} onClick={() => v.irA(i + 1)}>{i + 1}. {p[1]}</Boton></li>)}
        </ol>
      )}
      {paso && <Progress aria-hidden="true" className="h-1 flex-none" value={(n / total) * 100} />}
      {v.opinar && <OpinionRecorrido ocupado={v.opinando} onOpinar={v.opinar} />}
      {pasos && (
        <div className="flex flex-none flex-wrap justify-end gap-2">
          {fin || !total ? <><Boton className={ALTO} onClick={v.salir}>{falta ? 'Salir' : 'Terminar'}</Boton>{falta ? <Boton variante="primary" className={ALTO} onClick={() => v.irA(falta)}>Ver lo que falta</Boton> : <Boton variante="primary" icono="compass" className={ALTO} onClick={onOtro}>Otro recorrido</Boton>}</>
            : <>{n > 0 && <Boton className={ALTO} onClick={() => v.irA(n - 1)}>Atrás</Boton>}<Boton variante="primary" className={ALTO} onClick={() => v.irA(n + 1)}>{n === 0 ? 'Empezar' : n === total ? 'Listo' : 'Siguiente'}</Boton></>}
        </div>
      )}
    </div>
  );
}
