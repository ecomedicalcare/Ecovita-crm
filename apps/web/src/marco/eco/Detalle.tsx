import { useRef } from 'react';
import type { AccionEco, TarjetaEco, TemaEco } from '@ecovita/shared';
import { Boton, useDesvanecer } from '@/kit';

const ALTO = 'h-auto min-h-10 whitespace-normal py-2 pointer-coarse:min-h-12';

/** Un módulo de cerca: la frase, lo que hay detrás de la cifra y a dónde ir. */
export function Detalle({ t, onAccion, onTocar, onVolver }: { t: TarjetaEco; onAccion: (a: AccionEco) => void; onTocar: (x: TemaEco) => void; onVolver: () => void }) {
  const caja = useRef<HTMLElement>(null);
  useDesvanecer(caja, 'y');
  return (
    <section ref={caja} aria-label={t.titulo} className="mx-auto flex min-h-0 w-full max-w-xl flex-col gap-6 overflow-y-auto scroll-oculto max-xs:flex-none max-xs:overflow-visible apaisado:flex-none apaisado:overflow-visible pt-2 pb-6">
      <h3 tabIndex={-1} data-eco-foco className="m-0 text-center text-2xl font-semibold text-balance text-foreground outline-none max-md:text-xl">{t.frase}</h3>
      {t.filas.length > 0 && (
        <dl className="m-0 flex flex-col divide-y divide-border border-y border-border">
          {t.filas.map((f, i) => (
            <div key={i} className="flex items-baseline justify-between gap-4 py-2">
              <dt className="min-w-0 text-sm break-words text-foreground">{f.txt}</dt>
              <dd className="m-0 flex-none text-right text-sm font-semibold tabular-nums text-foreground">{f.valor}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="flex flex-wrap justify-center gap-2">
        <Boton variante="primary" icono="arrow-right" className={ALTO} onClick={() => onAccion(t.accion)}>{t.accion.txt}</Boton>
        {t.pregunta && <Boton className={ALTO} onClick={() => onTocar(t.pregunta!)}>{t.pregunta.titulo}</Boton>}
        <Boton icono="arrow-left" className={ALTO} onClick={onVolver}>Ver todo</Boton>
      </div>
    </section>
  );
}
