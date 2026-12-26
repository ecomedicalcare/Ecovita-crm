import { useEffect, useRef } from 'react';
import type { TarjetaEco } from '@ecovita/shared';
import { cn } from '@/lib/utils';
import { sinMovimiento } from './escena';

const escribir = (t: TarjetaEco, v: number) => `${t.dinero ? 'RD$ ' : ''}${Math.round(v).toLocaleString('en-US')}`;

/** La cifra sube desde cero la primera vez que sale; si después cambia el dato, se escribe directo. */
function Cifra({ t, visible }: { t: TarjetaEco; visible: boolean }) {
  const ref = useRef<HTMLSpanElement>(null), contada = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!visible || contada.current || sinMovimiento()) { el.textContent = escribir(t, t.valor); if (!visible) contada.current = false; return; }
    contada.current = true;
    const t0 = performance.now();
    let raf = requestAnimationFrame(function paso(ahora) {
      const k = Math.min(1, (ahora - t0) / 900);
      el.textContent = escribir(t, t.valor * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(paso);
    });
    return () => { cancelAnimationFrame(raf); el.textContent = escribir(t, t.valor); };
  }, [t, visible]);
  return <span ref={ref} className={cn('block text-3xl leading-tight font-bold whitespace-nowrap tabular-nums max-md:text-2xl max-xs:text-xl', t.aviso ? 'eco-cifra-aviso' : 'eco-cifra')}>{escribir(t, t.valor)}</span>;
}

/** Los resultados alrededor de la esfera: a los lados en escritorio y tablet, en dos columnas debajo en el celular. */
export function Resultados({ tarjetas, salidas, onAbrir, children }: { tarjetas: TarjetaEco[]; salidas: number; onAbrir: (t: TarjetaEco) => void; children: React.ReactNode }) {
  // Con pocos módulos (médico, recepción) las filas se reparten para que queden a la altura de la esfera
  const filas = Math.min(4, Math.max(1, Math.ceil(tarjetas.length / 2))), alto = ['', 'md:grid-rows-1', 'md:grid-rows-2', 'md:grid-rows-3', 'md:grid-rows-4'][filas], cubre = ['', 'md:row-span-1', 'md:row-span-2', 'md:row-span-3', 'md:row-span-4'][filas];
  return (
    <div className={cn('grid min-h-0 flex-1 grid-cols-2 gap-x-2 gap-y-2 overflow-y-auto scroll-oculto max-xs:flex-none max-xs:overflow-visible apaisado:flex-none apaisado:overflow-visible grid-rows-eco md:grid-cols-3 xxs:grid-cols-1', alto)}>
      <div className={cn('relative col-span-2 min-h-32 md:col-span-1 md:col-start-2 md:row-start-1 xxs:col-span-1', cubre)}>{children}</div>
      {tarjetas.map((t, i) => {
        const izq = i % 2 === 0, medio = filas >= 3 && i > 1 && i < filas * 2 - 2, visible = i < salidas;
        return (
          <button key={t.clave} type="button" data-clave={t.clave} data-eco-hilo={visible ? (izq ? 'izq' : 'der') : undefined} tabIndex={visible ? 0 : -1}
            aria-label={`${t.titulo}: ${escribir(t, t.valor)} ${t.texto}. ${t.detalle}`} onClick={() => onAbrir(t)}
            className={cn('min-h-12 min-w-0 cursor-pointer self-start rounded-lg p-2 transition duration-500 md:self-center hover:bg-foreground/8 focus-visible:outline-2 focus-visible:outline-ring',
              izq ? 'text-left md:col-start-1 md:justify-self-end md:text-right' : 'text-right md:col-start-3 md:justify-self-start md:text-left xxs:text-left',
              medio && (izq ? 'lg:mr-12' : 'lg:ml-12'), visible ? 'opacity-100' : 'pointer-events-none translate-y-2 scale-95 opacity-0')}>
            <Cifra t={t} visible={visible} />
            <span className="block text-sm font-semibold break-words text-foreground">{t.texto}</span>
            <span className="block text-xs break-words text-muted-foreground">{t.titulo}. {t.detalle}</span>
          </button>
        );
      })}
    </div>
  );
}
