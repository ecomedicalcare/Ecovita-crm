import { alternarTemaGota, IconoLucide } from '@/kit';

/**
 * Interruptor claro / oscuro de la cabecera (plan CSS propio, fase B2). La perilla lleva el sol o la luna y se desliza
 * con resorte. `theme-toggle` y `theme-knob` quedan como ganchos de kit/tema.ts y de Personalizar hasta la fase B4.
 * Se oculta cuando la cabecera es angosta: el tema sigue en el buscador («tema»).
 */
export function InterruptorTema({ oscuro }: { oscuro: boolean }) {
  return (
    <button
      onClick={(e) => alternarTemaGota(e.currentTarget)}
      className="theme-toggle relative flex h-7 w-13.5 shrink-0 cursor-pointer items-center rounded-full border-0 bg-aviso/25 p-0 inset-shadow-sm @max-2xl:hidden print:hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:bg-primary"
      role="switch"
      aria-checked={oscuro}
      title="Cambiar tema"
      aria-label="Cambiar tema"
      type="button"
    >
      <span className="theme-knob absolute top-0.75 left-0.75 grid size-5.5 place-items-center rounded-full bg-card text-aviso shadow-md transition-transform duration-300 ease-rebote motion-reduce:transition-none dark:translate-x-6.5 dark:bg-background dark:text-primary-claro [&_svg]:absolute [&_svg]:size-3.25 [&_svg]:transition [&_svg]:duration-300 [&_svg]:ease-rebote">
        <span className="sr-only">{oscuro ? '☀️' : '🌙'}</span>
        <IconoLucide n="sun" className="crm-ico dark:scale-60 dark:rotate-60 dark:opacity-0" />
        <IconoLucide n="moon" className="crm-ico scale-60 -rotate-60 opacity-0 dark:scale-100 dark:rotate-0 dark:opacity-100" />
      </span>
    </button>
  );
}
