/**
 * Clases de Tailwind de la tarjeta rápida de la cita (plan CSS propio, fase C, ronda C-ag4b): se arrastra por la
 * cabecera (Tarjeta.tsx pone is-moviendo) y en el celular sale como hoja desde abajo (utilidad tarjeta-flotante).
 */
export const TAR = {
  raiz: 'fixed z-1200 flex flex-col overflow-hidden border border-border bg-card text-foreground tarjeta-flotante print:hidden',
  cabeza:
    'relative grid cursor-grab touch-none gap-2 py-2.5 pr-10.5 pb-3 pl-4 text-primary-foreground cabeza-estado [.is-moviendo_&]:cursor-grabbing max-sm:cursor-default',
  asa: '-mt-1 flex justify-center opacity-60',
  quien: 'flex min-w-0 items-center gap-2.5 [&_b]:truncate [&_b]:text-base [&_b]:leading-tight',
  avatar: 'grid size-9 flex-none place-items-center rounded-full bg-white/22 font-extrabold',
  chips: 'flex flex-wrap gap-1 [&>span]:rounded-full! [&>span]:border! [&>span]:border-white/35! [&>span]:bg-white/20! [&>span]:px-2.25! [&>span]:py-0.5! [&>span]:text-xs! [&>span]:leading-normal! [&>span]:font-bold!',
  urgente: 'border-destructive! bg-destructive!',
  cerrar: 'absolute top-2 right-2 bg-white/16 text-primary-foreground!',
  cuerpo: 'flex flex-col gap-2 overflow-y-auto px-4 py-3.5 scroll-fino',
  paso: 'flex items-center justify-between gap-2.5 rounded-lg bg-muted py-2 pr-2.5 pl-3 text-dato font-semibold [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5',
  cuando: 'm-0 grid grid-cols-tecla-texto items-start gap-2 text-dato leading-snug [&_small]:text-muted-foreground',
  estudios: 'm-0 mt-0.5 grid list-none gap-1 border-t border-border p-0 pt-2 text-dato [&_li]:flex [&_li]:justify-between [&_li]:gap-2.5 [&_b]:whitespace-nowrap [&_b]:tabular-nums',
  cobro: 'flex flex-wrap items-center gap-x-2 gap-y-1.5 text-dato [&>span:first-child_b]:text-monto [&>span:first-child_b]:tabular-nums [&_[data-slot=button]]:ml-auto',
  contacto: 'flex flex-wrap gap-1.5',
  whatsapp: 'text-ok!',
  nota: 'm-0 flex gap-1.5 text-xs text-muted-foreground',
  pie: 'flex flex-wrap justify-end gap-1.5 border-t border-border px-4 py-3',
};
