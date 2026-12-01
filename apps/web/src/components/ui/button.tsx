import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Slot } from 'radix-ui';

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-semibold whitespace-nowrap transition outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 xxs:h-auto xxs:py-2 xxs:whitespace-normal [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Principal: degradado del acento con relieve (sombra del color del acento que crece al pasar).
        default:
          'bg-primary bg-degradado text-primary-foreground shadow-boton hover:shadow-boton-hover animable:hover:-translate-y-px animable:active:scale-98',
        destructive:
          'bg-destructive text-destructive-foreground shadow-peligro hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 animable:hover:-translate-y-px animable:active:scale-98',
        outline:
          'border border-border bg-card shadow-xs hover:border-primary hover:bg-accent hover:text-accent-foreground animable:hover:-translate-y-px animable:active:scale-98',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
        // Suave: tinte del acento; el texto es el de lectura (R7: el acento no es texto).
        soft: 'border border-acc-400/40 bg-acc-100 text-foreground hover:bg-acc-400/30 animable:hover:-translate-y-px',
        ok: 'bg-ok-relleno text-primary-foreground shadow-sm hover:bg-ok-relleno/90 animable:hover:-translate-y-px animable:active:scale-98',
        aviso: 'border border-aviso/30 bg-aviso/10 text-foreground hover:bg-aviso/20',
        'destructive-outline':
          'border border-destructive/40 bg-transparent text-destructive-texto hover:border-destructive hover:bg-destructive/10',
        ghost: 'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50',
        link: 'text-primary underline-offset-4 hover:underline dark:text-primary-claro',
      },
      size: {
        default: 'h-9 px-4 py-2 has-[>svg]:px-3',
        xs: "h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: 'h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5',
        lg: 'h-10 rounded-md px-6 has-[>svg]:px-4',
        icon: 'size-9',
        'icon-xs': "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        'icon-sm': 'size-8',
        'icon-lg': 'size-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant = 'default',
  size = 'default',
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : 'button';

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
